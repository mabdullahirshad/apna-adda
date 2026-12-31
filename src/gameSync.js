import { useEffect, useRef, useState } from 'react';
import { supabase } from './supabaseClient';
import { online } from './online';

// Snapshot sync for Ludo / Quiz / Draw & Guess.
//
// One game_state row per room holds a serializable snapshot of the current
// game. Every local transition publishes the whole snapshot through
// aa_set_game_state with the last version we saw (optimistic concurrency);
// other members get it via realtime, late joiners via aa_get_game_state.
// Own echoes are ignored, stale versions are dropped, and a version conflict
// refetches the newest snapshot and applies it (or, when the caller supplies
// a merge function — quiz answers, draw guesses — retries on top of it).
//
// This is snapshot sync, not server-authoritative move validation: the RPC
// checks token + room membership + version, not game rules.
//
// If there is no room (or the RPC is not installed yet) the game keeps
// running locally against bots and the user is told honestly. A transient
// failure (offline blip, 5xx, timeout) must NOT permanently break sync for
// the whole session (H6): it is retried with backoff, and only a
// function-not-found / 404 (RPC not installed) marks sync permanently broken.

const sleep = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

// Only "the RPC does not exist on the server" is permanent. Everything else
// (network, timeout, session, not_in_room, state_too_large, ...) may succeed
// on a later attempt, so it never flips brokenRef.
export function isPermanentSyncError(e) {
  const msg = String((e && e.message) || e || '');
  return msg.includes('Could not find the function')
    || msg.includes('PGRST202')
    || /(^|\D)404(\D|$)/.test(msg);
}

const TRANSIENT_RETRIES = 3; // extra attempts after the first failure
const backoffMs = (attempt) => Math.min(4000, 500 * (2 ** attempt));

export function useGameSync({ game, room, user, showToast, onRemote }) {
  const inRoom = !!(room && room.id && user && user.id && user.token);
  const [ready, setReady] = useState(!inRoom); // initial snapshot loaded?
  const [syncBroken, setSyncBroken] = useState(false);
  const versionRef = useRef(0);
  const lastPublishedRef = useRef(0);
  const queueRef = useRef(Promise.resolve());
  const debounceRef = useRef(null);
  const brokenRef = useRef(false);
  const toastedRef = useRef(new Set());
  const onRemoteRef = useRef(onRemote);
  onRemoteRef.current = onRemote;
  const roomId = room && room.id;
  const userId = user && user.id;

  // Once per kind, so a transient hiccup toast does not swallow the later
  // "sync permanently broken / local bots" toast (or vice versa).
  const toastOnce = (kind, msg) => {
    if (!showToast || toastedRef.current.has(kind)) return;
    toastedRef.current.add(kind);
    showToast(msg);
  };
  const toastBroken = () => toastOnce(
    'broken', 'Online game sync nahi ho raha, ye game local bots ke sath chalegi');
  const toastTransient = () => toastOnce(
    'transient', 'Online sync ruk gaya hai, dobara try ho raha hai');
  const markBroken = () => {
    brokenRef.current = true;
    setSyncBroken(true);
    toastBroken();
  };

  useEffect(() => {
    if (!inRoom) {
      setReady(true);
      toastOnce('local', 'Room mein nahi ho, ye game local bots ke sath chalegi');
      return undefined;
    }
    let alive = true;
    versionRef.current = 0;
    lastPublishedRef.current = 0;
    brokenRef.current = false;
    toastedRef.current = new Set();
    setSyncBroken(false);
    setReady(false);

    const applyRow = (row) => {
      if (!row || typeof row.version !== 'number') return;
      // Version race guard, initial fetch included: realtime (or our own
      // publish) may already have delivered this version or a newer one
      // while the initial fetch was in flight. Never re-apply an equal or
      // older snapshot over it — that would rewind local progress.
      if (row.version <= versionRef.current) return;
      versionRef.current = row.version;
      if (row.game !== game) return; // another game owns the room row now
      // Ignore the realtime echo of a snapshot we just published ourselves.
      if (row.updated_by === userId && row.version <= lastPublishedRef.current) return;
      if (onRemoteRef.current) onRemoteRef.current(row.state || {}, row);
    };

    let realtimeOk = false;
    const ch = supabase.channel(`game-${roomId}-${game}`)
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'game_state', filter: `room_id=eq.${roomId}` },
        (payload) => { if (alive) applyRow(payload.new); })
      .subscribe((status) => { realtimeOk = status === 'SUBSCRIBED'; });

    // Polling sirf backup hai: realtime juda ho to dheemi safety check,
    // channel toota ho to 700ms tez taake move 1 sec ke andar pohanchay.
    let pollTimer = null;
    const pollLoop = async () => {
      if (!alive) return;
      try {
        const row = await online.getGameState(user, roomId);
        if (alive) applyRow(row);
      } catch (e) { /* initial fetch wala retry/toast sambhal lega */ }
      if (alive) pollTimer = setTimeout(pollLoop, realtimeOk ? 3000 : 700);
    };
    pollTimer = setTimeout(pollLoop, 700);

    // Late join: load whatever game is already running in the room.
    // Transient failures retry with backoff; only function-not-found/404
    // is permanent. If retries run out we still become ready (never block
    // the game) and stay un-broken: the next publish either succeeds or
    // hits version_conflict, which refetches the newest snapshot.
    (async () => {
      for (let attempt = 0; attempt <= TRANSIENT_RETRIES; attempt += 1) {
        try {
          const row = await online.getGameState(user, roomId);
          if (!alive) return;
          applyRow(row);
          setReady(true);
          return;
        } catch (e) {
          if (!alive) return;
          if (isPermanentSyncError(e)) { markBroken(); setReady(true); return; }
          if (attempt < TRANSIENT_RETRIES) {
            await sleep(backoffMs(attempt));
            if (!alive) return;
          }
        }
      }
      if (!alive) return;
      toastTransient();
      setReady(true);
    })();

    return () => {
      alive = false;
      clearTimeout(debounceRef.current);
      if (pollTimer) clearTimeout(pollTimer);
      supabase.removeChannel(ch);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game, roomId, userId]);

  // Publish one snapshot. turnProfileId = human whose turn it is (null for
  // bots / quiz / between rounds). merge(remoteState) may return
  // { state, turnProfileId } to retry on top of a newer snapshot after a
  // version conflict, or null to accept the remote snapshot instead.
  const publish = (state, turnProfileId = null, merge = null) => {
    if (!inRoom || brokenRef.current) return Promise.resolve(false);
    clearTimeout(debounceRef.current); // a fresh snapshot supersedes a debounced one
    const job = async () => {
      // A function snapshot is evaluated at send time (after the publish
      // queue drains), not when publish() was called.
      let snapshot = typeof state === 'function' ? state() : state;
      if (!snapshot || typeof snapshot !== 'object') return false;
      let turn = typeof turnProfileId === 'function' ? turnProfileId() : turnProfileId;
      let fromCaller = true; // false once a merge replaces the snapshot
      let conflicts = 0;
      let transient = 0;
      for (;;) {
        try {
          const row = await online.setGameState(
            user, roomId, game, snapshot, turn, versionRef.current);
          // Never rewind: realtime may already have shown a newer version.
          versionRef.current = Math.max(versionRef.current, row.version);
          lastPublishedRef.current = Math.max(lastPublishedRef.current, row.version);
          return true;
        } catch (e) {
          const msg = String((e && e.message) || e || '');
          if (!msg.includes('version_conflict')) {
            if (isPermanentSyncError(e)) { markBroken(); return false; }
            // Transient: retry the same snapshot with backoff, and if the
            // retries run out just drop this publish — sync stays alive
            // for the next one instead of breaking for the whole session.
            if (transient >= TRANSIENT_RETRIES) { toastTransient(); return false; }
            await sleep(backoffMs(transient));
            transient += 1;
            if (brokenRef.current) return false;
            // Re-evaluate a function snapshot so the retry sends the
            // newest state, not the one from before the backoff.
            if (fromCaller && typeof state === 'function') {
              try {
                const fresh = state();
                if (fresh && typeof fresh === 'object') snapshot = fresh;
                if (typeof turnProfileId === 'function') turn = turnProfileId();
              } catch (e3) { /* keep the previous snapshot */ }
            }
            continue;
          }
          conflicts += 1;
          if (conflicts > 4) return false;
          // Someone else moved first: fetch the newest snapshot (with the
          // same transient retry; a failed refetch is not permanent either).
          let row = null;
          let fetched = false;
          for (let attempt = 0; attempt <= TRANSIENT_RETRIES && !fetched; attempt += 1) {
            try { row = await online.getGameState(user, roomId); fetched = true; } catch (e2) {
              if (isPermanentSyncError(e2)) { markBroken(); return false; }
              if (attempt < TRANSIENT_RETRIES) await sleep(backoffMs(attempt));
            }
          }
          if (!fetched) { toastTransient(); return false; }
          if (!row) return false; // row vanished; next publish starts from versionRef
          versionRef.current = Math.max(versionRef.current, row.version);
          if (row.game === game && merge) {
            const merged = merge(row.state || {});
            if (merged && merged.state) {
              fromCaller = false;
              snapshot = merged.state;
              turn = merged.turnProfileId ?? null;
              continue; // retry with the fresh version
            }
          }
          if (row.game === game && onRemoteRef.current) onRemoteRef.current(row.state || {}, row);
          if (showToast) showToast('Doosre dost ki move pehle aa gayi, game update ho gaya');
          return false;
        }
      }
    };
    // Serialize publishes so expected-version never races itself.
    queueRef.current = queueRef.current.then(job, job);
    return queueRef.current;
  };

  // For draw strokes: publish at most every `ms`, always the latest snapshot.
  // `state` may be a function (Draw H2): it is called at SEND time, so the
  // snapshot carries the newest dots/phase instead of the stale values
  // captured when the stroke point was added. It may return the snapshot
  // directly, { state, turnProfileId }, or null/undefined to skip sending.
  // `turnProfileId` may likewise be a function, evaluated at send time.
  const publishDebounced = (state, turnProfileId = null, ms = 350) => {
    if (!inRoom || brokenRef.current) return;
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      let snapshot = state;
      let turn = turnProfileId;
      try {
        if (typeof snapshot === 'function') snapshot = snapshot();
        if (typeof turn === 'function') turn = turn();
      } catch (e) { return; } // snapshot builder blew up; skip this send
      if (snapshot && typeof snapshot === 'object'
        && snapshot.state && typeof snapshot.state === 'object'
        && 'turnProfileId' in snapshot) {
        turn = snapshot.turnProfileId ?? null;
        snapshot = snapshot.state;
      }
      if (!snapshot || typeof snapshot !== 'object') return;
      publish(snapshot, turn);
    }, ms);
  };

  return {
    inRoom,
    onlineGame: inRoom && !syncBroken,
    ready,
    publish,
    publishDebounced,
  };
}

// Human seats for a game: real room members in join order (me guaranteed
// present even if the member list has not refreshed yet).
export function humanSeats(members, user) {
  const list = (members || []).filter((m) => m && m.id);
  if (user && user.id && !list.some((m) => m.id === user.id)) {
    return [{ id: user.id, name: user.name || 'Main', color: user.color }, ...list];
  }
  return list;
}

// Who drives bot turns / timers so two phones never both move a bot: the
// game host while they are still in the room, else the first seated human
// still present, else the first room member.
export function isBotDriver(snapshot, members, user) {
  if (!user || !user.id) return true; // local solo
  const present = new Set((members || []).map((m) => m.id));
  if (snapshot && snapshot.hostId && present.has(snapshot.hostId)) {
    return snapshot.hostId === user.id;
  }
  const seated = ((snapshot && snapshot.players) || [])
    .filter((p) => p && p.id && present.has(p.id));
  if (seated.length) return seated[0].id === user.id;
  const first = (members || [])[0];
  return !first || first.id === user.id;
}

export const newGameId = () =>
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

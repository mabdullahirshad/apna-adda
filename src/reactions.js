import { useCallback, useEffect, useRef } from 'react';
import { supabase } from './supabaseClient';

// Emoji reactions over Supabase Realtime broadcast on the room channel.
// self:false + the from-check below mean your own reaction never echoes back;
// the sender shows it locally right away (existing Style 3 bubble in App.js).
export function useRoomReactions({ roomId, userId, onReaction }) {
  const channelRef = useRef(null);
  const readyRef = useRef(false);
  const queueRef = useRef([]);
  const onReactionRef = useRef(onReaction);
  onReactionRef.current = onReaction;

  useEffect(() => {
    if (!roomId || !userId) return undefined;
    readyRef.current = false;
    queueRef.current = [];
    let alive = true;
    let current = null;
    let retryTimer = null;
    let retried = false;

    const connect = () => {
      if (!alive) return;
      const ch = supabase
        .channel(`room:${roomId}`, { config: { broadcast: { self: false, ack: false } } })
        .on('broadcast', { event: 'reaction' }, ({ payload }) => {
          if (!payload || payload.from === userId || !payload.emoji) return;
          if (onReactionRef.current) onReactionRef.current(payload);
        })
        .subscribe((status) => {
          if (!alive || current !== ch) return; // stale channel (cleanup/retry)
          if (status === 'SUBSCRIBED') {
            readyRef.current = true;
            const queued = queueRef.current.splice(0);
            queued.forEach((msg) => { ch.send(msg).catch(() => {}); });
            return;
          }
          // One retry on a failed/timed-out subscribe instead of staying
          // silently dead for the whole room session. Queued reactions are
          // kept and flushed when the retry subscribes.
          if ((status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED')
            && !retried) {
            retried = true;
            readyRef.current = false;
            current = null;
            if (channelRef.current === ch) channelRef.current = null;
            // Remove the dead channel first: Supabase reuses a channel with
            // the same topic, and .on() after subscribe would throw.
            Promise.resolve(supabase.removeChannel(ch))
              .catch(() => {})
              .then(() => {
                if (!alive) return;
                retryTimer = setTimeout(connect, 1000);
              });
          }
        });
      current = ch;
      channelRef.current = ch;
    };
    connect();

    return () => {
      alive = false;
      if (retryTimer) clearTimeout(retryTimer);
      if (current && channelRef.current === current) channelRef.current = null;
      readyRef.current = false;
      queueRef.current = [];
      if (current) supabase.removeChannel(current);
    };
  }, [roomId, userId]);

  const sendReaction = useCallback((payload) => {
    if (!roomId || !userId) return;
    const msg = {
      type: 'broadcast',
      event: 'reaction',
      payload: { ...payload, from: userId, at: Date.now() },
    };
    // Queue while subscribing / during the one retry (channelRef is null
    // then); flushed on SUBSCRIBED.
    if (readyRef.current && channelRef.current) channelRef.current.send(msg).catch(() => {});
    else if (queueRef.current.length < 10) queueRef.current.push(msg);
  }, [roomId, userId]);

  return sendReaction;
}

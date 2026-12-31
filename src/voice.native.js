import { useEffect, useRef } from 'react';
import { supabase } from './supabaseClient';

// Real voice for a room: WebRTC mesh (2-8 dost, max 7 peers each) with
// Supabase Realtime broadcast as the signaling channel: room:<id>:voice.
// Audio goes phone-to-phone; Supabase only carries offer/answer/ICE messages.
//
// NAT note: only free public STUN is configured, so calls work on most home
// Wi-Fi / mobile networks but can fail behind strict/symmetric NAT or some
// carrier CGNAT. A TURN server fixes that; set EXPO_PUBLIC_TURN_URL,
// EXPO_PUBLIC_TURN_USERNAME and EXPO_PUBLIC_TURN_CREDENTIAL to add one
// without code changes.

let webRtc = null;
let webRtcTried = false;
function loadWebRtc() {
  if (!webRtcTried) {
    webRtcTried = true;
    try {
      // Lazy + guarded: importing react-native-webrtc throws when the native
      // module is missing (Expo Go), and the app must still open there.
      // eslint-disable-next-line global-require
      webRtc = require('react-native-webrtc');
    } catch (e) {
      webRtc = null;
    }
  }
  return webRtc;
}

// Speaker/earpiece routing goes through expo-av's audio mode: speakerOn
// plays through the loudspeaker, speakerOn=false through the earpiece
// (Android). Calls are serialized on one module-level chain so a cleanup
// reset can never land after the next room's join/toggle apply, and every
// call is guarded — a routing failure must never break the call itself.
let audioModeChain = Promise.resolve();
function queueAudioMode(mode) {
  audioModeChain = audioModeChain
    .then(async () => {
      try {
        // eslint-disable-next-line global-require
        const { Audio } = require('expo-av');
        if (Audio && Audio.setAudioModeAsync) await Audio.setAudioModeAsync(mode);
      } catch (e) {}
    })
    .catch(() => {});
  return audioModeChain;
}
function applySpeakerRouting(speakerOn) {
  return queueAudioMode({
    playThroughEarpieceAndroid: !speakerOn,
    allowsRecordingIOS: true,
    playsInSilentModeIOS: true,
  });
}
function resetAudioMode() {
  return queueAudioMode({
    playThroughEarpieceAndroid: false,
    allowsRecordingIOS: false,
    playsInSilentModeIOS: false,
  });
}

function iceServers() {
  const servers = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ];
  const turnUrl = process.env.EXPO_PUBLIC_TURN_URL;
  if (turnUrl) {
    servers.push({
      urls: turnUrl,
      username: process.env.EXPO_PUBLIC_TURN_USERNAME || '',
      credential: process.env.EXPO_PUBLIC_TURN_CREDENTIAL || '',
    });
  }
  return servers;
}

export function useVoiceRoom({ roomId, userId, memberIds, micOn, speakerOn, onError }) {
  const sessionRef = useRef(null);
  const micRef = useRef(micOn);
  const speakerRef = useRef(speakerOn);
  const membersRef = useRef(memberIds || []);
  const errorRef = useRef(onError);
  micRef.current = micOn;
  speakerRef.current = speakerOn;
  membersRef.current = memberIds || [];
  errorRef.current = onError;

  // Join / leave the voice mesh with the room. Leaving the room, logging out
  // (room becomes null) or unmounting all run the same cleanup.
  useEffect(() => {
    if (!roomId || !userId) return undefined;
    const rtc = loadWebRtc();
    if (!rtc) {
      if (errorRef.current) {
        errorRef.current('Voice ke liye naya dev build chahiye, Expo Go mein voice nahi chalegi.');
      }
      return undefined;
    }
    const { mediaDevices, RTCPeerConnection, RTCSessionDescription, RTCIceCandidate } = rtc;

    let cancelled = false;
    let channel = null;
    let channelReady = false;
    let everSubscribed = false;
    let localStream = null;
    let acquiringMic = false;
    let micErrorShown = false;
    const sendQueue = [];
    // remoteId -> { pc, remoteStream, pendingIce, makingOffer, lastRestart,
    //               disconnectedSince, restarting }
    const peers = new Map();
    // remoteId -> Promise chain serializing that peer's signals (V6).
    const signalChains = new Map();

    const isInitiator = (remoteId) => String(userId) < String(remoteId);

    const send = (payload) => {
      const msg = { type: 'broadcast', event: 'signal', payload: { from: userId, ...payload } };
      if (channel && channelReady) channel.send(msg).catch(() => {});
      else if (sendQueue.length < 100) sendQueue.push(msg);
    };

    const applyMic = () => {
      if (localStream) localStream.getAudioTracks().forEach((t) => { t.enabled = !!micRef.current; });
    };
    const applySpeakerTo = (stream) => {
      if (stream) stream.getAudioTracks().forEach((t) => { t.enabled = !!speakerRef.current; });
    };

    // Cap our outgoing audio at 32 kbps per peer — plenty for voice, and it
    // keeps a 7-peer mesh usable on weak mobile data. Fully guarded:
    // getParameters/setParameters support varies across WebRTC builds.
    const capSenderBitrate = (pc) => {
      try {
        pc.getSenders().forEach((sender) => {
          try {
            if (!sender.track || sender.track.kind !== 'audio') return;
            if (!sender.getParameters || !sender.setParameters) return;
            const params = sender.getParameters();
            if (!params) return;
            if (!params.encodings || !params.encodings.length) params.encodings = [{}];
            params.encodings.forEach((enc) => { enc.maxBitrate = 32000; });
            const result = sender.setParameters(params);
            if (result && result.catch) result.catch(() => {});
          } catch (e) {}
        });
      } catch (e) {}
    };

    const closePeer = (remoteId) => {
      const entry = peers.get(remoteId);
      if (!entry) return;
      peers.delete(remoteId);
      try {
        entry.pc.onicecandidate = null;
        entry.pc.ontrack = null;
        entry.pc.onaddstream = null;
        entry.pc.onconnectionstatechange = null;
        entry.pc.oniceconnectionstatechange = null;
        entry.pc.close();
      } catch (e) {}
    };

    // Returns true only when an offer was actually sent, so callers can
    // stamp restart throttles only on a real attempt.
    const makeOffer = async (remoteId, iceRestart = false) => {
      const entry = peers.get(remoteId);
      if (!entry || entry.makingOffer) return false;
      const { pc } = entry;
      if (pc.signalingState !== 'stable') return false;
      entry.makingOffer = true;
      try {
        const offer = await pc.createOffer(iceRestart ? { iceRestart: true } : undefined);
        if (cancelled || peers.get(remoteId) !== entry) return false;
        await pc.setLocalDescription(offer);
        if (cancelled || peers.get(remoteId) !== entry) return false;
        capSenderBitrate(pc);
        send({
          to: remoteId, type: 'offer',
          sdp: { type: pc.localDescription.type, sdp: pc.localDescription.sdp },
        });
        return true;
      } catch (e) {
        // Peer vanished mid-offer; member sync / bye will clean up.
        return false;
      } finally {
        entry.makingOffer = false;
      }
    };

    // Initiator-only ICE restart, at most once every 10s per peer. The
    // throttle is stamped only if the offer actually went out (signaling
    // stable, no offer already in flight); otherwise the next watchdog
    // tick retries instead of being blocked by a phantom attempt. When
    // signaling is stuck non-stable and recreateIfUnstable is set (the
    // watchdog path, after >10s bad), the peer is rebuilt from scratch —
    // a fresh offer with fresh ICE credentials unsticks both sides.
    const attemptIceRestart = async (remoteId, entry, recreateIfUnstable = false) => {
      if (cancelled || !isInitiator(remoteId)) return;
      if (!entry || peers.get(remoteId) !== entry || entry.restarting) return;
      if (Date.now() - entry.lastRestart < 10000) return;
      entry.restarting = true;
      try {
        if (entry.pc.signalingState !== 'stable') {
          if (!recreateIfUnstable) return;
          closePeer(remoteId);
          const fresh = ensurePeer(remoteId);
          const sent = await makeOffer(remoteId);
          if (sent && peers.get(remoteId) === fresh) fresh.lastRestart = Date.now();
          return;
        }
        const sent = await makeOffer(remoteId, true);
        if (sent && peers.get(remoteId) === entry) entry.lastRestart = Date.now();
      } catch (e) {
        // Watchdog will retry on a later tick if the peer is still bad.
      } finally {
        entry.restarting = false;
      }
    };

    const ensurePeer = (remoteId) => {
      const existing = peers.get(remoteId);
      if (existing) return existing;
      const pc = new RTCPeerConnection({ iceServers: iceServers(), iceCandidatePoolSize: 4 });
      const entry = {
        pc,
        remoteStream: null,
        pendingIce: [],
        makingOffer: false,
        lastRestart: 0,
        disconnectedSince: 0,
        restarting: false,
      };
      peers.set(remoteId, entry);
      if (localStream) {
        localStream.getTracks().forEach((t) => pc.addTrack(t, localStream));
        capSenderBitrate(pc);
      } else {
        // Listen-only until the mic is granted; acquireMic() adds the track
        // and renegotiates afterwards.
        try { pc.addTransceiver('audio', { direction: 'recvonly' }); } catch (e) {}
      }
      pc.onicecandidate = (event) => {
        if (event.candidate) {
          send({
            to: remoteId, type: 'ice',
            candidate: event.candidate.toJSON ? event.candidate.toJSON() : event.candidate,
          });
        }
      };
      pc.ontrack = (event) => {
        if (event.streams && event.streams[0]) {
          entry.remoteStream = event.streams[0];
          applySpeakerTo(entry.remoteStream);
        } else if (event.track) {
          event.track.enabled = !!speakerRef.current;
        }
      };
      pc.onaddstream = (event) => {
        entry.remoteStream = event.stream;
        applySpeakerTo(entry.remoteStream);
      };
      // Track how long the peer has been failed/disconnected so the
      // watchdog can act once it has been bad for >10s.
      const noteState = () => {
        const bad = pc.connectionState === 'failed' || pc.connectionState === 'disconnected'
          || pc.iceConnectionState === 'failed' || pc.iceConnectionState === 'disconnected';
        if (bad) {
          if (!entry.disconnectedSince) entry.disconnectedSince = Date.now();
        } else if (pc.connectionState === 'connected'
          || pc.iceConnectionState === 'connected' || pc.iceConnectionState === 'completed') {
          entry.disconnectedSince = 0;
        }
      };
      pc.onconnectionstatechange = () => {
        noteState();
        if (pc.connectionState === 'failed') attemptIceRestart(remoteId, entry);
        if (pc.connectionState === 'closed') closePeer(remoteId);
      };
      pc.oniceconnectionstatechange = () => {
        noteState();
        if (pc.iceConnectionState === 'failed') attemptIceRestart(remoteId, entry);
      };
      return entry;
    };

    const flushIce = async (entry) => {
      const queued = entry.pendingIce.splice(0);
      for (const candidate of queued) {
        try { await entry.pc.addIceCandidate(new RTCIceCandidate(candidate)); } catch (e) {}
      }
    };

    const acquireMic = async () => {
      if (localStream || acquiringMic || cancelled) return !!localStream;
      acquiringMic = true;
      try {
        const stream = await mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
          video: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return false;
        }
        localStream = stream;
        applyMic();
        // Peers created listen-only now get our mic track + renegotiation.
        peers.forEach((entry, remoteId) => {
          const hasAudio = entry.pc.getSenders().some((s) => s.track && s.track.kind === 'audio');
          if (hasAudio) return;
          stream.getTracks().forEach((t) => entry.pc.addTrack(t, stream));
          capSenderBitrate(entry.pc);
          if (isInitiator(remoteId)) makeOffer(remoteId);
          else send({ to: remoteId, type: 'hello', renegotiate: true });
        });
        return true;
      } catch (e) {
        // Mic denied/unavailable: stay in the call listen-only.
        if (!micErrorShown && errorRef.current) {
          micErrorShown = true;
          errorRef.current('Mic ki ijazat nahi mili, tum doston ko sun sakte ho lekin bol nahi sakte. Phone ki Settings mein ja kar Apna Adda ke liye Mic ki ijazat (permission) on karo, phir room dobara join karo.');
        }
        return false;
      } finally {
        acquiringMic = false;
      }
    };

    const syncMembers = (ids) => {
      if (cancelled) return;
      const others = [...new Set((ids || []).filter((id) => id && id !== userId))].slice(0, 7);
      [...peers.keys()].forEach((id) => { if (!others.includes(id)) closePeer(id); });
      others.forEach((id) => {
        const entry = ensurePeer(id);
        // First offer only; if it is lost because the other side had not
        // subscribed yet, their 'hello' makes us resend it (see below).
        if (isInitiator(id) && entry.pc.signalingState === 'stable' && !entry.pc.localDescription) {
          makeOffer(id);
        }
      });
    };

    const handleSignalInner = async (payload) => {
      if (cancelled || !payload || !payload.from || payload.from === userId) return;
      if (payload.to && payload.to !== userId) return;
      const remoteId = payload.from;
      // Only current room members may signal us; anyone else (stale room,
      // left member, spoofed broadcast) is ignored completely.
      const isMember = (membersRef.current || [])
        .some((id) => String(id) === String(remoteId));
      if (!isMember) return;
      try {
        if (payload.type === 'hello') {
          const entry = ensurePeer(remoteId);
          if (isInitiator(remoteId)) {
            if (payload.renegotiate) await makeOffer(remoteId);
            else if (entry.pc.signalingState === 'have-local-offer' && entry.pc.localDescription) {
              // Our first offer may have been sent before they subscribed.
              send({
                to: remoteId, type: 'offer',
                sdp: { type: entry.pc.localDescription.type, sdp: entry.pc.localDescription.sdp },
              });
            } else if (!entry.pc.localDescription) {
              await makeOffer(remoteId);
            }
          } else if (!payload.to) {
            // Tell the initiator we are subscribed and ready for their offer.
            send({ to: remoteId, type: 'hello' });
          }
        } else if (payload.type === 'offer' && payload.sdp) {
          const entry = ensurePeer(remoteId);
          const { pc } = entry;
          if (pc.signalingState === 'stable' && pc.currentRemoteDescription
              && pc.currentRemoteDescription.sdp === payload.sdp.sdp && pc.localDescription) {
            // Duplicate offer: our answer was probably lost, resend it.
            send({
              to: remoteId, type: 'answer',
              sdp: { type: pc.localDescription.type, sdp: pc.localDescription.sdp },
            });
            return;
          }
          const collision = entry.makingOffer || pc.signalingState !== 'stable';
          if (collision && isInitiator(remoteId)) return; // impolite side keeps its offer
          if (collision) {
            try { await pc.setLocalDescription({ type: 'rollback' }); } catch (e) {}
          }
          await pc.setRemoteDescription(new RTCSessionDescription(payload.sdp));
          await flushIce(entry);
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          capSenderBitrate(pc);
          send({
            to: remoteId, type: 'answer',
            sdp: { type: pc.localDescription.type, sdp: pc.localDescription.sdp },
          });
        } else if (payload.type === 'answer' && payload.sdp) {
          const entry = peers.get(remoteId);
          if (!entry || entry.pc.signalingState !== 'have-local-offer') return;
          await entry.pc.setRemoteDescription(new RTCSessionDescription(payload.sdp));
          await flushIce(entry);
        } else if (payload.type === 'ice' && payload.candidate) {
          const entry = ensurePeer(remoteId);
          if (entry.pc.remoteDescription) {
            try { await entry.pc.addIceCandidate(new RTCIceCandidate(payload.candidate)); } catch (e) {}
          } else if (entry.pendingIce.length < 50) {
            entry.pendingIce.push(payload.candidate);
          }
        } else if (payload.type === 'bye') {
          closePeer(remoteId);
        }
      } catch (e) {
        // A stale/broken signal must never take the room down.
      }
    };

    // Serialize signals per peer: offers/answers/ICE from one dost are
    // handled strictly in arrival order, so a fast answer can never race
    // the offer handling (or ICE the remote description) on the same pc.
    const handleSignal = (payload) => {
      if (cancelled || !payload || !payload.from || payload.from === userId) return;
      if (payload.to && payload.to !== userId) return;
      const remoteId = payload.from;
      const previous = signalChains.get(remoteId) || Promise.resolve();
      const next = previous
        .then(() => handleSignalInner(payload))
        .catch(() => {});
      signalChains.set(remoteId, next);
      next.then(() => {
        if (signalChains.get(remoteId) === next) signalChains.delete(remoteId);
      });
    };

    // Watchdog: every 8s, any peer stuck failed/disconnected for >10s gets
    // a nudge — the initiator ICE-restarts (rebuilding the peer if its
    // signaling is stuck non-stable), the other side asks the initiator to
    // renegotiate via hello. Covers 'disconnected' peers that never reach
    // 'failed' and restarts whose offer was lost.
    const watchdog = setInterval(() => {
      if (cancelled) return;
      const now = Date.now();
      [...peers.entries()].forEach(([remoteId, entry]) => {
        const { pc } = entry;
        const bad = pc.connectionState === 'failed' || pc.connectionState === 'disconnected'
          || pc.iceConnectionState === 'failed' || pc.iceConnectionState === 'disconnected';
        if (!bad) {
          entry.disconnectedSince = 0;
          return;
        }
        if (!entry.disconnectedSince) {
          entry.disconnectedSince = now;
          return;
        }
        if (now - entry.disconnectedSince <= 10000) return;
        if (isInitiator(remoteId)) attemptIceRestart(remoteId, entry, true);
        else send({ to: remoteId, type: 'hello', renegotiate: true });
      });
    }, 8000);

    // Route audio per the current speaker toggle as soon as we join.
    applySpeakerRouting(speakerRef.current);

    channel = supabase
      .channel(`room:${roomId}:voice`, { config: { broadcast: { self: false, ack: false } } })
      .on('broadcast', { event: 'signal' }, ({ payload }) => { handleSignal(payload); })
      .subscribe((status) => {
        if (cancelled) return;
        if (status === 'SUBSCRIBED') {
          // First subscribe and every resubscribe after an error/timeout/
          // close land here: flush queued signals, re-hello so peers know
          // we are back, and re-sync members so lost offers are resent.
          if (everSubscribed) {
            // Resubscribe — same re-hello + syncMembers below.
          }
          everSubscribed = true;
          channelReady = true;
          sendQueue.splice(0).forEach((msg) => { channel.send(msg).catch(() => {}); });
          send({ type: 'hello' });
          syncMembers(membersRef.current);
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          // Supabase rejoins the channel itself; until SUBSCRIBED fires
          // again, send() queues instead of dropping signals.
          channelReady = false;
        }
      });

    // Joining a room starts the mic (track stays disabled while muted).
    acquireMic().then(() => syncMembers(membersRef.current));

    const session = {
      syncMembers,
      setMic: (on) => {
        applyMic();
        if (on && !localStream) acquireMic();
      },
      setSpeaker: (on) => {
        peers.forEach((entry) => applySpeakerTo(entry.remoteStream));
        applySpeakerRouting(on);
      },
    };
    sessionRef.current = session;

    return () => {
      cancelled = true;
      clearInterval(watchdog);
      if (sessionRef.current === session) sessionRef.current = null;
      if (channel && channelReady) {
        channel.send({ type: 'broadcast', event: 'signal', payload: { from: userId, type: 'bye' } })
          .catch(() => {});
      }
      channelReady = false;
      [...peers.keys()].forEach(closePeer);
      signalChains.clear();
      if (localStream) {
        localStream.getTracks().forEach((t) => t.stop());
        localStream = null;
      }
      if (channel) supabase.removeChannel(channel);
      resetAudioMode();
    };
  }, [roomId, userId]);

  useEffect(() => {
    if (sessionRef.current) sessionRef.current.syncMembers(memberIds || []);
  }, [memberIds]);

  useEffect(() => {
    if (sessionRef.current) sessionRef.current.setMic(micOn);
  }, [micOn]);

  useEffect(() => {
    if (sessionRef.current) sessionRef.current.setSpeaker(speakerOn);
  }, [speakerOn]);

  return { supported: !!loadWebRtc() };
}

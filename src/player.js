// Web players. Metro picks player.native.js on Android/iOS and this file
// on web, so expo-av / react-native-webview never enter the web bundle.
// Same props API as the native file:
//   Mp4Player / YouTubePlayer / EmbedPlayer
//   { playing, muted, loop, controls, startAtSec, seekToSec, seekNonce,
//     onProgress(sec, durSec), onEnded, onError, style }
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { resolveYouTubeStream } from './media';

const fill = {
  position: 'absolute', top: 0, left: 0, width: '100%', height: '100%',
  backgroundColor: '#000', border: 'none',
};

export function Mp4Player({ uri, audioUri, playing = true, muted = false, loop = false, startAtSec = 0, seekToSec, seekNonce = 0, fullscreenNonce = 0, onProgress, onEnded, onError, onReady, resizeMode = 'cover' }) {
  const ref = useRef(null);
  const audioRef = useRef(null);
  const readySentRef = useRef(false);
  const startRef = useRef(startAtSec);
  startRef.current = startAtSec;

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    if (playing) { const p = v.play(); if (p && p.catch) p.catch(() => {}); }
    else v.pause();
  }, [playing, uri]);

  useEffect(() => { if (ref.current) ref.current.muted = !!muted; }, [muted]);

  useEffect(() => {
    if (!seekNonce || seekToSec == null) return;
    try { if (ref.current) ref.current.currentTime = Math.max(0, seekToSec); } catch (e) {}
    try { if (audioRef.current) audioRef.current.currentTime = Math.max(0, seekToSec); } catch (e) {}
  }, [seekNonce]);
  useEffect(() => {
    if (!fullscreenNonce || !ref.current) return;
    try { const p = ref.current.requestFullscreen && ref.current.requestFullscreen(); if (p && p.catch) p.catch(() => {}); } catch (e) {}
  }, [fullscreenNonce]);
  useEffect(() => { if (audioRef.current) audioRef.current.muted = !!muted; }, [muted]);
  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    if (playing) { const p = a.play(); if (p && p.catch) p.catch(() => {}); } else a.pause();
  }, [playing, audioUri]);

  const videoEl = React.createElement('video', {
    key: uri,
    ref, src: uri, style: { ...fill, display: 'block', objectFit: resizeMode === 'contain' ? 'contain' : 'cover' },
    autoPlay: playing, muted: audioUri ? true : muted, loop, playsInline: true, controls: false,
    onLoadedMetadata: (e) => {
      const v = e.target;
      const dur = v.duration || 0;
      const start = startRef.current || 0;
      if (start > 1 && dur > 0) { try { v.currentTime = loop ? start % dur : Math.min(start, Math.max(0, dur - 1)); } catch (err) {} }
      if (onProgress) onProgress(v.currentTime || 0, dur, !v.paused);
    },
    onPlaying: () => { if (!readySentRef.current) { readySentRef.current = true; if (onReady) onReady(); } },
    onTimeUpdate: (e) => {
      const v = e.target;
      if (onProgress) onProgress(v.currentTime || 0, v.duration || 0, !v.paused);
      const a = audioRef.current;
      if (a && !v.paused && Math.abs((a.currentTime || 0) - (v.currentTime || 0)) > 0.7) {
        try { a.currentTime = v.currentTime || 0; } catch (err) {}
      }
    },
    onEnded: () => { if (onEnded) onEnded(); },
    onError: () => { if (onError) onError(); },
  });
  if (!audioUri) return videoEl;
  return React.createElement(React.Fragment, null, videoEl,
    React.createElement('video', {
      key: audioUri, ref: audioRef, src: audioUri,
      style: { position: 'absolute', width: 1, height: 1, opacity: 0 },
      autoPlay: playing, muted, loop, playsInline: true, controls: false,
      onError: () => { if (onError) onError(); },
    }));
}

function ytCommand(frame, func, args) {
  try {
    if (frame && frame.contentWindow) {
      frame.contentWindow.postMessage(JSON.stringify({ event: 'command', func, args: args || [] }), '*');
    }
  } catch (e) {}
}

const VQ = { 144: 'tiny', 240: 'small', 360: 'medium', 480: 'large', 720: 'hd720', 1080: 'hd1080' };
export function YouTubePlayer(props) {
  const { videoId, quality = 'auto', playing = true, onError, onReady, onQualities, onProgress } = props;
  const [phase, setPhase] = useState(0); // 0 stream, 1 embed, 2 fresh stream, 3 fail
  const [stream, setStream] = useState(undefined);
  const errRef = useRef(onError); errRef.current = onError;
  const qRef = useRef(onQualities); qRef.current = onQualities;
  const lastProgressRef = useRef(Date.now());
  const lastPosRef = useRef(-1);
  useEffect(() => { setPhase(0); setStream(undefined); lastProgressRef.current = Date.now(); lastPosRef.current = -1; }, [videoId, quality]);
  useEffect(() => {
    if (phase === 1 || phase === 3) return undefined;
    let alive = true;
    setStream(undefined);
    resolveYouTubeStream(videoId, quality, phase === 2)
      .then((st) => {
        if (!alive) return;
        if (qRef.current) qRef.current(st ? st.available : null);
        if (st && st.url) setStream(st);
        else setPhase((p) => { if (p === 0) return 1; if (errRef.current) errRef.current(); return 3; });
      })
      .catch(() => { if (alive) setPhase((p) => { if (p === 0) return 1; if (errRef.current) errRef.current(); return 3; }); });
    return () => { alive = false; };
  }, [videoId, quality, phase]);
  const failPhase = () => {
    lastProgressRef.current = Date.now(); lastPosRef.current = -1;
    setPhase((p) => { if (p >= 2) { if (errRef.current) errRef.current(); return 3; } return p + 1; });
  };
  const failRef = useRef(failPhase); failRef.current = failPhase;
  useEffect(() => {
    if (!playing || phase === 3) return undefined;
    const iv = setInterval(() => {
      if (Date.now() - lastProgressRef.current > 9000) failRef.current();
    }, 1000);
    return () => clearInterval(iv);
  }, [playing, phase, videoId]);
  const handleProgress = (sec, dur, isPlaying) => {
    if (isPlaying && Math.abs(sec - lastPosRef.current) > 0.2) {
      lastPosRef.current = sec; lastProgressRef.current = Date.now();
    }
    if (onProgress) onProgress(sec, dur, isPlaying);
  };
  if (phase === 3) return null;
  if (phase === 1) return <EmbedYouTubePlayer {...props} onProgress={handleProgress} onReady={onReady} onError={() => failRef.current()} />;
  if (stream === undefined) return null;
  if (stream && stream.url) {
    return <Mp4Player {...props} key={`${phase}-${stream.url}`} uri={stream.url} audioUri={stream.audioUrl || null} onProgress={handleProgress} onReady={onReady} onError={() => failRef.current()} />;
  }
  return null;
}

function EmbedYouTubePlayer({ videoId, playing = true, muted = false, loop = false, controls = false, coverCrop = false, quality = 'auto', captionsOn = false, fullscreenNonce = 0, startAtSec = 0, seekToSec, seekNonce = 0, onProgress, onEnded, onError, onReady }) {
  const ref = useRef(null);
  const cbRef = useRef({});
  cbRef.current = { onProgress, onEnded, onError, onReady };
  const playingSentRef = useRef(false);
  const src = useMemo(() => {
    const params = new URLSearchParams({
      autoplay: '1', mute: '1', playsinline: '1', rel: '0',
      controls: controls ? '1' : '0', enablejsapi: '1',
      cc_load_policy: captionsOn ? '1' : '0',
      start: String(Math.max(0, Math.floor(startAtSec || 0))),
    });
    if (loop) { params.set('loop', '1'); params.set('playlist', videoId); }
    if (quality && quality !== 'auto' && VQ[quality]) params.set('vq', VQ[quality]);
    try {
      if (/^https?:$/.test(window.location.protocol)) params.set('origin', window.location.origin);
    } catch (e) {}
    return `https://www.youtube-nocookie.com/embed/${videoId}?${params.toString()}`;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videoId, quality]);
  useEffect(() => {
    const onMsg = (event) => {
      if (!ref.current || event.source !== ref.current.contentWindow) return;
      let data = event.data;
      if (typeof data === 'string') { try { data = JSON.parse(data); } catch (e) { return; } }
      if (!data) return;
      if (data.event === 'infoDelivery' && data.info) {
        if (cbRef.current.onProgress && typeof data.info.currentTime === 'number') {
          cbRef.current.onProgress(data.info.currentTime, data.info.duration || 0, data.info.playerState === 1);
        }
        if (data.info.playerState === 1 && !playingSentRef.current) {
          playingSentRef.current = true;
          if (!muted) { ytCommand(ref.current, 'unMute'); ytCommand(ref.current, 'setVolume', [100]); }
          if (cbRef.current.onReady) cbRef.current.onReady();
        }
        if (data.info.playerState === 0 && cbRef.current.onEnded) cbRef.current.onEnded();
      }
      if (data.event === 'onStateChange' && data.info === 1 && !playingSentRef.current) {
        playingSentRef.current = true;
        if (!muted) { ytCommand(ref.current, 'unMute'); ytCommand(ref.current, 'setVolume', [100]); }
        if (cbRef.current.onReady) cbRef.current.onReady();
      }
      if (data.event === 'onError' && cbRef.current.onError) cbRef.current.onError(data.info);
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, [videoId, muted]);
  const firstRef = useRef(true);
  useEffect(() => {
    if (firstRef.current) { firstRef.current = false; return; }
    ytCommand(ref.current, playing ? 'playVideo' : 'pauseVideo');
  }, [playing]);
  useEffect(() => { ytCommand(ref.current, muted ? 'mute' : 'unMute'); if (!muted) ytCommand(ref.current, 'setVolume', [100]); }, [muted]);
  useEffect(() => {
    if (captionsOn) { ytCommand(ref.current, 'loadModule', ['captions']); ytCommand(ref.current, 'setOption', ['captions', 'track', {}]); }
    else { ytCommand(ref.current, 'setOption', ['captions', 'track', null]); ytCommand(ref.current, 'unloadModule', ['captions']); }
  }, [captionsOn]);
  useEffect(() => {
    if (!fullscreenNonce || !ref.current) return;
    try { const p = ref.current.requestFullscreen && ref.current.requestFullscreen(); if (p && p.catch) p.catch(() => {}); } catch (e) {}
  }, [fullscreenNonce]);
  useEffect(() => {
    if (!seekNonce || seekToSec == null) return;
    ytCommand(ref.current, 'seekTo', [Math.max(0, seekToSec), true]);
  }, [seekNonce]);
  return React.createElement('iframe', {
    key: `${videoId}-${quality}`,
    ref, src, style: coverCrop
      ? { position: 'absolute', top: '50%', left: '50%', width: 'max(100%, 56.25vh)', height: 'max(100%, 177.78vw)', transform: 'translate(-50%,-50%)', backgroundColor: '#000', border: 'none', display: 'block' }
      : { ...fill, display: 'block' },
    title: 'YouTube video player',
    allow: 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen',
    allowFullScreen: true,
    referrerPolicy: 'strict-origin-when-cross-origin',
    onLoad: () => {
      const frame = ref.current;
      const handshake = () => {
        try { frame.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: videoId, channel: 'widget' }), '*'); } catch (e) {}
      };
      handshake();
      let n = 0;
      const iv = setInterval(() => { handshake(); if (++n > 6) clearInterval(iv); }, 500);
      if (!playing) ytCommand(frame, 'pauseVideo');
    },
    onError: () => { if (onError) onError(); },
  });
}

export function EmbedPlayer({ url, onError }) {
  return React.createElement('iframe', {
    key: url,
    src: url, style: { ...fill, backgroundColor: '#fff' }, title: 'Embedded post',
    allow: 'autoplay; encrypted-media; picture-in-picture',
    onError: () => { if (onError) onError(); },
  });
}

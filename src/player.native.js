// Native (Android/iOS) players.
import React, { useEffect, useMemo, useRef } from 'react';
import { StyleSheet } from 'react-native';
import { Video, ResizeMode, Audio } from 'expo-av';
import { WebView } from 'react-native-webview';

const APP_ORIGIN = 'https://com.apnaadda.app';

function ensureAudioMode() {
  try {
    if (Audio && Audio.setAudioModeAsync) {
      Audio.setAudioModeAsync({
        playsInSilentModeIOS: true,
        allowsRecordingIOS: false,
        staysActiveInBackground: false,
        shouldDuckAndroid: true,
        playThroughEarpieceAndroid: false,
      }).catch(() => {});
    }
  } catch (e) {}
}

export function Mp4Player({ uri, audioUri, playing = true, muted = false, loop = false, startAtSec = 0, seekToSec, seekNonce = 0, fullscreenNonce = 0, onProgress, onEnded, onError, onReady, style, resizeMode = 'cover' }) {
  const ref = useRef(null);
  const audioRef = useRef(null);
  const startRef = useRef(startAtSec);
  startRef.current = startAtSec;
  const loadedForRef = useRef(null);
  const readySentRef = useRef(false);
  const cbRef = useRef({});
  cbRef.current = { onProgress, onEnded, onError, onReady };

  useEffect(() => { ensureAudioMode(); }, [uri]);
  useEffect(() => {
    if (!seekNonce) return;
    const ms = Math.max(0, (seekToSec || 0) * 1000);
    if (ref.current) ref.current.setPositionAsync(ms).catch(() => {});
    if (audioRef.current) audioRef.current.setPositionAsync(ms).catch(() => {});
  }, [seekNonce]);
  useEffect(() => {
    if (!fullscreenNonce || !ref.current) return;
    try {
      const p = ref.current.presentFullscreenPlayer && ref.current.presentFullscreenPlayer();
      if (p && p.catch) p.catch(() => {});
    } catch (e) {}
  }, [fullscreenNonce]);

  const seekBothToStart = (durMs) => {
    const start = (startRef.current || 0) * 1000;
    if (start > 1000 && durMs > 0) {
      const pos = loop ? start % durMs : Math.min(start, Math.max(0, durMs - 1000));
      if (ref.current) ref.current.setPositionAsync(pos).catch(() => {});
      if (audioRef.current) audioRef.current.setPositionAsync(pos).catch(() => {});
    }
  };

  return (
    <>
      <Video
        key={uri}
        ref={ref}
        source={{ uri }}
        style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }, style]}
        resizeMode={resizeMode === 'contain' ? ResizeMode.CONTAIN : ResizeMode.COVER}
        shouldPlay={playing}
        isMuted={audioUri ? true : muted}
        volume={1}
        isLooping={loop}
        useNativeControls={false}
        progressUpdateIntervalMillis={500}
        onLoad={(status) => {
          if (loadedForRef.current === uri) return;
          loadedForRef.current = uri;
          seekBothToStart((status && status.durationMillis) || 0);
        }}
        onPlaybackStatusUpdate={(status) => {
          if (!status || !status.isLoaded) return;
          const pos = (status.positionMillis || 0) / 1000;
          const dur = (status.durationMillis || 0) / 1000;
          if (status.isPlaying && !readySentRef.current) {
            readySentRef.current = true;
            if (cbRef.current.onReady) cbRef.current.onReady();
          }
          if (cbRef.current.onProgress) cbRef.current.onProgress(pos, dur, !!status.isPlaying);
          // Dual adaptive: audio track ko video ke sath rakho, drift ho
          // to audio ko video ki position par le aao.
          if (audioUri && audioRef.current && status.isPlaying) {
            audioRef.current.getStatusAsync().then((as) => {
              if (!as || !as.isLoaded) return;
              const drift = Math.abs((as.positionMillis || 0) - (status.positionMillis || 0));
              if (drift > 700) audioRef.current.setPositionAsync(status.positionMillis || 0).catch(() => {});
              if (!as.isPlaying && playing) audioRef.current.playAsync().catch(() => {});
            }).catch(() => {});
          }
          if (status.didJustFinish && cbRef.current.onEnded) cbRef.current.onEnded();
        }}
        onError={() => { if (cbRef.current.onError) cbRef.current.onError(); }}
      />
      {!!audioUri && (
        <Video
          key={audioUri}
          ref={audioRef}
          source={{ uri: audioUri }}
          style={{ position: 'absolute', width: 1, height: 1, opacity: 0 }}
          shouldPlay={playing}
          isMuted={muted}
          volume={1}
          isLooping={loop}
          useNativeControls={false}
          progressUpdateIntervalMillis={2000}
          onError={() => { if (cbRef.current.onError) cbRef.current.onError(); }}
        />
      )}
    </>
  );
}

const VQ = { 144: 'tiny', 240: 'small', 360: 'medium', 480: 'large', 720: 'hd720', 1080: 'hd1080' };
function youtubeHtml(videoId, { loop, controls, startAtSec, coverCrop, quality, captionsOn, muted }) {
  const params = new URLSearchParams({
    autoplay: '1',
    // Muted autoplay hamesha chalta hai; playing state aate hi aaCmd
    // unmute kar deta hai. Unmuted autoplay par embed picture par ruk
    // jata tha (CH phone test).
    mute: '1',
    playsinline: '1',
    rel: '0',
    controls: controls ? '1' : '0',
    enablejsapi: '1',
    origin: APP_ORIGIN,
    widget_referrer: APP_ORIGIN,
    cc_load_policy: captionsOn ? '1' : '0',
    start: String(Math.max(0, Math.floor(startAtSec || 0))),
  });
  if (loop) { params.set('loop', '1'); params.set('playlist', videoId); }
  if (quality && quality !== 'auto' && VQ[quality]) params.set('vq', VQ[quality]);
  const src = `https://www.youtube-nocookie.com/embed/${videoId}?${params.toString()}`;
  return `<!DOCTYPE html><html><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
<meta name="referrer" content="strict-origin-when-cross-origin">
<style>html,body{margin:0;padding:0;background:#161126;height:100%;overflow:hidden}
iframe{position:absolute;border:0;${coverCrop
    ? 'top:50%;left:50%;width:min(100vw,56.25vh);height:min(177.78vw,100vh);transform:translate(-50%,-50%)'
    : 'top:0;left:0;width:100%;height:100%'}}</style></head>
<body>
<iframe id="p" src="${src}" title="YouTube video player"
  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
  allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>
<script>
var frame = document.getElementById('p');
var ready = false;
var want = { playing: true, muted: ${muted ? 'true' : 'false'}, seek: null, cc: ${captionsOn ? 'true' : 'false'} };
function unmuteNow(){ if (!want.muted) { send('unMute'); send('setVolume', [100]); } }
function post(o){ if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify(o)); }
function send(func, args){
  try { frame.contentWindow.postMessage(JSON.stringify({event:'command', func:func, args:args||[]}), '*'); } catch(e){}
}
function handshake(){
  try { frame.contentWindow.postMessage(JSON.stringify({event:'listening', id:'apna-adda', channel:'widget'}), '*'); } catch(e){}
}
function applyWant(){
  if (want.seek != null) { send('seekTo', [want.seek, true]); want.seek = null; }
  send(want.playing ? 'playVideo' : 'pauseVideo');
  unmuteNow();
  applyCc();
}
function applyCc(){
  if (want.cc) { send('loadModule', ['captions']); send('setOption', ['captions', 'track', {}]); }
  else { send('setOption', ['captions', 'track', null]); send('unloadModule', ['captions']); }
}
frame.addEventListener('load', function(){
  handshake();
  var n = 0;
  var iv = setInterval(function(){ handshake(); unmuteNow(); if (++n > 16) clearInterval(iv); }, 700);
});
window.addEventListener('message', function(ev){
  var data = ev.data;
  if (typeof data === 'string') { try { data = JSON.parse(data); } catch(e){ return; } }
  if (!data) return;
  if (data.event === 'onReady') { ready = true; applyWant(); post({type:'ready'}); }
  else if (data.event === 'onStateChange') {
    post({type:'state', state:data.info});
    if (data.info === 1 || data.info === 3) {
      // Chalna/buffer shuru: awaz on karo (muted autoplay ke baad).
      unmuteNow();
      setTimeout(unmuteNow, 400); setTimeout(unmuteNow, 1200);
      if (data.info === 1) post({type:'playing'});
    }
    if (data.info === 0) post({type:'ended'});
  } else if (data.event === 'onError') {
    post({type:'error', code:data.info});
  } else if (data.event === 'infoDelivery' && data.info) {
    if (typeof data.info.currentTime === 'number') {
      post({type:'time', t:data.info.currentTime, d:data.info.duration || 0, s:data.info.playerState});
    }
    if (data.info.playerState === 1) { unmuteNow(); post({type:'playing'}); }
    if (data.info.playerState === 0) post({type:'ended'});
  }
});
window.aaCmd = function(cmd, arg){
  if (cmd === 'play') want.playing = true;
  else if (cmd === 'pause') want.playing = false;
  else if (cmd === 'mute') want.muted = true;
  else if (cmd === 'unmute') want.muted = false;
  else if (cmd === 'seek') want.seek = arg || 0;
  else if (cmd === 'cc') { want.cc = !!arg; applyCc(); return; }
  else if (cmd === 'fullscreen') {
    try {
      var el = frame;
      if (el.requestFullscreen) el.requestFullscreen();
      else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
    } catch(e){}
    return;
  }
  if (cmd === 'seek') send('seekTo', [arg || 0, true]);
  else if (cmd === 'play') send('playVideo');
  else if (cmd === 'pause') send('pauseVideo');
  else if (cmd === 'mute') send('mute');
  else if (cmd === 'unmute') { unmuteNow(); setTimeout(unmuteNow, 300); setTimeout(unmuteNow, 900); setTimeout(unmuteNow, 2000); }
};
</script></body></html>`;
}

function EmbedYouTubePlayer({ videoId, playing = true, muted = false, unmuteNonce = 0, loop = false, controls = false, coverCrop = false, quality = 'auto', captionsOn = false, fullscreenNonce = 0, startAtSec = 0, seekToSec, seekNonce = 0, onProgress, onEnded, onError, onReady, style }) {
  const ref = useRef(null);
  const cbRef = useRef({});
  cbRef.current = { onProgress, onEnded, onError, onReady };
  const playingSentRef = useRef(false);

  const html = useMemo(
    () => youtubeHtml(videoId, { loop, controls, startAtSec, coverCrop, quality, captionsOn, muted }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [videoId, quality],
  );

  const cmd = (name, arg) => {
    if (ref.current) ref.current.injectJavaScript(`window.aaCmd && aaCmd(${JSON.stringify(name)}, ${JSON.stringify(arg ?? null)}); true;`);
  };

  const firstRef = useRef(true);
  useEffect(() => {
    if (firstRef.current) { firstRef.current = false; return; }
    cmd(playing ? 'play' : 'pause');
  }, [playing]);
  useEffect(() => { cmd(muted ? 'mute' : 'unmute'); }, [muted]);
  useEffect(() => { if (unmuteNonce && !muted) cmd('unmute'); }, [unmuteNonce]);
  useEffect(() => { cmd('cc', captionsOn); }, [captionsOn]);
  useEffect(() => { if (fullscreenNonce) cmd('fullscreen'); }, [fullscreenNonce]);
  useEffect(() => {
    if (!seekNonce || seekToSec == null) return;
    cmd('seek', Math.max(0, seekToSec));
  }, [seekNonce]);

  return (
    <WebView
      key={`${videoId}-${quality}`}
      ref={ref}
      source={{ html, baseUrl: APP_ORIGIN }}
      style={[StyleSheet.absoluteFill, { width: '100%', height: '100%', backgroundColor: '#000', opacity: 0.99 }, style]}
      originWhitelist={['*']}
      javaScriptEnabled
      domStorageEnabled
      allowsInlineMediaPlayback
      allowsFullscreenVideo
      mediaPlaybackRequiresUserAction={false}
      mixedContentMode="always"
      androidLayerType="none"
      cacheEnabled
      setSupportMultipleWindows={false}
      onShouldStartLoadWithRequest={(req) => /^https?:\/\//i.test(req.url) || req.url.startsWith('about:')}
      onMessage={(event) => {
        let data;
        try { data = JSON.parse(event.nativeEvent.data); } catch (e) { return; }
        if (data.type === 'time' && cbRef.current.onProgress) cbRef.current.onProgress(data.t || 0, data.d || 0, data.s === 1);
        if (data.type === 'playing' && !playingSentRef.current) {
          playingSentRef.current = true;
          if (cbRef.current.onReady) cbRef.current.onReady();
        }
        if (data.type === 'ended' && cbRef.current.onEnded) cbRef.current.onEnded();
        if (data.type === 'error' && cbRef.current.onError) cbRef.current.onError(data.code);
      }}
      onError={() => { if (cbRef.current.onError) cbRef.current.onError(); }}
      onHttpError={(e) => {
        const ne = (e && e.nativeEvent) || {};
        if (ne.statusCode >= 400 && /youtube(-nocookie)?\.com\/embed\//.test(ne.url || '') && cbRef.current.onError) {
          cbRef.current.onError(ne.statusCode);
        }
      }}
    />
  );
}

// YouTube sirf official embed player se: awaz aur video ek hi jagah se.
export function YouTubePlayer(props) {
  const { videoId, playing = true, onReady, onError } = props;
  const readyRef = useRef(false);
  const errRef = useRef(onError); errRef.current = onError;
  useEffect(() => { readyRef.current = false; }, [videoId]);
  useEffect(() => {
    if (!playing || readyRef.current) return undefined;
    const t = setTimeout(() => { if (!readyRef.current && errRef.current) errRef.current(); }, 20000);
    return () => clearTimeout(t);
  }, [videoId, playing]);
  return <EmbedYouTubePlayer key={videoId} {...props} captionsOn={false} onReady={() => { readyRef.current = true; if (onReady) onReady(); }} />;
}

export function EmbedPlayer({ url, onError, style }) {
  return (
    <WebView
      key={url}
      source={{ uri: url }}
      style={[StyleSheet.absoluteFill, { backgroundColor: '#fff' }, style]}
      originWhitelist={['*']}
      javaScriptEnabled
      domStorageEnabled
      allowsInlineMediaPlayback
      allowsFullscreenVideo
      mediaPlaybackRequiresUserAction={false}
      mixedContentMode="always"
      androidLayerType="none"
      cacheEnabled
      setSupportMultipleWindows={false}
      onError={() => { if (onError) onError(); }}
      onHttpError={(e) => {
        const ne = (e && e.nativeEvent) || {};
        if (ne.statusCode >= 400 && (ne.url || '').startsWith(url) && onError) onError(ne.statusCode);
      }}
    />
  );
}

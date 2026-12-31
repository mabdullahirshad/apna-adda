// Web/default stub: react-native-webrtc is native-only, so on web the voice
// hook is a no-op and the rest of the app (chat, reactions, games) still works.
// Metro picks voice.native.js on Android/iOS and this file on web.
export function useVoiceRoom() {
  return { supported: false };
}

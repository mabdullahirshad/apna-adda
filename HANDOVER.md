# Apna Adda - Source Code Handover

React Native + Expo app. Android package: com.apnaadda.app. Current version: 1.0.9 (versionCode 10).

## Locked design (do not change)
- Reels page exactly as approved: categories strip + gear top, reel full width edge to edge (no side borders), right rail heart/Emojis/Link/Chat/Next, caption + outline stars + "Ye reel kaisi lagi?", universal team bar at bottom (height 70, avatar 36, mic/speaker/message buttons 39, host first with gold ring + crown, name below avatar, profiles scroll left, buttons fixed right).
- Theme, Home, Games, Mera Card, mic/speaker/message: do not redesign.

## Open issue to fix
- Reels play slowly, audio arrives before stuttering video. Want smooth synced playback, scroll with next reel ready, room sync so everyone sees the same reel.
- YouTube section: some videos play, some unavailable. Want only playable videos in feed/search/queue.
- YouTube player: remove Skip button, fullscreen button fully visible and working, resume same position after fullscreen.
- Agreed direction: official YouTube Data API v3 feed (embeddable only) + official embed player in both sections, page/design unchanged.

## API key
- Created in the owner's Google Cloud project "Apna Adda" (apna-adda-518621), named "API key 1", restricted to Android app com.apnaadda.app with the app signing SHA-1, and to YouTube Data API v3 only. Billing not enabled.
- The key value is NOT in this zip. Owner will show it from Google Cloud Console > APIs & Services > Credentials. Rotate/delete it after handover work if shared.

## Signing warning
- Updates must use the same signing certificate as v1.0.9 (Expo account abdullahirshad1 holds it), otherwise the new APK will not install over the old app and users lose account/coins. Version must go above 1.0.9 / versionCode 10.
- Build must include all ABIs (armeabi-v7a, arm64-v8a, x86, x86_64) or 32-bit phones lose native libraries.

## Backend
- Supabase project "Apna Adda" (ref wfqevaendldblaacafrz). SQL files in this zip were already run. Publishable key is in src/supabaseConfig.js. Never put the service-role/secret key in the app.

# Apna Adda v1.0.11 Source Note

- App: Apna Adda
- Version: 1.0.11 (Android versionCode 12)
- Android package: com.apnaadda.app
- Framework: React Native + Expo
- Database/backend: Supabase (PostgreSQL, Realtime, RPC functions)
- APK build: Expo EAS production profile (APK)

## Important

- This is the latest v1.0.11 source used for the current APK.
- The YouTube Data API key value is intentionally blank in `src/ytKey.js` in this zip. Put the owner's restricted key there before building if Reels/YouTube API feed is needed. Do not share the key publicly.
- Supabase SQL files are included for reference. They were already run on the live Supabase project; do not rerun them blindly.
- Never put a Supabase secret/service-role key in the app.
- Updates must use the same Expo signing certificate, otherwise the APK will not install over the existing app and account/coins continuity can break.
- Build must include all Android ABIs: armeabi-v7a, arm64-v8a, x86, x86_64.
- `README.md` and `HANDOVER.md` are older notes; this note and `app.json` show the current version.

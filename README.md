# Apna Adda — Mobile App

A social mobile app built with React Native and Expo, using Supabase for the backend. Users create teams, watch reels and videos, play games together, and use live voice chat and messaging.

## Tech
- React Native + Expo
- Supabase (PostgreSQL, Realtime, RPC functions)
- APK built with Expo EAS

## Notes
- The YouTube Data API key is intentionally blank in `src/ytKey.js`; add your own restricted key before building if the Reels/YouTube feed is needed.
- Supabase SQL files are included for reference and were already run on the live project; do not rerun them blindly.
- Never put a Supabase secret/service-role key in the app.

# Apna Adda — Mobile App (React Native + Expo)

Ye asal mobile app hai, HTML nahi. Android APK isi se banegi, iPhone par bhi
yehi code chalega.

## Mobile par test karna (local)

1. Mobile par **Expo Go** app install karo (Play Store / App Store, free).
2. Computer par:
   ```bash
   cd ~/workspace/apna-adda-mobile
   npm install
   npx expo start
   ```
3. Terminal mein QR code aayega. Android par Expo Go se scan karo,
   iPhone par Camera se scan karo. Computer aur mobile aik hi Wi-Fi par hon.

## Android APK banana (sab ko bhejne ke liye)

EAS Build free tier se APK banti hai:

```bash
npm install -g eas-cli
eas login            # free Expo account chahiye, password chat mein mat bhejna
eas build:configure
eas build -p android --profile preview
```

`preview` profile `eas.json` mein APK par set hai. Build khatam honay par
download link milega — wahi APK sab doston ko bhej do, wo install kar leinge.
Play Store par dalna ho to `production` profile (AAB) use hota hai aur Google
Play developer account ka one-time kharcha lagta hai.

## iPhone par chalana

- APK iPhone par nahi chalti, Apple allow nahi karta.
- Test ke liye Expo Go se QR scan kar ke chal jayegi.
- Proper iPhone app ke liye Apple Developer Program chahiye (saal ka kharcha)
  phir `eas build -p ios` aur TestFlight/App Store se bhejte hain.
- Free tareeqa: web version ka link "Add to Home Screen" kar ke icon bana lo.

## Abhi local mode hai

Account, points aur coins isi mobile mein save hote hain (AsyncStorage).
Ahmed/Bilal/Usman demo dost hain, asal online join backend judne par hoga.

Online karne ke liye:

1. Supabase par free project banao, `supabase-schema.sql` SQL editor mein chalao.
2. `src/supabaseConfig.js` mein project URL aur **anon key** dalo.
   Service-role key ya password kabhi app mein mat dalna.
3. Phir rooms, game state, Reels/YouTube sync aur voice (WebRTC) backend se
   jodein ge — game ki asal halat server par hogi, sab ko same dikhega.

## Is version mein kya hai

- Welcome, account (naam, unique username check, 4 hindsay ka PIN, 6 avatar/6 rang),
  login, guest
- Locked Home, dost, room banana/code join, profile, dukaan, settings
  (Roman Urdu/English, theme) — page par Dark/Light likha nahi aata
- Reels: Mix pehle, saari categories aik scroll line mein, options video ke upar,
  settings/chat/emoji/link popups, stars, Next
- YouTube: Videos/Player, search, categories, cards, queue/vote/skip vote
- Games: 27 cards thumbnails ke sath; khelnay walay **Ludo** (2–4/2–6/2–8,
  random rang, 2 par diagonal, board hamesha full), **Quiz Battle**
  (pehle Roman Urdu/English option), **Draw & Guess** (ungli se drawing)
- Har room screen par wohi final team bar, chota profile popup (HOST ke sath),
  Style 3 reaction, game chorne par confirmation popup

## Files

- `App.js` — poori app
- `app.json` — naam, slug, Android package `com.apnaadda.app`, icon/splash
- `eas.json` — APK build profiles
- `assets/` — AA Dost icon, splash, logo.svg
- `src/supabaseConfig.js` — backend config placeholder
- `supabase-schema.sql` — database tables

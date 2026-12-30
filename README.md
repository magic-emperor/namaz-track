# Journey — My Journey to Allah 🌙

A calm, private, offline-ready Islamic daily **Salah, Sunnah/Nafl prayers, Sadqah, 604-page Quran, Shared Daily Notes, Dua's & Private Chat** app — built with **React 19, TypeScript, Vite, Tailwind CSS, Supabase, and Capacitor Native Android (`v1.4.3.0`)**.

> Consistency over perfection. Every Salah is a step closer to Allah.

- **Web / PWA:** [namaz-quran-sadqa.vercel.app](https://namaz-quran-sadqa.vercel.app)
- **Android APK (`Journey v1.4.3.0`):** [Download `Journey-v1.4.3.0.apk`](https://github.com/magic-emperor/namaz-track/raw/main/releases/Journey-v1.4.3.0.apk) · [Release Tag `v1.4.3.0`](https://github.com/magic-emperor/namaz-track/releases/tag/v1.4.3.0)
- **Versioning:** 4-part format (`1.4.3.0` → `1.4.3.1` → `1.4.3.2`…); future UI/Chat/bug fixes ship over-the-air inside the app with zero APK reinstall!

---

## Key Features

### 1. Native Android APK (`Journey v1.4.3.0`) + Live In-App OTA Updates
- **True Native Shell (Capacitor 9):** App bundled locally inside the APK — instant launch, **zero browser bar or loading line**, sticky safe-area header, native Android Back-button stepping (`More → Notifications → More → Today`), original gold crescent splash logo, and `adjustResize` keyboard support.
- **Custom Forest-Green & Gold Notification Banner:** Native Android `RemoteViews` notification cards matching the in-app toast aesthetic (gold accent bar, matching gold crescent icon, deep forest gradient, and tap-to-open tab routing).
- **Offline `AlarmManager` 5-Prayer Alarms:** Rings **Fajr, Dhuhr, Asr, Maghrib & Isha** accurately even in airplane mode or after a phone reboot (`BootReceiver`).
- **Self-Hosted Live OTA Updates (`@capgo/capacitor-updater`):** Checks `https://namaz-quran-sadqa.vercel.app/ota/version.json` on launch & foreground wake. Shows a Forest-Green & Gold **`Update available`** banner and updates in-place keeping all logins, cache, drafts, wallpapers & offline videos intact! Manual **`Check for updates`** button inside `Settings`.
- **Server-Side Push (`pg_cron` + `pg_net` + Supabase Vault + Web Push):** Real closed-app alerts for Chat, Duas, Quotes, Shared Daily Notes, partner prayer completions, exact prayer starts, gentle `30–90 min` overdue check-ins, and custom daily plan alarms.

### 2. Today Dashboard (`Today`)
- **Daily Reminder** card at the top (random Quranic verse / reminder with shuffle & bookmark).
- **Shared Daily Note** card — leave 1 editable daily note each, visible live to both partners on Home (with Realtime sync + push alert).
- **Signature Day Arc & 5-Prayer Checklist** — records exact 12-hour prayed time (`Done · 5:24 PM`). Automatically celebrates and hides behind the **Alhamdulillah · 5 of 5 Done** card until `4:00 AM` tomorrow once all 5 are done.
- **Periods / Excused Days Pointer** — hides the 5 mandatory prayers & `DayArc` completely behind a calm **Rest with ease today** card, keeps streaks safe, and sets Sadqah to ₹0.
- **Tahajjud + Authentic Sunnah & Nafl Prayers** — expandable card with verified names and 1-line heart-easing explanations (*Tahajjud*, *Salat al-Istikharah*, *Salat al-Ishraq*, *Salat ad-Duha / Chasht*, *Voluntary Prayer / Awwabin*, *Prayer of Need / Hajah*, *Salat at-Tawbah*).
- **Our Favorite Duas** card (*Hasbunallahu wa ni'mal wakeel* & *Rabbi inni maghlubun fantasir*).
- **12-Hour Next-Salah Countdown Timer** with GPS-first **Auto-fill times** (OpenStreetMap Nominatim + Aladhan Karachi method fallback).
- **Scalable Daily Plan & Alarms** — Nafl, Quran, work, or personal notes with custom 12-hour AM/PM alarm.

### 3. Private WhatsApp-Style Chat (`Chat`)
- **Full-Screen Single-Scroll Layout** — auto-growing 3–4 line `<textarea>`, true circular Mic/Send button, emoji picker positioned **below** the input pill (exact WhatsApp order), instant jump-to-bottom on open, and **mobile draft persistence** across tab switches / swipe-close.
- **WhatsApp Selection Mode & Contextual Top Bar** — long-press any message to highlight it, slide the contextual action bar into the header (**`← 1 [Reply] [Edit] [Delete] [⋮ Copy / Pin / Save]`**), and float the quick reaction pill (**`👍 ❤️ 😂 😮 😢 🙏 🎉 +`**) right beside the message. Tap anywhere outside to dismiss.
- **Opposite Swipe-to-Reply Directions** — swipe **left** on your own messages, swipe **right** on partner's messages!
- **Pin, Save (Star), Edit & Delete** — shared pinned bar under header, **`Saved`** filter chip (`All · Qs · Media · Saved`), inline editing (`edited` tag), and custom delete confirmation popup.
- **Continuous Scrollable Emoji Picker + 42 Stickers** — scroll naturally across all categories (`Smileys`, `Hearts`, `Hands`, `Islamic`, `Food`, `Fun`) with multi-emoji tap without closing the picker, Unicode-safe Backspace, and custom text stickers.
- **Live Presence, DP & Typing Dots Bubble** — WhatsApp-style Partner **DP avatar** + **3 bouncing typing dots** (or *"recording voice note…"*), `✓` / `✓✓ Seen` atomic read receipts, and throttled typing signals for 60fps smoothness.
- **WhatsApp-Style Voice Note Player** — sender/receiver circular DP avatar with mic badge, uneven scrubbable waveform + sliding scrubber dot, `1× / 1.5× / 2×` speed pill, and direct device download.
- **Multi-Photo Queue & Swipeable Gallery Lightbox** — pick 1–6+ photos at once, view fullscreen with swipe left/right navigation, and cross-origin **Save** downloads straight to device.
- **Clickable Hyperlinks & Rich Instagram Cards** — shared Instagram Reels/Posts/Profiles render as crisp gradient cards opening directly in the Instagram app.
- **Chat Wallpapers** — 7 built-in serene themes + custom local IndexedDB photo upload + dimmer slider (0 MB server storage).
- **Video-Only Chunked Temporary Relay (up to 250 MB)** — slices large 4K clips into `18 MB` chunks (`relay-video/` only), keeps a permanent tiny `~15 KB` thumbnail in chat, saves locally in IndexedDB, and **auto-clears ONLY temporary video chunks after receiver download**. *(Chat text, photos, voice notes, Duas, DPs & thumbnails are NEVER auto-deleted.)*

### 4. Progress, 604-Page Quran, Dua's & More
- **Progress** — monthly consistency %, streaks, interactive calendar, per-Salah bars, and 7-day chart.
- **Quran** — complete 604-page **Madinah Mushaf** (`quran-uthmani`, `en.hilali`, `AR+EN`, `ur.jalandhry`, `hi.hindi`), natural book-direction swiping, fullscreen reading, separate Read vs Listen progress sync, and **background audio player** with lock-screen controls.
- **Dua's Hub** — text, photo, and video Duas (`All · Text · Images · Videos`), pin, Ameen counter, and swipeable fullscreen lightbox.
- **Reflect, Sadqah (`₹ INR`), Quran Quotes, Tasbih (`+ Add Tasbih`), Notifications Customizer & Settings** (Profile photo DP + **12 selectable preset avatars**, editable-once display name, custom partner nickname, Instagram-style 1-tap account switcher, JSON backup export).

---

## Publishing a Live OTA Update (Zero APK Reinstall)

```bash
node scripts/build-ota.mjs "Short note describing the update"
```
This builds `dist/`, packs `public/ota/bundle.zip`, and increments `public/ota/version.json` to the next 4th-digit version (`1.4.3.1`, `1.4.3.2`, …). Commit, push, and merge to `main` — Vercel deploys in ~30s and both phones show **`Update available`** automatically!

## Local Development

```bash
pnpm install
pnpm dev          # Start local dev server
pnpm typecheck    # Strict TypeScript check
pnpm test         # Vitest unit tests
pnpm build        # Production build + PWA SW
```

Copy `.env.example` to `.env`:
```env
VITE_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR-PUBLISHABLE-KEY
```

### Rebuilding the Native Android APK

```bash
pnpm build
npx cap copy android
cd android && ./gradlew assembleDebug
```

---

## Supabase Migrations (`0001`–`0015`)
1. `0001_initial_schema.sql` — core `entries`, `payments`, `user_settings`, RLS.
2. `0002_upgrade_from_prototype.sql` — upgrade path from prototype.
3. `0003_deen_quran_quotes_discussions.sql` — Quran logs, quotes, discussions.
4. `0004_v2_timers_quran_chat_media.sql` — schedules, plans, progress, chat, private `chat-media` bucket.
5. `0005_duas_and_activity_alerts.sql` — `duas`, `activity_notifications`.
6. `0006_quran_separate_read_listen.sql` — separate read & listen progress.
7. `0007_chat_reactions_stickers_seen.sql` — reactions, seen receipts, stickers.
8. `0008_activity_kinds_complete.sql` — expanded live activity alert kinds.
9. `0009_partner_name_and_atomic_seen.sql` — partner nickname + atomic `mark_all_chat_seen()`.
10. `0010_video_limit_50mb.sql` — raised `chat-media` bucket cap to `50 MB`.
11. `0011_profiles_dp_and_web_push.sql` — `user_profiles` (DP & preset avatars) + `push_subscriptions`.
12. `0012_server_prayer_push_cron.sql` — `pg_cron` + `pg_net` + Vault scheduled prayer/plan push alerts.
13. `0013_video_relay_only.sql` — video-only `relay-video/` chunked relay RLS lock + `claim_video_relay_purge()`.
14. `0014_shared_daily_notes.sql` — `shared_daily_notes` (1 editable note per person/day on Home).
15. `0015_chat_pin_star_edit.sql` — `is_pinned`, `pinned_at`, `starred_by`, `edited_at` on `chat_messages`.

# My Journey to Allah 🌙

A calm, offline-ready Islamic daily Salah, Tahajjud, Sadqah, Quran & community PWA built with **React**, **TypeScript**, **Vite**, **Tailwind CSS**, and **Supabase**.

> Consistency over perfection. Every Salah is a step closer to Allah.

- **Live App:** [namaz-track-ruddy.vercel.app](https://namaz-track-ruddy.vercel.app)
- **Original Prototype:** Preserved untouched in [`journey-to-allah/`](./journey-to-allah) for reference.

---

## Key Features

### 1. Today Dashboard (`Today`)
- **Daily Reminder** card at the very top (random Quranic verse or Islamic reminder with shuffle & bookmark).
- **Signature Day Arc** showing all 5 daily prayers (`Fajr`, `Dhuhr`, `Asr`, `Maghrib`, `Isha`) turning gold as completed, with big centered percentage & count.
- **12-Hour Next-Salah Countdown Timer** ticking every second in **AM/PM** format.
  - Set times manually with our custom **12-hour AM/PM picker**, or tap **Auto-fill times** to fetch via GPS (with automatic fallback to your typed city/town name using OpenStreetMap Nominatim + Aladhan Karachi method).
- **Salah Checklist with Prayed Timestamp** — tapping **Done** records the exact current 12-hour time (`Done · 5:24 PM`).
- **Tahajjud Night Card** — deep forest card (`I prayed it` / `Not last night`), tracked separately from your 5 fard prayers.
- **Periods & Excused Days Pointer** — single-tap `Mark today as excused` plus a multi-day **period date range picker**. Excused days keep streaks safe and carry no Sadqah charge.
- **Scalable Daily Plan & Alarms** — add Nafl prayers, Quran reading, work, or personal tasks with a custom 12-hour alarm, progress bar, category filter pills, and collapsible **Completed** section.

### 2. Progress & Analytics (`Progress`)
- **Monthly Consistency %** night-card hero with progress bar and active streak.
- 2×2 stat tiles with clear explanations (**Full days**, **Longest streak**, **Tahajjud**, **Prayers done**).
- Interactive monthly **Calendar** with selected-day preview card & quick **Edit** button.
- **Each Salah** consistency breakdown bars (`Fajr`–`Isha`).
- **This week** dot matrix (filled gold: prayed · ring: missed · dashed: upcoming/excused).
- Labeled **Last 7 days** bar chart.

### 3. Complete 604-Page Quran Reader & Background Audio (`Quran`)
- **Read Page Mode** — authentic ornamental **Madinah Mushaf** double-bordered frame (`Amiri` Arabic font + ornate `﴿١﴾` ayah markers) across **all 604 pages**.
  - **Verified Official Editions Only:** Arabic (`quran-uthmani`), English (**The Noble Qur'an** by Dr. Al-Hilali & Dr. Muhsin Khan — `en.hilali`), `AR + EN`, Urdu (`ur.jalandhry`), and Hindi (`hi.hindi`). *(Unverified auto-transliterated Roman Urdu was intentionally omitted to prevent errors in the Quran.)*
  - **Natural Book-Direction Swiping:** Arabic/Urdu swipes right → next page, left → previous page. English/AR+EN/Hindi swipes left → next page, right → previous page.
  - **Fullscreen Reading Mode**, Jump to Surah (1–114), Jump to Page (1–604), and `A-`/`A+` font scaling.
- **Background Listen Mode** — global audio player with floating mini bar across all tabs and lock-screen **`MediaSession`** controls.
  - Modes: `Arabic` (Alafasy / Husary / Sudais), `English` (`en.walk`), `Arabic + EN`, `Urdu` (`ur.khan`), and `Arabic + UR` sequential ayah playback.
- **My Notes** — custom searchable Surah dropdown, personal reading log, pages/minutes stats, and **Best Verses (30)**.

### 4. Private Realtime Chat (`Chat`)
- Powered by **Supabase Realtime** (instant delivery, no refresh needed).
- Filter pills: **`All` · `Questions` · `Media`**.
- **Ask a Question** mode highlights Deen questions in gold and sends an alert.
- **Swipe left** on any message (or tap Reply) to quote/reply directly to older messages, questions, or media.
- **Private Media Sharing** via private Supabase Storage bucket (`chat-media` + 1-hour signed URLs):
  - **Photos:** max **5 MB** *(auto-compressed client-side to ~400 KB)* + fullscreen lightbox & Save button.
  - **Videos:** max **15 MB** *(inline player + Save button)*.
  - **Voice Notes:** built-in mic recorder (max **5 MB**) with **custom waveform player**, seekable bars, playback speed (`1×` / `1.5×` / `2×`), and Download button.
- Custom themed **Delete confirmation modal** (no ugly browser popups).

### 5. More Hub (`More`)
- **Reflect** — daily gratitude, *What I learned today*, dua, 1–5 connection rating, and tomorrow's intention (saves as you type).
- **Sadqah** — calculated dynamically in **Indian Rupees (`₹ INR`)** so edits never double-charge; toggleable On/Off, custom payment history, and `Your choices`.
- **Quran Quotes & Reminders** — 54+ curated ayahs & reminders (`Library · Shared · Bookmarks`). Sharing a quote notifies the other person live.
- **Tasbih** — digital dhikr counter with vibration + **`+ Add Tasbih`** creator for custom dhikr names and repeat counts.
- **Notifications Customizer** — toggle each alert type individually (**Prayer times**, **Daily alarms**, **New Quran quotes**, **Deen questions**, **Regular chat messages**), message preview toggle, sound chime toggle, **5 accent colors**, compact/detailed style, duration (`3s`/`5s`/`8s`), live preview, and test button.
- **Settings** — Light / Dark / Auto theme, Hijri date toggle, INR Sadqah rules, custom calendar date picker, **Export backup (JSON)**, and **Switch profile / Sign out**.
- **Chat Media Storage Meter** (`X used / 1 GB free tier`).

---

## Auth & Privacy Model

- **Persistent Sessions:** Stay signed in until you explicitly tap **Switch profile / Sign out**.
- **Device-Saved Account Picker:** Fresh devices show a clean Email + Password form (zero hardcoded names). Once signed in on a device, only previously signed-in account name(s) appear there for quick access.
- **Strict Row Level Security (RLS):**
  - **Private per user:** `entries`, `payments`, `user_settings`, `quran_logs`, `quran_progress`, `saved_quotes`, `prayer_schedules`, `daily_plans`.
  - **Shared between authenticated members:** `chat_messages`, `shared_quotes`, `discussions`, `discussion_messages`, and private `chat-media` Storage bucket.

---

## Supabase Migrations

Applied in order to project `my-journey-to-allah` (`ap-south-1`, Mumbai):
1. [`0001_initial_schema.sql`](./supabase/migrations/0001_initial_schema.sql) — `entries`, `payments`, `user_settings`, triggers, RLS.
2. [`0002_upgrade_from_prototype.sql`](./supabase/migrations/0002_upgrade_from_prototype.sql) — non-destructive upgrade path from the original prototype.
3. [`0003_deen_quran_quotes_discussions.sql`](./supabase/migrations/0003_deen_quran_quotes_discussions.sql) — `sadqah_enabled`, `quran_logs`, `saved_quotes`, `discussions`, `discussion_messages`.
4. [`0004_v2_timers_quran_chat_media.sql`](./supabase/migrations/0004_v2_timers_quran_chat_media.sql) — `prayer_schedules`, `daily_plans`, `quran_progress`, `shared_quotes`, `chat_messages`, private `chat-media` bucket, Realtime publication.

---

## Local Development & Verification

```bash
pnpm install
pnpm dev          # Start local dev server
pnpm typecheck    # Strict TypeScript check
pnpm test         # Vitest unit tests (dates, streaks, Sadqah, 12-hr timers)
pnpm build        # Production build + PWA service worker in dist/
```

Copy `.env.example` to `.env` with:
```env
VITE_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR-PUBLISHABLE-KEY
```

---

## Branch Workflow & Deployment

- Hosted on **Vercel** (`pnpm build` → `dist/`) with **Supabase** backend.
- Every new change is developed on a feature branch (`feat/...` or `fix/...`), verified (`typecheck` + `test` + `build`), pushed for a **Vercel Preview URL**, and merged to `main` via Pull Request so rollback is always one click away.

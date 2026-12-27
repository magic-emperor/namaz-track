# My Journey to Allah 🌙

A serene, offline-ready daily Salah, Tahajjud, Sadqah & reflection tracker built with **React**, **TypeScript**, **Vite**, **Tailwind CSS**, and **Supabase**.

> Consistency over perfection. Every Salah is a step closer to Allah.

The original single-file prototype is preserved untouched in [`journey-to-allah/`](./journey-to-allah) for reference.

---

## Features

- **Five Daily Prayers (Salah)** — Fajr, Dhuhr, Asr, Maghrib, and Isha with Arabic script labels and an interactive 7-day strip.
- **Excused Days** — Neither breaks nor adds to your streak, and is exempt from Tahajjud Sadqah.
- **Streaks** — Tracks your current and longest full-day streaks while keeping today forgiving until the day ends.
- **Tahajjud & Dynamic Sadqah Ledger** — Tahajjud counts for the date you wake up on (before Fajr). Pending Sadqah is always calculated dynamically from your counting start date so edits can never double-charge. Overpayments automatically count as credit toward future nights.
- **Reflection Journal** — Daily gratitude, dua, spiritual connection rating (1–5), and tomorrow's intention.
- **History & Insights** — Monthly prayer heatmap calendar (tap any date to edit), per-prayer consistency breakdown, last 7 days bar chart, and monthly trend chart.
- **Settings & Personalization** — Custom Sadqah rate per missed night, currency selector (INR, USD, GBP, EUR, SAR, AED, PKR, BDT), adjustable counting start date, Hijri date toggle (Umm al-Qura), Light / Night / Auto themes, and one-tap JSON backup export.
- **Offline-First & Installable PWA** — Local pending queue saves immediately and syncs to Supabase when back online. Includes web manifest, icons, and service worker caching.
- **Interactive Preview Mode** — If Supabase environment variables are not configured yet, the app opens with a sample preview mode stored only in your browser.

---

## Rules the App Follows

- A Tahajjud night counts for the date you **wake up on** (before that day's Fajr).
- An unticked Tahajjud costs your configured Sadqah rate (default `₹10`) once that date has passed, or immediately when you tap **I missed it**.
- Counting begins on your `start_date` (set to your first sign-in date; editable in Settings).
- The Sadqah balance is **calculated dynamically, never stored**, so editing past days never double-charges.
- An **Excused day** neither breaks nor adds to the streak and carries no Sadqah charge.

---

## Quick Start

### 1. Install & run locally
```bash
pnpm install
pnpm dev
```

Without a `.env` file, you can click **Open Interactive Preview** to test the full UI immediately with local sample data.

### 2. Set up Supabase (free)
1. Create a project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** and run [`supabase/migrations/0001_initial_schema.sql`](./supabase/migrations/0001_initial_schema.sql).
   *(Upgrading from the original `journey-to-allah/schema.sql`? Run [`0002_upgrade_from_prototype.sql`](./supabase/migrations/0002_upgrade_from_prototype.sql) instead.)*
3. Go to **Authentication → Users → Add user** and create one account per person (tick **Auto Confirm User**).
4. Go to **Authentication → Sign In / Providers** and turn **OFF** *"Allow new users to sign up"*.
5. Copy `.env.example` to `.env` and fill in your **Project URL** and **publishable (anon) key** (never the `service_role` secret key):
   ```env
   VITE_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
   VITE_SUPABASE_ANON_KEY=YOUR-PUBLISHABLE-ANON-KEY
   ```

> **Free-tier note:** Supabase pauses free projects after 7 days without activity; restore them anytime from the Supabase dashboard.

### 3. Build, test & typecheck
```bash
pnpm test        # Run Vitest unit tests (streaks, Sadqah, dates)
pnpm typecheck   # Strict TypeScript check
pnpm build       # Production build + PWA service worker in dist/
pnpm preview     # Preview production build locally
```

---

## Deploying

This is a static SPA + PWA with zero server runtime required. Deploy free to **Vercel**, **Cloudflare Pages**, or **Netlify**:

1. Push this repo to GitHub.
2. Connect the repo in your host of choice.
3. Build command: `pnpm build` · Output directory: `dist`.
4. Add environment variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.

On your phone, open the deployed URL and choose **Share → Add to Home Screen** (iOS) or **Menu → Install App** (Android).

---

## Project Structure

```text
├── journey-to-allah/          # Original single-file prototype (kept for reference)
├── supabase/
│   ├── migrations/            # Fresh schema + prototype upgrade migration
│   └── README.md              # Step-by-step Supabase setup
├── public/                    # SVG/PNG PWA icons
└── src/
    ├── types/                 # Domain & DB TypeScript types
    ├── lib/                   # Date/Hijri helpers, streak & Sadqah math, Supabase client, tests
    ├── hooks/                 # useAuth, useTheme, useTracker (optimistic offline queue)
    └── components/            # Header, BottomNav, Auth, Today, WeekStrip, History, Sadqah, Settings
```

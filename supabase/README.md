# Supabase Database Setup

## Fresh project
1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor**, paste [`migrations/0001_initial_schema.sql`](./migrations/0001_initial_schema.sql), and run it once.
3. Open **Authentication → Users → Add user** and create one private account per person (tick **Auto Confirm User**).
4. Open **Authentication → Sign In / Providers** and turn **OFF** "Allow new users to sign up" so the app stays private.
5. Copy the **Project URL** and **anon / publishable key** from **Project Settings → API** into `.env` (see `.env.example` in the repo root).

## Upgrading from the original `journey-to-allah/schema.sql`
Run [`migrations/0002_upgrade_from_prototype.sql`](./migrations/0002_upgrade_from_prototype.sql) once in SQL Editor. Existing `entries` and `payments` data is preserved.

## Note on free tier
Free Supabase projects pause after 7 days of inactivity. You can restore them anytime from the Supabase dashboard.

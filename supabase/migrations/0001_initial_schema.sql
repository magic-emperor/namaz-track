-- My Journey to Allah — Initial Schema (0001)
-- Compatible with the original prototype's `entries` and `payments` tables,
-- plus `user_settings`, audit timestamps, and strict Row Level Security.

-- 1. Daily prayer, tahajjud, and reflection entries
create table if not exists public.entries (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  day date not null,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, day)
);

-- 2. Sadqah payment ledger
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  amount int not null check (amount > 0),
  paid_on date not null,
  note text,
  created_at timestamptz not null default now()
);

-- 3. Per-user preferences (Sadqah rate, currency, start date, Hijri toggle, theme)
create table if not exists public.user_settings (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  sadqah_rate int not null default 10 check (sadqah_rate >= 0),
  currency_symbol text not null default '₹',
  currency_code text not null default 'INR',
  start_date date not null default current_date,
  show_hijri boolean not null default true,
  theme text not null default 'dark' check (theme in ('light', 'dark', 'system')),
  updated_at timestamptz not null default now()
);

-- Helpful indexes for ordered history lookups
create index if not exists idx_entries_user_day on public.entries (user_id, day desc);
create index if not exists idx_payments_user_paid_on on public.payments (user_id, paid_on desc);

-- Auto-update `updated_at` timestamps
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists entries_set_updated_at on public.entries;
create trigger entries_set_updated_at
  before update on public.entries
  for each row execute function public.set_updated_at();

drop trigger if exists user_settings_set_updated_at on public.user_settings;
create trigger user_settings_set_updated_at
  before update on public.user_settings
  for each row execute function public.set_updated_at();

-- Row Level Security (each authenticated user sees only their own rows)
alter table public.entries enable row level security;
alter table public.payments enable row level security;
alter table public.user_settings enable row level security;

drop policy if exists own_entries on public.entries;
create policy own_entries on public.entries
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists own_payments on public.payments;
create policy own_payments on public.payments
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists own_user_settings on public.user_settings;
create policy own_user_settings on public.user_settings
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Grants
grant select, insert, update, delete on public.entries, public.payments, public.user_settings to authenticated;

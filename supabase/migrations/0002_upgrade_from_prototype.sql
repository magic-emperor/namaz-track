-- My Journey to Allah — Upgrade from Original Prototype
-- Run this ONLY if you already created the tables from `journey-to-allah/schema.sql`.
-- For a fresh Supabase project, run `0001_initial_schema.sql` instead.

alter table public.entries
  add column if not exists updated_at timestamptz not null default now();

alter table public.payments
  add column if not exists note text,
  add column if not exists created_at timestamptz not null default now();

create table if not exists public.user_settings (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  sadqah_rate int not null default 10 check (sadqah_rate >= 0),
  currency_symbol text not null default '₹',
  currency_code text not null default 'INR',
  start_date date not null default current_date,
  show_hijri boolean not null default true,
  theme text not null default 'system' check (theme in ('light', 'dark', 'system')),
  updated_at timestamptz not null default now()
);

create index if not exists idx_entries_user_day on public.entries (user_id, day desc);
create index if not exists idx_payments_user_paid_on on public.payments (user_id, paid_on desc);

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

alter table public.user_settings enable row level security;

drop policy if exists own_user_settings on public.user_settings;
create policy own_user_settings on public.user_settings
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.user_settings to authenticated;

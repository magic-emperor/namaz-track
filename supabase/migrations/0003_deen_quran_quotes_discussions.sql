-- Migration 0003: Sadqah toggle + Quran logs + Saved quotes + Deen Discussions/Chat
-- Personal tables (quran_logs, saved_quotes) are strictly isolated per user via RLS.
-- Shared tables (discussions, discussion_messages) allow authenticated users to ask, reply & discuss.

alter table public.user_settings
  add column if not exists sadqah_enabled boolean not null default true;

-- 1. Daily Quran Reading Logs (private per user)
create table if not exists public.quran_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  day date not null default current_date,
  surah text not null,
  ayah_range text,
  pages int check (pages is null or pages >= 0),
  minutes int check (minutes is null or minutes >= 0),
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_quran_logs_user_day on public.quran_logs (user_id, day desc);

drop trigger if exists quran_logs_set_updated_at on public.quran_logs;
create trigger quran_logs_set_updated_at
  before update on public.quran_logs
  for each row execute function public.set_updated_at();

alter table public.quran_logs enable row level security;

drop policy if exists own_quran_logs on public.quran_logs;
create policy own_quran_logs on public.quran_logs
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- 2. Saved Quotes & Bookmarked Verses (private per user)
create table if not exists public.saved_quotes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  ref_key text,
  kind text not null default 'quote' check (kind in ('quote', 'verse')),
  arabic text,
  text text not null,
  source text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_saved_quotes_user_created on public.saved_quotes (user_id, created_at desc);

alter table public.saved_quotes enable row level security;

drop policy if exists own_saved_quotes on public.saved_quotes;
create policy own_saved_quotes on public.saved_quotes
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- 3. Deen Questions & Discussions (shared between authenticated members)
create table if not exists public.discussions (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid() references auth.users on delete cascade,
  author_name text not null,
  category text not null default 'question' check (category in ('question', 'discussion', 'reminder')),
  title text not null,
  body text not null default '',
  is_resolved boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_discussions_created on public.discussions (created_at desc);

drop trigger if exists discussions_set_updated_at on public.discussions;
create trigger discussions_set_updated_at
  before update on public.discussions
  for each row execute function public.set_updated_at();

alter table public.discussions enable row level security;

drop policy if exists read_discussions on public.discussions;
create policy read_discussions on public.discussions
  for select to authenticated
  using (true);

drop policy if exists create_discussions on public.discussions;
create policy create_discussions on public.discussions
  for insert to authenticated
  with check ((select auth.uid()) = author_id);

drop policy if exists update_own_discussions on public.discussions;
create policy update_own_discussions on public.discussions
  for update to authenticated
  using ((select auth.uid()) = author_id)
  with check ((select auth.uid()) = author_id);

drop policy if exists delete_own_discussions on public.discussions;
create policy delete_own_discussions on public.discussions
  for delete to authenticated
  using ((select auth.uid()) = author_id);

-- 4. Discussion Messages / Replies & Live Chat Channel
create table if not exists public.discussion_messages (
  id uuid primary key default gen_random_uuid(),
  discussion_id uuid not null references public.discussions on delete cascade,
  author_id uuid not null default auth.uid() references auth.users on delete cascade,
  author_name text not null,
  body text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_discussion_messages_thread on public.discussion_messages (discussion_id, created_at asc);

alter table public.discussion_messages enable row level security;

drop policy if exists read_discussion_messages on public.discussion_messages;
create policy read_discussion_messages on public.discussion_messages
  for select to authenticated
  using (true);

drop policy if exists create_discussion_messages on public.discussion_messages;
create policy create_discussion_messages on public.discussion_messages
  for insert to authenticated
  with check ((select auth.uid()) = author_id);

drop policy if exists delete_own_discussion_messages on public.discussion_messages;
create policy delete_own_discussion_messages on public.discussion_messages
  for delete to authenticated
  using ((select auth.uid()) = author_id);

grant select, insert, update, delete on
  public.quran_logs,
  public.saved_quotes,
  public.discussions,
  public.discussion_messages
to authenticated;

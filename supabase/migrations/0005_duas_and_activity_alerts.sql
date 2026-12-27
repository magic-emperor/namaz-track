-- Migration 0005: Shared Duas (Text, Photos, Videos) & Partner Activity Notifications

-- 1. Shared Duas (text, photo, video) between authenticated members
create table if not exists public.duas (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid() references auth.users on delete cascade,
  author_name text not null,
  kind text not null default 'text' check (kind in ('text', 'photo', 'video')),
  title text,
  arabic text,
  body text not null default '',
  category text not null default 'General',
  media_path text,
  media_mime text,
  media_size int,
  is_pinned boolean not null default false,
  ameen_count int not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_duas_created on public.duas (is_pinned desc, created_at desc);

alter table public.duas enable row level security;

drop policy if exists read_duas on public.duas;
create policy read_duas on public.duas
  for select to authenticated
  using (true);

drop policy if exists insert_duas on public.duas;
create policy insert_duas on public.duas
  for insert to authenticated
  with check ((select auth.uid()) = author_id);

drop policy if exists update_duas on public.duas;
create policy update_duas on public.duas
  for update to authenticated
  using ((select auth.uid()) is not null)
  with check ((select auth.uid()) is not null);

drop policy if exists delete_own_duas on public.duas;
create policy delete_own_duas on public.duas
  for delete to authenticated
  using ((select auth.uid()) = author_id);

-- 2. Lightweight partner activity notifications (keeps entries & daily_plans strictly private)
create table if not exists public.activity_notifications (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid not null default auth.uid() references auth.users on delete cascade,
  actor_name text not null,
  kind text not null check (kind in ('prayer', 'all_prayers', 'tahajjud', 'plan', 'dua')),
  title text not null,
  body text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_activity_notifications_created on public.activity_notifications (created_at desc);

alter table public.activity_notifications enable row level security;

drop policy if exists read_activity_notifications on public.activity_notifications;
create policy read_activity_notifications on public.activity_notifications
  for select to authenticated
  using (true);

drop policy if exists insert_activity_notifications on public.activity_notifications;
create policy insert_activity_notifications on public.activity_notifications
  for insert to authenticated
  with check ((select auth.uid()) = actor_id);

drop policy if exists delete_own_activity_notifications on public.activity_notifications;
create policy delete_own_activity_notifications on public.activity_notifications
  for delete to authenticated
  using ((select auth.uid()) = actor_id);

grant select, insert, update, delete on
  public.duas,
  public.activity_notifications
to authenticated;

-- 3. Enable Realtime publication on duas & activity_notifications
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'duas'
  ) then
    alter publication supabase_realtime add table public.duas;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'activity_notifications'
  ) then
    alter publication supabase_realtime add table public.activity_notifications;
  end if;
end $$;

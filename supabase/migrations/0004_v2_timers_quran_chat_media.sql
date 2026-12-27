-- Migration 0004: V2 Prayer Schedules, Daily Planner Alarms, Quran Resume, Shared Quotes, Realtime Chat & Private Media Storage

-- 1. Per-user prayer schedule (stored as HH:MM, displayed in 12-hour AM/PM format)
create table if not exists public.prayer_schedules (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  fajr text not null default '05:15',
  dhuhr text not null default '12:30',
  asr text not null default '16:00',
  maghrib text not null default '18:10',
  isha text not null default '19:30',
  city text,
  country text,
  updated_at timestamptz not null default now()
);

drop trigger if exists prayer_schedules_set_updated_at on public.prayer_schedules;
create trigger prayer_schedules_set_updated_at
  before update on public.prayer_schedules
  for each row execute function public.set_updated_at();

alter table public.prayer_schedules enable row level security;

drop policy if exists own_prayer_schedules on public.prayer_schedules;
create policy own_prayer_schedules on public.prayer_schedules
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- 2. Daily notes / planner items with alarms (private per user)
create table if not exists public.daily_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  day date not null default current_date,
  title text not null,
  category text not null default 'personal' check (category in ('prayer', 'quran', 'work', 'personal')),
  alarm_time text,
  alarm_enabled boolean not null default true,
  completed boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_daily_plans_user_day on public.daily_plans (user_id, day asc, alarm_time asc);

alter table public.daily_plans enable row level security;

drop policy if exists own_daily_plans on public.daily_plans;
create policy own_daily_plans on public.daily_plans
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- 3. Quran reader bookmark & reciter preference (private per user)
create table if not exists public.quran_progress (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  last_surah int not null default 1 check (last_surah between 1 and 114),
  last_ayah int not null default 1 check (last_ayah >= 1),
  reciter text not null default 'ar.alafasy',
  updated_at timestamptz not null default now()
);

drop trigger if exists quran_progress_set_updated_at on public.quran_progress;
create trigger quran_progress_set_updated_at
  before update on public.quran_progress
  for each row execute function public.set_updated_at();

alter table public.quran_progress enable row level security;

drop policy if exists own_quran_progress on public.quran_progress;
create policy own_quran_progress on public.quran_progress
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- 4. Shared quotes & reminders (visible to both authenticated members, author can delete)
create table if not exists public.shared_quotes (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid() references auth.users on delete cascade,
  author_name text not null,
  kind text not null default 'quote' check (kind in ('quote', 'verse')),
  arabic text,
  text text not null,
  source text not null default 'Shared reminder',
  theme text not null default 'Reminder',
  created_at timestamptz not null default now()
);

create index if not exists idx_shared_quotes_created on public.shared_quotes (created_at desc);

alter table public.shared_quotes enable row level security;

drop policy if exists read_shared_quotes on public.shared_quotes;
create policy read_shared_quotes on public.shared_quotes
  for select to authenticated
  using (true);

drop policy if exists insert_shared_quotes on public.shared_quotes;
create policy insert_shared_quotes on public.shared_quotes
  for insert to authenticated
  with check ((select auth.uid()) = author_id);

drop policy if exists delete_own_shared_quotes on public.shared_quotes;
create policy delete_own_shared_quotes on public.shared_quotes
  for delete to authenticated
  using ((select auth.uid()) = author_id);

-- 5. Realtime chat channel (text, photos, videos, voice notes, questions)
create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null default auth.uid() references auth.users on delete cascade,
  sender_name text not null,
  kind text not null default 'text' check (kind in ('text', 'photo', 'video', 'voice', 'question')),
  body text not null default '',
  media_path text,
  media_mime text,
  media_size int,
  duration_sec int,
  reply_to_id uuid references public.chat_messages on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_chat_messages_created on public.chat_messages (created_at asc);

alter table public.chat_messages enable row level security;

drop policy if exists read_chat_messages on public.chat_messages;
create policy read_chat_messages on public.chat_messages
  for select to authenticated
  using (true);

drop policy if exists insert_chat_messages on public.chat_messages;
create policy insert_chat_messages on public.chat_messages
  for insert to authenticated
  with check ((select auth.uid()) = sender_id);

drop policy if exists delete_own_chat_messages on public.chat_messages;
create policy delete_own_chat_messages on public.chat_messages
  for delete to authenticated
  using ((select auth.uid()) = sender_id);

grant select, insert, update, delete on
  public.prayer_schedules,
  public.daily_plans,
  public.quran_progress,
  public.shared_quotes,
  public.chat_messages
to authenticated;

-- 6. Private Storage bucket for chat photos (<=5MB compressed), videos (<=15MB), voice notes (<=5MB)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'chat-media',
  'chat-media',
  false,
  15728640,
  array[
    'image/jpeg', 'image/png', 'image/webp', 'image/gif',
    'video/mp4', 'video/webm', 'video/quicktime',
    'audio/webm', 'audio/ogg', 'audio/mp4', 'audio/mpeg', 'audio/wav', 'audio/x-m4a'
  ]
)
on conflict (id) do update
set
  public = false,
  file_size_limit = 15728640,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists chat_media_select on storage.objects;
create policy chat_media_select on storage.objects
  for select to authenticated
  using (bucket_id = 'chat-media');

drop policy if exists chat_media_insert on storage.objects;
create policy chat_media_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'chat-media' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists chat_media_delete on storage.objects;
create policy chat_media_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'chat-media' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- 7. Enable Supabase Realtime publication for live chat, quotes & Q&A
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'chat_messages'
  ) then
    alter publication supabase_realtime add table public.chat_messages;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'shared_quotes'
  ) then
    alter publication supabase_realtime add table public.shared_quotes;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'discussions'
  ) then
    alter publication supabase_realtime add table public.discussions;
  end if;
end $$;

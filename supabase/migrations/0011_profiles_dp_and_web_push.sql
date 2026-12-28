-- Migration 0011: WhatsApp-style Display Pictures (user_profiles) & Web Push Subscriptions

-- 1. Shared profile avatars visible to authenticated members (only owner can edit)
create table if not exists public.user_profiles (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  display_name text,
  avatar_path text,
  updated_at timestamptz not null default now()
);

drop trigger if exists user_profiles_set_updated_at on public.user_profiles;
create trigger user_profiles_set_updated_at
  before update on public.user_profiles
  for each row execute function public.set_updated_at();

alter table public.user_profiles enable row level security;

drop policy if exists read_user_profiles on public.user_profiles;
create policy read_user_profiles on public.user_profiles
  for select to authenticated
  using (true);

drop policy if exists upsert_own_user_profile on public.user_profiles;
create policy upsert_own_user_profile on public.user_profiles
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists update_own_user_profile on public.user_profiles;
create policy update_own_user_profile on public.user_profiles
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- 2. Web Push device subscriptions (private per user; Edge Function uses service role to deliver)
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  updated_at timestamptz not null default now()
);

create index if not exists idx_push_subscriptions_user on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;

drop policy if exists own_push_subscriptions on public.push_subscriptions;
create policy own_push_subscriptions on public.push_subscriptions
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

grant select, insert, update, delete on
  public.user_profiles,
  public.push_subscriptions
to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'user_profiles'
  ) then
    alter publication supabase_realtime add table public.user_profiles;
  end if;
end $$;

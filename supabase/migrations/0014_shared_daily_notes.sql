-- Shared Daily Notes on Home (1 editable note per person per day, visible live to both partners)
create table if not exists public.shared_daily_notes (
  id uuid primary key default gen_random_uuid(),
  day date not null default current_date,
  author_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  author_name text not null,
  body text not null check (char_length(btrim(body)) > 0 and char_length(body) <= 800),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (day, author_id)
);

create index if not exists idx_shared_daily_notes_day
  on public.shared_daily_notes (day desc);

alter table public.shared_daily_notes enable row level security;

drop policy if exists "read_shared_daily_notes" on public.shared_daily_notes;
create policy "read_shared_daily_notes"
  on public.shared_daily_notes for select
  to authenticated
  using (true);

drop policy if exists "insert_own_shared_daily_note" on public.shared_daily_notes;
create policy "insert_own_shared_daily_note"
  on public.shared_daily_notes for insert
  to authenticated
  with check ((select auth.uid()) = author_id);

drop policy if exists "update_own_shared_daily_note" on public.shared_daily_notes;
create policy "update_own_shared_daily_note"
  on public.shared_daily_notes for update
  to authenticated
  using ((select auth.uid()) = author_id)
  with check ((select auth.uid()) = author_id);

drop policy if exists "delete_own_shared_daily_note" on public.shared_daily_notes;
create policy "delete_own_shared_daily_note"
  on public.shared_daily_notes for delete
  to authenticated
  using ((select auth.uid()) = author_id);

-- Enable Realtime updates so partner sees the note live on Home
do $$
begin
  if not exists (
    select 1
      from pg_publication_tables
     where pubname = 'supabase_realtime'
       and schemaname = 'public'
       and tablename = 'shared_daily_notes'
  ) then
    alter publication supabase_realtime add table public.shared_daily_notes;
  end if;
end;
$$;

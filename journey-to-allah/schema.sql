create table public.entries (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  day date not null,
  data jsonb not null default '{}',
  primary key (user_id, day)
);
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  amount int not null check (amount > 0),
  paid_on date not null
);
alter table public.entries enable row level security;
alter table public.payments enable row level security;
create policy own_entries on public.entries for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own_payments on public.payments for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.entries, public.payments to authenticated;

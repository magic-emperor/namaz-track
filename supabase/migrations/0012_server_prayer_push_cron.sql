-- Server-side scheduled Prayer & Daily Plan Push Notifications via pg_cron + pg_net + Vault
-- 1. Enable required extensions (pg_net in extensions schema per Security Advisor)
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;

-- 2. Store timezone on prayer_schedules so server knows each user's local clock (default IST)
alter table public.prayer_schedules
  add column if not exists timezone text not null default 'Asia/Kolkata';

-- 3. Private server-only deduplication log (prevents duplicate alerts per user/day/event)
create table if not exists public.prayer_push_log (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  event_key text not null,
  sent_at timestamptz not null default now(),
  primary key (user_id, day, event_key)
);

alter table public.prayer_push_log enable row level security;
revoke all on table public.prayer_push_log from public, anon, authenticated;
grant select, insert, delete on table public.prayer_push_log to service_role;

-- 4. Store project URL & cryptographically random cron secret in Supabase Vault (idempotent)
do $$
begin
  if not exists (select 1 from vault.secrets where name = 'project_url') then
    perform vault.create_secret('https://smsgxcrlpigsrkhxvcjb.supabase.co', 'project_url');
  end if;
  if not exists (select 1 from vault.secrets where name = 'cron_push_secret') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'cron_push_secret');
  end if;
end;
$$;

-- 5. Server-only constant-time secret verification RPC (callable ONLY by service_role)
create or replace function public.verify_cron_push_secret(candidate text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  expected text;
  a bytea;
  b bytea;
  i integer;
  diff integer := 0;
begin
  if candidate is null or length(candidate) = 0 then
    return false;
  end if;

  select decrypted_secret
    into expected
    from vault.decrypted_secrets
   where name = 'cron_push_secret'
   limit 1;

  if expected is null or length(expected) = 0 then
    return false;
  end if;

  a := convert_to(candidate, 'UTF8');
  b := convert_to(expected, 'UTF8');

  if octet_length(a) <> octet_length(b) then
    return false;
  end if;

  for i in 0..(octet_length(a) - 1) loop
    diff := diff | (get_byte(a, i) # get_byte(b, i));
  end loop;

  return diff = 0;
end;
$$;

revoke all on function public.verify_cron_push_secret(text) from public, anon, authenticated;
grant execute on function public.verify_cron_push_secret(text) to service_role;

-- 6. Schedule prayer-push-cron every minute + daily log cleanup (idempotent)
do $$
begin
  perform cron.unschedule('prayer-push-every-minute')
   where exists (select 1 from cron.job where jobname = 'prayer-push-every-minute');

  perform cron.unschedule('prayer-push-log-cleanup')
   where exists (select 1 from cron.job where jobname = 'prayer-push-log-cleanup');
end;
$$;

select cron.schedule(
  'prayer-push-every-minute',
  '* * * * *',
  $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url' limit 1) || '/functions/v1/prayer-push-cron',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_push_secret' limit 1)
    ),
    body := jsonb_build_object('source', 'pg_cron'),
    timeout_milliseconds := 10000
  ) as request_id;
  $$
);

select cron.schedule(
  'prayer-push-log-cleanup',
  '0 3 * * *',
  $$
  delete from public.prayer_push_log where sent_at < now() - interval '7 days';
  $$
);

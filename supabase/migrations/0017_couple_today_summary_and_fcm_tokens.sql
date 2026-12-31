-- Migration 0017: Safe "Together Today" partner prayer summary RPC + FCM device token table (ready for #1 Firebase push)

-- 1. Safe summary RPC returning ONLY counts (0-5), excused flag, tahajjud flag & streak — zero private notes exposed!
create or replace function public.get_partner_today_summary(p_day text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_partner_id uuid;
  v_target_day date;
  v_today_data jsonb;
  v_done int := 0;
  v_excused boolean := false;
  v_tahajjud boolean := false;
  v_streak int := 0;
  v_cursor date;
  v_row_data jsonb;
  v_row_done int;
  v_row_excused boolean;
  v_i int;
begin
  if v_uid is null then
    return null;
  end if;

  begin
    v_target_day := p_day::date;
  exception when others then
    v_target_day := current_date;
  end;

  select u.user_id
    into v_partner_id
    from public.user_settings u
   where u.user_id <> v_uid
   order by u.updated_at desc
   limit 1;

  if v_partner_id is null then
    return jsonb_build_object(
      'found', false,
      'done', 0,
      'excused', false,
      'tahajjud', false,
      'streak', 0
    );
  end if;

  select e.data
    into v_today_data
    from public.entries e
   where e.user_id = v_partner_id
     and e.day = v_target_day;

  if v_today_data is not null then
    v_excused := coalesce((v_today_data->>'x')::boolean, false);
    v_tahajjud := coalesce((v_today_data->>'t')::boolean, false);
    if jsonb_typeof(v_today_data->'p') = 'array' then
      select count(*)
        into v_done
        from jsonb_array_elements(v_today_data->'p') as elem
       where elem::text in ('1', 'true');
    end if;
  end if;

  -- Calculate partner streak ending today (or yesterday if today isn't completed yet), skipping excused days
  v_cursor := v_target_day;
  for v_i in 0..90 loop
    select e.data
      into v_row_data
      from public.entries e
     where e.user_id = v_partner_id
       and e.day = v_cursor;

    if v_row_data is null then
      if v_i = 0 then
        v_cursor := v_cursor - 1;
        continue;
      end if;
      exit;
    end if;

    v_row_excused := coalesce((v_row_data->>'x')::boolean, false);
    if v_row_excused then
      v_cursor := v_cursor - 1;
      continue;
    end if;

    v_row_done := 0;
    if jsonb_typeof(v_row_data->'p') = 'array' then
      select count(*)
        into v_row_done
        from jsonb_array_elements(v_row_data->'p') as elem
       where elem::text in ('1', 'true');
    end if;

    if v_row_done >= 5 then
      v_streak := v_streak + 1;
      v_cursor := v_cursor - 1;
    elsif v_i = 0 then
      v_cursor := v_cursor - 1;
    else
      exit;
    end if;
  end loop;

  return jsonb_build_object(
    'found', true,
    'done', least(5, greatest(0, v_done)),
    'excused', v_excused,
    'tahajjud', v_tahajjud,
    'streak', v_streak
  );
end;
$$;

revoke all on function public.get_partner_today_summary(text) from public, anon;
grant execute on function public.get_partner_today_summary(text) to authenticated;

-- 2. FCM native Android token table (ready for instant closed-app pushes once Firebase google-services.json is added)
create table if not exists public.fcm_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  token text not null unique,
  platform text not null default 'android',
  updated_at timestamptz not null default now()
);

alter table public.fcm_tokens enable row level security;

drop policy if exists own_fcm_tokens_select on public.fcm_tokens;
create policy own_fcm_tokens_select on public.fcm_tokens
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists own_fcm_tokens_insert on public.fcm_tokens;
create policy own_fcm_tokens_insert on public.fcm_tokens
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists own_fcm_tokens_update on public.fcm_tokens;
create policy own_fcm_tokens_update on public.fcm_tokens
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists own_fcm_tokens_delete on public.fcm_tokens;
create policy own_fcm_tokens_delete on public.fcm_tokens
  for delete to authenticated
  using ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.fcm_tokens to authenticated;

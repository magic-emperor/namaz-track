-- Migration 0016: Safe RPC returning ONLY the nickname your partner saved for you in Chat
create or replace function public.get_my_nickname_from_partner()
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_nick text;
begin
  if v_uid is null then
    return null;
  end if;

  select nullif(btrim(partner_name), '')
    into v_nick
    from public.user_settings
   where user_id <> v_uid
     and partner_name is not null
   order by updated_at desc
   limit 1;

  return v_nick;
end;
$$;

revoke all on function public.get_my_nickname_from_partner() from public, anon;
grant execute on function public.get_my_nickname_from_partner() to authenticated;

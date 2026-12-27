-- Migration 0009: Partner nickname on user_settings + atomic mark_all_chat_seen RPC

-- 1. Reliable per-user partner nickname (syncs across devices & never depends on Auth metadata refresh)
alter table public.user_settings
  add column if not exists partner_name text;

-- 2. Atomic RPC to mark all partner messages as seen by current user (zero race conditions)
create or replace function public.mark_all_chat_seen()
returns int
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid text := (select auth.uid())::text;
  v_count int := 0;
begin
  if v_uid is null then
    return 0;
  end if;

  update public.chat_messages
  set seen_by = seen_by || to_jsonb(v_uid)
  where sender_id is distinct from (select auth.uid())
    and not (seen_by @> to_jsonb(v_uid));

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

grant execute on function public.mark_all_chat_seen() to authenticated;

-- Migration 0007: Chat stickers, message reactions & Seen read receipts

alter table public.chat_messages
  add column if not exists reactions jsonb not null default '{}'::jsonb,
  add column if not exists seen_by jsonb not null default '[]'::jsonb;

alter table public.chat_messages
  drop constraint if exists chat_messages_kind_check;

alter table public.chat_messages
  add constraint chat_messages_kind_check
  check (kind in ('text', 'photo', 'video', 'voice', 'question', 'sticker'));

drop policy if exists update_chat_messages on public.chat_messages;
create policy update_chat_messages on public.chat_messages
  for update to authenticated
  using ((select auth.uid()) is not null)
  with check ((select auth.uid()) is not null);

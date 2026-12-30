-- Add pin, star/save, and edit support to chat_messages (zero data deleted or altered)
alter table public.chat_messages
  add column if not exists is_pinned boolean not null default false,
  add column if not exists pinned_at timestamptz,
  add column if not exists starred_by jsonb not null default '[]'::jsonb,
  add column if not exists edited_at timestamptz;

create index if not exists idx_chat_messages_pinned
  on public.chat_messages (is_pinned)
  where is_pinned = true;

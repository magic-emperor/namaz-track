-- Video-Only Temporary Chunked Relay (Option A)
-- STRICT GUARANTEE: Auto-delete applies ONLY to temporary video chunks inside '{userId}/relay-video/'.
-- Chat rows, photos, voice notes, video thumbnails, Duas, and DPs are NEVER auto-deleted.

-- 1. Nullable metadata column for video relay state (all existing messages untouched)
alter table public.chat_messages
  add column if not exists video_relay jsonb;

-- 2. Tightly scoped Storage DELETE policy allowing the authenticated partner to delete
--    ONLY temporary video chunk files located in folder 2 = 'relay-video'.
--    Photos, voice notes, thumbnails, and avatars live in folder 1 only and are untouchable.
drop policy if exists "chat_media_delete_relay_video_only" on storage.objects;
create policy "chat_media_delete_relay_video_only"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'chat-media'
    and (storage.foldername(name))[2] = 'relay-video'
  );

-- 3. Atomic RPC for receiver to claim video-only chunk purge AFTER saving locally to IndexedDB.
--    Never deletes chat rows, photos, voice notes, or thumbnails.
create or replace function public.claim_video_relay_purge(p_message_id uuid)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  caller uuid := (select auth.uid());
  row_rec record;
  chunk_paths jsonb := '[]'::jsonb;
  elem text;
  existing_downloaded jsonb;
  next_downloaded jsonb;
begin
  if caller is null then
    raise exception 'Authentication required';
  end if;

  select id, sender_id, kind, video_relay
    into row_rec
    from public.chat_messages
   where id = p_message_id
     and kind = 'video'
     and video_relay is not null
   for update;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_video_relay', 'chunks', '[]'::jsonb);
  end if;

  -- Only the receiver (not the sender) may trigger auto-purge after downloading
  if row_rec.sender_id = caller then
    return jsonb_build_object('ok', false, 'reason', 'sender_cannot_auto_purge', 'chunks', '[]'::jsonb);
  end if;

  -- Already purged earlier -> no-op
  if coalesce(row_rec.video_relay->>'status', 'available') = 'purged' then
    return jsonb_build_object('ok', true, 'alreadyPurged', true, 'chunks', '[]'::jsonb);
  end if;

  -- Safety filter: ONLY return paths that strictly live inside '/relay-video/'
  for elem in
    select jsonb_array_elements_text(coalesce(row_rec.video_relay->'chunks', '[]'::jsonb))
  loop
    if elem like '%/relay-video/%' and elem not like '%..%' then
      chunk_paths := chunk_paths || to_jsonb(elem);
    end if;
  end loop;

  existing_downloaded := coalesce(row_rec.video_relay->'downloadedBy', '[]'::jsonb);
  if existing_downloaded ? caller::text then
    next_downloaded := existing_downloaded;
  else
    next_downloaded := existing_downloaded || to_jsonb(caller::text);
  end if;

  -- Keep chat row, thumbPath, mime, totalSize, and chunkCount FOREVER.
  -- Only flip status to 'purged' and record purgedAt.
  update public.chat_messages
     set video_relay = row_rec.video_relay
       || jsonb_build_object(
            'status', 'purged',
            'purgedAt', now(),
            'downloadedBy', next_downloaded
          )
   where id = p_message_id;

  return jsonb_build_object('ok', true, 'chunks', chunk_paths);
end;
$$;

revoke all on function public.claim_video_relay_purge(uuid) from public, anon;
grant execute on function public.claim_video_relay_purge(uuid) to authenticated;

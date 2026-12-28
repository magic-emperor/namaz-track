-- Migration 0010: Raise chat-media bucket upload limit to Supabase Free Tier maximum (50 MB)

update storage.buckets
set file_size_limit = 52428800
where id = 'chat-media';

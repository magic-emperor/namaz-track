-- Migration 0006: Separate Quran Read vs Listen Progress (synced per user across devices)

alter table public.quran_progress
  add column if not exists last_page int not null default 1 check (last_page between 1 and 604),
  add column if not exists read_lang text not null default 'arabic' check (read_lang in ('arabic', 'english', 'both', 'urdu', 'hindi')),
  add column if not exists audio_mode text not null default 'ar-en' check (audio_mode in ('arabic', 'english', 'ar-en', 'urdu', 'ar-ur'));

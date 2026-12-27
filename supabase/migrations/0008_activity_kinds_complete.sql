-- Migration 0008: Expand partner activity notification kinds (Quran logs, schedules, new plans, reactions)

alter table public.activity_notifications
  drop constraint if exists activity_notifications_kind_check;

alter table public.activity_notifications
  add constraint activity_notifications_kind_check
  check (kind in ('prayer', 'all_prayers', 'tahajjud', 'plan', 'plan_new', 'dua', 'quran', 'schedule', 'reaction'));

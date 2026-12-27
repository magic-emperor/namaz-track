import { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import type { DailyPlan, NotificationPrefs, PlanCategory, PrayerSchedule } from '../types';
import { supabase } from '../lib/supabase';
import {
  DEFAULT_SCHEDULE,
  currentHHMM,
  format12Hour,
  getNextPrayer,
  playGentleAlarmChime,
  sendBrowserNotification,
  type NextPrayerInfo,
} from '../lib/times';
import { toLocalISO } from '../lib/dates';

const DEMO_PLANNER_KEY = 'journey-demo-planner-v1';
const ALARM_FADE_MS = 650;

interface ActiveAlarm {
  id: string;
  title: string;
  time12h: string;
  kind: 'prayer' | 'plan';
}

interface UsePlannerParams {
  user: User | null;
  demoMode: boolean;
  notifPrefs: NotificationPrefs;
}

export function usePlanner({ user, demoMode, notifPrefs }: UsePlannerParams) {
  const [schedule, setSchedule] = useState<PrayerSchedule>(DEFAULT_SCHEDULE);
  const [plans, setPlans] = useState<DailyPlan[]>([]);
  const [nextPrayer, setNextPrayer] = useState<NextPrayerInfo>(() => getNextPrayer(DEFAULT_SCHEDULE));
  const [activeAlarm, setActiveAlarm] = useState<ActiveAlarm | null>(null);
  const [alarmClosing, setAlarmClosing] = useState(false);
  const alarmRemoveTimerRef = useRef<number | null>(null);
  const [prayerAlarmsEnabled, setPrayerAlarmsEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('journey-prayer-alarms') !== '0';
    } catch {
      return true;
    }
  });

  const firedKeysRef = useRef<Set<string>>(new Set());
  const scheduleRef = useRef<PrayerSchedule>(DEFAULT_SCHEDULE);
  const plansRef = useRef<DailyPlan[]>([]);
  scheduleRef.current = schedule;
  plansRef.current = plans;

  const loadData = useCallback(async () => {
    if (demoMode) {
      try {
        const raw = localStorage.getItem(DEMO_PLANNER_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as { schedule: PrayerSchedule; plans: DailyPlan[] };
          setSchedule(parsed.schedule ?? DEFAULT_SCHEDULE);
          setPlans(parsed.plans ?? []);
          return;
        }
      } catch {
        // Ignore
      }
      const seeded: DailyPlan[] = [
        {
          id: 'demo-plan-1',
          day: toLocalISO(),
          title: 'Read Surah Al-Mulk (10 mins)',
          category: 'quran',
          alarm_time: '21:00',
          alarm_enabled: true,
          completed: false,
        },
      ];
      setPlans(seeded);
      return;
    }

    if (!user || !supabase) return;

    const [sRes, pRes] = await Promise.all([
      supabase.from('prayer_schedules').select('*').eq('user_id', user.id).maybeSingle(),
      supabase.from('daily_plans').select('*').order('day', { ascending: false }).limit(200),
    ]);

    if (!sRes.error && sRes.data) {
      setSchedule({
        fajr: sRes.data.fajr || DEFAULT_SCHEDULE.fajr,
        dhuhr: sRes.data.dhuhr || DEFAULT_SCHEDULE.dhuhr,
        asr: sRes.data.asr || DEFAULT_SCHEDULE.asr,
        maghrib: sRes.data.maghrib || DEFAULT_SCHEDULE.maghrib,
        isha: sRes.data.isha || DEFAULT_SCHEDULE.isha,
        city: sRes.data.city,
        country: sRes.data.country,
      });
    }
    if (!pRes.error && pRes.data) {
      setPlans(pRes.data as DailyPlan[]);
    }
  }, [demoMode, user]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Live 1-second timer tick + alarm checker
  useEffect(() => {
    const tick = () => {
      const now = new Date();
      setNextPrayer(getNextPrayer(scheduleRef.current, now));

      const todayIso = toLocalISO(now);
      const hhmm = currentHHMM(now);

      // 1. Check daily plan alarms
      for (const plan of plansRef.current) {
        if (plan.day !== todayIso || !plan.alarm_enabled || plan.completed || !plan.alarm_time) {
          continue;
        }
        if (plan.alarm_time.slice(0, 5) === hhmm) {
          const fireKey = `plan:${plan.id}:${todayIso}:${hhmm}`;
          if (!firedKeysRef.current.has(fireKey)) {
            firedKeysRef.current.add(fireKey);
            if (notifPrefs.dailyAlarms) {
              const t12 = format12Hour(plan.alarm_time);
              setAlarmClosing(false);
              setActiveAlarm({ id: plan.id, title: plan.title, time12h: t12, kind: 'plan' });
              if (notifPrefs.soundEnabled) playGentleAlarmChime(notifPrefs.soundTone);
              sendBrowserNotification('Journey Alarm', `${plan.title} (${t12})`);
            }
          }
        }
      }

      // 2. Check 5 Salah time alarms
      if (prayerAlarmsEnabled && notifPrefs.prayerTimes) {
        const entries: Array<[string, string]> = [
          ['Fajr', scheduleRef.current.fajr],
          ['Dhuhr', scheduleRef.current.dhuhr],
          ['Asr', scheduleRef.current.asr],
          ['Maghrib', scheduleRef.current.maghrib],
          ['Isha', scheduleRef.current.isha],
        ];
        for (const [name, time] of entries) {
          if (time.slice(0, 5) === hhmm) {
            const fireKey = `prayer:${name}:${todayIso}:${hhmm}`;
            if (!firedKeysRef.current.has(fireKey)) {
              firedKeysRef.current.add(fireKey);
              const t12 = format12Hour(time);
              setAlarmClosing(false);
              setActiveAlarm({ id: fireKey, title: `${name} time`, time12h: t12, kind: 'prayer' });
              if (notifPrefs.soundEnabled) playGentleAlarmChime(notifPrefs.soundTone);
              sendBrowserNotification(`${name} Prayer`, `It is time for ${name} (${t12}).`);
            }
          }
        }
      }
    };

    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [notifPrefs.dailyAlarms, notifPrefs.prayerTimes, notifPrefs.soundEnabled, notifPrefs.soundTone, prayerAlarmsEnabled]);

  const togglePrayerAlarms = useCallback((enabled: boolean) => {
    setPrayerAlarmsEnabled(enabled);
    try {
      localStorage.setItem('journey-prayer-alarms', enabled ? '1' : '0');
    } catch {
      // Ignore
    }
  }, []);

  const persistDemo = (nextSchedule: PrayerSchedule, nextPlans: DailyPlan[]) => {
    if (!demoMode) return;
    try {
      localStorage.setItem(
        DEMO_PLANNER_KEY,
        JSON.stringify({ schedule: nextSchedule, plans: nextPlans })
      );
    } catch {
      // Ignore
    }
  };

  const saveSchedule = useCallback(
    async (next: PrayerSchedule): Promise<string | null> => {
      setSchedule(next);
      setNextPrayer(getNextPrayer(next));

      if (demoMode) {
        persistDemo(next, plansRef.current);
        return null;
      }
      if (!supabase || !user) return 'Not signed in.';
      const { error } = await supabase
        .from('prayer_schedules')
        .upsert({ user_id: user.id, ...next }, { onConflict: 'user_id' });
      return error ? error.message : null;
    },
    [demoMode, user]
  );

  const addPlan = useCallback(
    async (input: {
      day: string;
      title: string;
      category: PlanCategory;
      alarm_time?: string;
      alarm_enabled: boolean;
    }): Promise<string | null> => {
      if (!input.title.trim()) return 'Please write a short note or task.';

      const clean = {
        day: input.day,
        title: input.title.trim(),
        category: input.category,
        alarm_time: input.alarm_time?.trim() || null,
        alarm_enabled: input.alarm_enabled,
        completed: false,
      };

      if (demoMode) {
        const created: DailyPlan = {
          id: `demo-plan-${Date.now()}`,
          ...clean,
          created_at: new Date().toISOString(),
        };
        const next = [...plansRef.current, created];
        setPlans(next);
        persistDemo(scheduleRef.current, next);
        return null;
      }

      if (!supabase || !user) return 'Not signed in.';
      const { data, error } = await supabase.from('daily_plans').insert(clean).select().single();
      if (error || !data) return error?.message ?? 'Could not save plan.';
      setPlans((prev) => [...prev, data as DailyPlan]);
      return null;
    },
    [demoMode, user]
  );

  const togglePlanCompleted = useCallback(
    async (plan: DailyPlan) => {
      const nextVal = !plan.completed;
      setPlans((prev) => prev.map((p) => (p.id === plan.id ? { ...p, completed: nextVal } : p)));

      if (demoMode) {
        persistDemo(
          scheduleRef.current,
          plansRef.current.map((p) => (p.id === plan.id ? { ...p, completed: nextVal } : p))
        );
        return;
      }
      if (!supabase) return;
      await supabase.from('daily_plans').update({ completed: nextVal }).eq('id', plan.id);
    },
    [demoMode]
  );

  const togglePlanAlarm = useCallback(
    async (plan: DailyPlan) => {
      const nextVal = !plan.alarm_enabled;
      setPlans((prev) => prev.map((p) => (p.id === plan.id ? { ...p, alarm_enabled: nextVal } : p)));

      if (demoMode) {
        persistDemo(
          scheduleRef.current,
          plansRef.current.map((p) => (p.id === plan.id ? { ...p, alarm_enabled: nextVal } : p))
        );
        return;
      }
      if (!supabase) return;
      await supabase.from('daily_plans').update({ alarm_enabled: nextVal }).eq('id', plan.id);
    },
    [demoMode]
  );

  const deletePlan = useCallback(
    async (id: string) => {
      const next = plansRef.current.filter((p) => p.id !== id);
      setPlans(next);
      if (demoMode) {
        persistDemo(scheduleRef.current, next);
        return;
      }
      if (!supabase) return;
      await supabase.from('daily_plans').delete().eq('id', id);
    },
    [demoMode]
  );

  const dismissAlarm = useCallback(() => {
    setAlarmClosing(true);
    if (alarmRemoveTimerRef.current !== null) {
      window.clearTimeout(alarmRemoveTimerRef.current);
    }
    alarmRemoveTimerRef.current = window.setTimeout(() => {
      setActiveAlarm(null);
      setAlarmClosing(false);
      alarmRemoveTimerRef.current = null;
    }, ALARM_FADE_MS);
  }, []);

  useEffect(
    () => () => {
      if (alarmRemoveTimerRef.current !== null) {
        window.clearTimeout(alarmRemoveTimerRef.current);
      }
    },
    []
  );

  return {
    schedule,
    plans,
    nextPrayer,
    activeAlarm,
    alarmClosing,
    prayerAlarmsEnabled,
    togglePrayerAlarms,
    saveSchedule,
    addPlan,
    togglePlanCompleted,
    togglePlanAlarm,
    deletePlan,
    dismissAlarm,
  };
}

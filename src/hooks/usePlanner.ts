import { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import type { DailyPlan, EntriesMap, NotificationPrefs, PlanCategory, PrayerSchedule } from '../types';
import { supabase } from '../lib/supabase';
import {
  DEFAULT_SCHEDULE,
  currentHHMM,
  format12Hour,
  getNextPrayer,
  playGentleAlarmChime,
  sendBrowserNotification,
  timeToMinutes,
  type NextPrayerInfo,
} from '../lib/times';
import { toLocalISO } from '../lib/dates';
import { syncNativePrayerAlarms } from '../lib/nativeBridge';

const DEMO_PLANNER_KEY = 'journey-demo-planner-v1';
const STOPPED_OVERDUE_KEY = 'journey-stopped-overdue-v1';
const ALARM_FADE_MS = 650;
const OVERDUE_DELAY_MIN = 30;
const OVERDUE_MAX_MIN = 90; // Stop nagging once a prayer is more than 90 min past (e.g. never alert Dhuhr at 10:54 PM!)
const OVERDUE_SNOOZE_MIN = 15;

interface ActiveAlarm {
  id: string;
  title: string;
  time12h: string;
  kind: 'prayer' | 'plan' | 'overdue';
  prayerName?: string;
  overdueMinutes?: number;
}

interface UsePlannerParams {
  user: User | null;
  demoMode: boolean;
  notifPrefs: NotificationPrefs;
  entries: EntriesMap;
  entriesReady: boolean;
}

function loadStoppedOverdue(todayIso: string): Set<string> {
  try {
    const raw = localStorage.getItem(STOPPED_OVERDUE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as { date?: string; prayers?: string[] };
    if (parsed.date !== todayIso || !Array.isArray(parsed.prayers)) return new Set();
    return new Set(parsed.prayers);
  } catch {
    return new Set();
  }
}

function saveStoppedOverdue(todayIso: string, prayers: Set<string>): void {
  try {
    localStorage.setItem(
      STOPPED_OVERDUE_KEY,
      JSON.stringify({ date: todayIso, prayers: Array.from(prayers) })
    );
  } catch {
    // Ignore
  }
}

export function usePlanner({ user, demoMode, notifPrefs, entries, entriesReady }: UsePlannerParams) {
  const [schedule, setSchedule] = useState<PrayerSchedule>(DEFAULT_SCHEDULE);
  const [scheduleReady, setScheduleReady] = useState<boolean>(false);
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
  const overdueSnoozeUntilRef = useRef<Record<string, number>>({});
  const overdueFiredRef = useRef<Set<string>>(new Set());
  const scheduleRef = useRef<PrayerSchedule>(DEFAULT_SCHEDULE);
  const plansRef = useRef<DailyPlan[]>([]);
  const entriesRef = useRef<EntriesMap>({});
  const entriesReadyRef = useRef<boolean>(false);
  const scheduleReadyRef = useRef<boolean>(false);
  scheduleRef.current = schedule;
  plansRef.current = plans;
  entriesRef.current = entries;
  entriesReadyRef.current = entriesReady;
  scheduleReadyRef.current = scheduleReady;

  const loadData = useCallback(async () => {
    if (demoMode) {
      try {
        const raw = localStorage.getItem(DEMO_PLANNER_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as { schedule: PrayerSchedule; plans: DailyPlan[] };
          setSchedule(parsed.schedule ?? DEFAULT_SCHEDULE);
          setPlans(parsed.plans ?? []);
          setScheduleReady(true);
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
      setScheduleReady(true);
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
    setScheduleReady(true);
  }, [demoMode, user]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Sync prayer times to Native Android AlarmManager (rings accurately even offline / app killed!)
  useEffect(() => {
    void syncNativePrayerAlarms(schedule, prayerAlarmsEnabled && notifPrefs.prayerTimes);
  }, [notifPrefs.prayerTimes, prayerAlarmsEnabled, schedule]);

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

      // Also mark scheduleReady if demo cache loaded early
      if (!scheduleReadyRef.current || !entriesReadyRef.current) return;

      // 2. Check 5 Salah time alarms (ONLY after entries & schedule are loaded!)
      if (prayerAlarmsEnabled && notifPrefs.prayerTimes) {
        const prayerRows: Array<[string, string, number]> = [
          ['Fajr', scheduleRef.current.fajr, 0],
          ['Dhuhr', scheduleRef.current.dhuhr, 1],
          ['Asr', scheduleRef.current.asr, 2],
          ['Maghrib', scheduleRef.current.maghrib, 3],
          ['Isha', scheduleRef.current.isha, 4],
        ];
        const todayEntry = entriesRef.current[todayIso];
        const nowMinutes = now.getHours() * 60 + now.getMinutes();
        const stoppedToday = loadStoppedOverdue(todayIso);

        for (const [name, time, idx] of prayerRows) {
          const isDoneOrExcused = Boolean(todayEntry?.x || todayEntry?.p?.[idx]);
          const overdueKey = `${todayIso}:${name}`;

          // Clear any pending snooze immediately once marked Done or Excused
          if (isDoneOrExcused) {
            delete overdueSnoozeUntilRef.current[overdueKey];
            continue;
          }

          // On-time prayer start alert (skip if already prayed/excused)
          if (time.slice(0, 5) === hhmm) {
            const fireKey = `prayer:${name}:${todayIso}:${hhmm}`;
            if (!firedKeysRef.current.has(fireKey)) {
              firedKeysRef.current.add(fireKey);
              const t12 = format12Hour(time);
              setAlarmClosing(false);
              setActiveAlarm({
                id: fireKey,
                title: `${name} time`,
                time12h: t12,
                kind: 'prayer',
                prayerName: name,
              });
              if (notifPrefs.soundEnabled) playGentleAlarmChime(notifPrefs.soundTone);
              sendBrowserNotification(`${name} Prayer`, `It is time for ${name} (${t12}).`);
            }
          }

          // Delayed check-in reminder ONLY within realistic window (30–90 min after prayer, before next prayer starts)
          if (!stoppedToday.has(name)) {
            const schedMin = timeToMinutes(time);
            const nextPrayerRow = prayerRows[idx + 1];
            const nextSchedMin = nextPrayerRow ? timeToMinutes(nextPrayerRow[1]) : 24 * 60;
            const lateMin = nowMinutes - schedMin;
            const withinWindow =
              lateMin >= OVERDUE_DELAY_MIN &&
              lateMin <= OVERDUE_MAX_MIN &&
              nowMinutes < nextSchedMin;
            const snoozeUntil = overdueSnoozeUntilRef.current[overdueKey];
            const shouldFireInitial =
              withinWindow && !overdueFiredRef.current.has(overdueKey);
            const shouldFireSnooze =
              withinWindow &&
              typeof snoozeUntil === 'number' &&
              now.getTime() >= snoozeUntil;

            if (shouldFireInitial || shouldFireSnooze) {
              overdueFiredRef.current.add(overdueKey);
              delete overdueSnoozeUntilRef.current[overdueKey];
              const t12 = format12Hour(time);
              setAlarmClosing(false);
              setActiveAlarm({
                id: `overdue:${overdueKey}:${Date.now()}`,
                title: `Did you pray ${name}?`,
                time12h: t12,
                kind: 'overdue',
                prayerName: name,
                overdueMinutes: lateMin,
              });
              if (notifPrefs.soundEnabled) playGentleAlarmChime(notifPrefs.soundTone);
              sendBrowserNotification(
                `${name} · Gentle Reminder`,
                `It's been ${lateMin} min since ${name} (${t12}). Have you prayed yet?`,
                `overdue-${name}`
              );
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

  const snoozeOverduePrayer = useCallback(
    (prayerName?: string) => {
      if (prayerName) {
        const key = `${toLocalISO()}:${prayerName}`;
        overdueFiredRef.current.add(key);
        overdueSnoozeUntilRef.current[key] = Date.now() + OVERDUE_SNOOZE_MIN * 60 * 1000;
      }
      dismissAlarm();
    },
    [dismissAlarm]
  );

  const stopOverduePrayerToday = useCallback(
    (prayerName?: string) => {
      if (prayerName) {
        const todayIso = toLocalISO();
        const stopped = loadStoppedOverdue(todayIso);
        stopped.add(prayerName);
        saveStoppedOverdue(todayIso, stopped);
        const key = `${todayIso}:${prayerName}`;
        overdueFiredRef.current.add(key);
        delete overdueSnoozeUntilRef.current[key];
      }
      dismissAlarm();
    },
    [dismissAlarm]
  );

  useEffect(() => {
    if (!activeAlarm) return;
    if (activeAlarm.kind === 'prayer' || activeAlarm.kind === 'overdue') {
      const todayEntry = entries[toLocalISO()];
      const idxMap: Record<string, number> = { Fajr: 0, Dhuhr: 1, Asr: 2, Maghrib: 3, Isha: 4 };
      const idx = activeAlarm.prayerName ? idxMap[activeAlarm.prayerName] : undefined;
      if (todayEntry?.x || (idx !== undefined && todayEntry?.p?.[idx])) {
        dismissAlarm();
      }
    } else if (activeAlarm.kind === 'plan') {
      const plan = plans.find((p) => p.id === activeAlarm.id);
      if (plan?.completed) {
        dismissAlarm();
      }
    }
  }, [activeAlarm, dismissAlarm, entries, plans]);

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
    snoozeOverduePrayer,
    stopOverduePrayerToday,
  };
}

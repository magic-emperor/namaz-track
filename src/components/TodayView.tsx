import React, { useEffect, useState } from 'react';
import {
  Bell,
  BellOff,
  Bookmark,
  CalendarRange,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import {
  PRAYERS,
  type DailyPlan,
  type DayEntry,
  type EntriesMap,
  type PlanCategory,
  type PrayerSchedule,
  type SadqahSummary,
  type StreakStats,
  type UserSettings,
} from '../types';
import { countTahajjudNights, formatMoney, getEntry } from '../lib/calculations';
import { addDays, formatDate, formatHijriDate } from '../lib/dates';
import {
  getRandomCombinedQuote,
  getRandomHeartwarmingVerse,
  type CuratedVerse,
} from '../lib/deenContent';
import { PrayerCompletionModal } from './PrayerCompletionModal';
import {
  currentHHMM,
  fetchPrayerTimesByCity,
  fetchPrayerTimesByCoords,
  format12Hour,
  getPrayerTimeKey,
  playGentleAlarmChime,
  type NextPrayerInfo,
} from '../lib/times';
import { DayArc } from './DayArc';
import { TimePicker12h } from './TimePicker12h';

interface TodayViewProps {
  today: string;
  selectedDay: string;
  entries: EntriesMap;
  settings: UserSettings;
  streaks: StreakStats;
  sadqah: SadqahSummary;
  schedule: PrayerSchedule;
  nextPrayer: NextPrayerInfo;
  prayerAlarmsEnabled: boolean;
  plans: DailyPlan[];
  onSelectDay: (day: string) => void;
  onUpdateEntry: (day: string, updater: (draft: DayEntry) => void) => void;
  onSaveSchedule: (next: PrayerSchedule) => Promise<string | null>;
  onTogglePrayerAlarms: (enabled: boolean) => void;
  onAddPlan: (input: {
    day: string;
    title: string;
    category: PlanCategory;
    alarm_time?: string;
    alarm_enabled: boolean;
  }) => Promise<string | null>;
  onTogglePlanDone: (plan: DailyPlan) => Promise<void>;
  onTogglePlanAlarm: (plan: DailyPlan) => Promise<void>;
  onDeletePlan: (id: string) => Promise<void>;
  onSaveQuote: (item: {
    ref_key?: string;
    kind: 'quote' | 'verse';
    arabic?: string;
    text: string;
    source: string;
  }) => Promise<string | null>;
  onOpenSadqah: () => void;
  soundEnabled?: boolean;
  soundTone?: 'chime' | 'bell' | 'breeze';
}

const PLAN_CATEGORY_LABEL: Record<PlanCategory, string> = {
  prayer: 'Prayer / Nafl',
  quran: 'Quran',
  work: 'Work',
  personal: 'Personal',
};

export const TodayView: React.FC<TodayViewProps> = ({
  today,
  selectedDay,
  entries,
  settings,
  streaks,
  sadqah,
  schedule,
  nextPrayer,
  prayerAlarmsEnabled,
  plans,
  onSelectDay,
  onUpdateEntry,
  onSaveSchedule,
  onTogglePrayerAlarms,
  onAddPlan,
  onTogglePlanDone,
  onTogglePlanAlarm,
  onDeletePlan,
  onSaveQuote,
  onOpenSadqah,
  soundEnabled = true,
  soundTone = 'chime',
}) => {
  const [showPeriodRange, setShowPeriodRange] = useState(false);
  const [rangeStart, setRangeStart] = useState(selectedDay);
  const [rangeEnd, setRangeEnd] = useState(selectedDay);
  const [rangeSavedMsg, setRangeSavedMsg] = useState<string | null>(null);

  const [showScheduleEditor, setShowScheduleEditor] = useState(false);
  const [draftSchedule, setDraftSchedule] = useState<PrayerSchedule>(schedule);
  const [city, setCity] = useState(schedule.city ?? '');
  const [country, setCountry] = useState(schedule.country ?? 'India');
  const [fetchingTimes, setFetchingTimes] = useState(false);
  const [scheduleMsg, setScheduleMsg] = useState<string | null>(null);

  const [showPlanForm, setShowPlanForm] = useState(false);
  const [planFilter, setPlanFilter] = useState<'all' | PlanCategory>('all');
  const [showCompletedPlans, setShowCompletedPlans] = useState(false);
  const [planTitle, setPlanTitle] = useState('');
  const [planCategory, setPlanCategory] = useState<PlanCategory>('prayer');
  const [planTime, setPlanTime] = useState('');
  const [planAlarm, setPlanAlarm] = useState(true);
  const [planError, setPlanError] = useState<string | null>(null);

  const [dailyNote, setDailyNote] = useState(() => getRandomCombinedQuote());
  const [noteSaved, setNoteSaved] = useState(false);
  const [showAllDoneModal, setShowAllDoneModal] = useState(false);
  const [completionVerse, setCompletionVerse] = useState<CuratedVerse>(() =>
    getRandomHeartwarmingVerse()
  );
  const [showCompletedList, setShowCompletedList] = useState(false);
  const [nowTs, setNowTs] = useState(() => Date.now());

  useEffect(() => {
    const t = window.setInterval(() => setNowTs(Date.now()), 60_000);
    return () => window.clearInterval(t);
  }, []);

  const entry = getEntry(entries, selectedDay);
  const isSelectedToday = selectedDay === today;
  const allFiveDone = !entry.x && PRAYERS.every((_, idx) => Boolean(entry.p?.[idx]));
  const hideChecklistKey = 'journey-hide-prayers-until-v1';

  // Auto-hide the 5-prayer checklist until 4:00 AM tomorrow once all 5 are completed
  const hideUntilTs = (() => {
    try {
      const raw = Number(localStorage.getItem(hideChecklistKey) || 0);
      return Number.isFinite(raw) ? raw : 0;
    } catch {
      return 0;
    }
  })();

  useEffect(() => {
    if (!isSelectedToday) return;
    if (allFiveDone) {
      if (hideUntilTs <= Date.now()) {
        const next4 = new Date();
        next4.setHours(4, 0, 0, 0);
        if (next4.getTime() <= Date.now()) {
          next4.setDate(next4.getDate() + 1);
        }
        try {
          localStorage.setItem(hideChecklistKey, String(next4.getTime()));
        } catch {
          // Ignore
        }
      }
    } else if (hideUntilTs > 0) {
      try {
        localStorage.removeItem(hideChecklistKey);
      } catch {
        // Ignore
      }
      setShowCompletedList(false);
    }
  }, [allFiveDone, hideUntilTs, isSelectedToday]);

  const isChecklistHiddenUntil4AM =
    isSelectedToday &&
    allFiveDone &&
    !showCompletedList &&
    (hideUntilTs === 0 || nowTs < hideUntilTs);
  const currentMonth = today.slice(0, 7);
  const monthTahajjud = countTahajjudNights(
    entries,
    Object.keys(entries).filter((d) => d.startsWith(currentMonth))
  );
  const hijri = settings.show_hijri ? formatHijriDate(selectedDay) : '';
  const dayPlans = plans
    .filter((p) => p.day === selectedDay)
    .sort((a, b) => (a.alarm_time ?? '99:99').localeCompare(b.alarm_time ?? '99:99'));
  const filteredPlans =
    planFilter === 'all' ? dayPlans : dayPlans.filter((p) => p.category === planFilter);
  const pendingPlans = filteredPlans.filter((p) => !p.completed);
  const completedPlans = filteredPlans.filter((p) => p.completed);
  const totalDonePlans = dayPlans.filter((p) => p.completed).length;

  const togglePrayer = (index: number) => {
    const prevDone = (entry.p ?? [0, 0, 0, 0, 0]).reduce((s, v) => s + (v ? 1 : 0), 0);
    const willBeDone = !entry.p?.[index];

    onUpdateEntry(selectedDay, (draft) => {
      const next = draft.p ? [...draft.p] : [0, 0, 0, 0, 0];
      const nextTimes = draft.pt ? [...draft.pt] : [null, null, null, null, null];
      next[index] = willBeDone ? 1 : 0;
      nextTimes[index] = willBeDone ? currentHHMM() : null;
      draft.p = next;
      draft.pt = nextTimes;
    });

    if (selectedDay === today && !entry.x && willBeDone && prevDone === 4) {
      setCompletionVerse((prev) => getRandomHeartwarmingVerse(prev.key));
      setShowAllDoneModal(true);
      if (soundEnabled) playGentleAlarmChime(soundTone);
    }
  };

  const toggleExcused = () => {
    onUpdateEntry(selectedDay, (draft) => {
      draft.x = !draft.x;
    });
  };

  const setTahajjud = (value: boolean) => {
    onUpdateEntry(selectedDay, (draft) => {
      draft.t = draft.t === value ? null : value;
    });
  };

  const applyPeriodRange = () => {
    if (!rangeStart || !rangeEnd) return;
    const from = rangeStart <= rangeEnd ? rangeStart : rangeEnd;
    const rawTo = rangeStart <= rangeEnd ? rangeEnd : rangeStart;
    const to = rawTo > today ? today : rawTo;

    let count = 0;
    for (let d = from; d <= to && count < 31; d = addDays(d, 1)) {
      onUpdateEntry(d, (draft) => {
        draft.x = true;
      });
      count++;
    }
    setRangeSavedMsg(`Marked ${count} ${count === 1 ? 'day' : 'days'} as excused (period).`);
    setShowPeriodRange(false);
    window.setTimeout(() => setRangeSavedMsg(null), 3000);
  };

  const fallbackToCityLookup = async (reason: string) => {
    const targetCity = city.trim();
    if (targetCity && targetCity.toLowerCase() !== 'current location') {
      try {
        const fetched = await fetchPrayerTimesByCity(targetCity, country || 'India');
        setDraftSchedule(fetched);
        await onSaveSchedule(fetched);
        setScheduleMsg(`Updated 12-hour times for ${fetched.city}.`);
      } catch (e) {
        setScheduleMsg(e instanceof Error ? e.message : 'Could not fetch prayer times.');
      } finally {
        setFetchingTimes(false);
      }
      return;
    }
    setFetchingTimes(false);
    setScheduleMsg(reason);
  };

  const handleAutoFillTimes = () => {
    setScheduleMsg(null);
    setFetchingTimes(true);

    if (!navigator.geolocation) {
      void fallbackToCityLookup('Location is not supported in this browser. Type your city/town name above.');
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const fetched = await fetchPrayerTimesByCoords(pos.coords.latitude, pos.coords.longitude);
          setDraftSchedule(fetched);
          setCity('Current location');
          await onSaveSchedule(fetched);
          setScheduleMsg('Updated 12-hour times from your GPS location.');
        } catch (e) {
          setScheduleMsg(e instanceof Error ? e.message : 'Could not fetch prayer times.');
        } finally {
          setFetchingTimes(false);
        }
      },
      () => {
        void fallbackToCityLookup('Location permission denied. Enable location or type your city/town name above.');
      }
    );
  };

  const handlePlanSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPlanError(null);
    const err = await onAddPlan({
      day: selectedDay,
      title: planTitle,
      category: planCategory,
      alarm_time: planTime || undefined,
      alarm_enabled: Boolean(planTime) && planAlarm,
    });
    if (err) {
      setPlanError(err);
      return;
    }
    setPlanTitle('');
    setPlanTime('');
    setShowPlanForm(false);
  };

  return (
    <div className="flex flex-col gap-3 px-5 pt-2 pb-6">
      <PrayerCompletionModal
        open={showAllDoneModal}
        verse={completionVerse}
        onShuffle={() => setCompletionVerse((prev) => getRandomHeartwarmingVerse(prev.key))}
        onSaveVerse={async (v) => {
          await onSaveQuote({
            ref_key: v.key,
            kind: 'verse',
            arabic: v.arabic,
            text: v.translation,
            source: v.reference,
          });
        }}
        onClose={() => setShowAllDoneModal(false)}
      />

      {/* Title Block matching PDF */}
      <div>
        <div className="flex items-start justify-between gap-2">
          <div>
            <h1 className="font-display text-[26px] leading-tight text-[var(--text)]">
              My Journey to Allah <span aria-hidden="true">🌙</span>
            </h1>
            <p className="mt-0.5 text-[13px] text-[var(--text-muted)]">
              {formatDate(selectedDay, { weekday: 'long', day: 'numeric', month: 'long' })}
              {hijri ? ` · ${hijri}` : ''}
            </p>
          </div>
          {!isSelectedToday && (
            <button
              type="button"
              onClick={() => onSelectDay(today)}
              className="mt-1 shrink-0 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[12px] font-semibold text-[var(--accent)]"
            >
              Today
            </button>
          )}
        </div>
        <p className="mt-2 text-[14px] text-[var(--text-muted)] leading-snug">
          Consistency over perfection. Every Salah is a step closer to Allah.
        </p>
      </div>

      {/* Day selector when viewing a past date */}
      {!isSelectedToday && (
        <div className="flex items-center justify-between rounded-[14px] border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-[13px]">
          <button
            type="button"
            aria-label="Previous day"
            onClick={() => onSelectDay(addDays(selectedDay, -1))}
            className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-[var(--accent-soft)]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="font-semibold text-[var(--text)]">
            Editing {formatDate(selectedDay, { day: 'numeric', month: 'short', year: 'numeric' })}
          </span>
          <button
            type="button"
            aria-label="Next day"
            onClick={() => onSelectDay(addDays(selectedDay, 1))}
            className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-[var(--accent-soft)]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Daily Random Quranic Quote / Reminder — AT THE TOP as requested */}
      <section className="card p-4">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="text-[12px] font-semibold uppercase tracking-wider text-[var(--gold)]">
            Daily reminder · {dailyNote.theme}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Save reminder"
              onClick={async () => {
                await onSaveQuote({
                  ref_key: dailyNote.key,
                  kind: dailyNote.kind,
                  arabic: dailyNote.arabic,
                  text: dailyNote.text,
                  source: dailyNote.source,
                });
                setNoteSaved(true);
                window.setTimeout(() => setNoteSaved(false), 1800);
              }}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--text-muted)] hover:border-[var(--accent)]"
              style={noteSaved ? { color: 'var(--gold)', borderColor: 'var(--gold)' } : undefined}
            >
              <Bookmark className="h-3.5 w-3.5" fill={noteSaved ? 'currentColor' : 'none'} />
            </button>
            <button
              type="button"
              aria-label="Show another quote"
              onClick={() => {
                setNoteSaved(false);
                setDailyNote(getRandomCombinedQuote(dailyNote.key));
              }}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--text-muted)] hover:border-[var(--accent)]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
        {dailyNote.arabic && (
          <p dir="rtl" className="mb-1.5 text-right text-[18px] leading-loose text-[var(--text)]">
            {dailyNote.arabic}
          </p>
        )}
        <p className="text-[14px] leading-relaxed text-[var(--text)]">“{dailyNote.text}”</p>
        <p className="mt-1.5 text-[12px] text-[var(--text-muted)]">{dailyNote.source}</p>
      </section>

      {/* Signature Day Arc Hero — hides once all 5 are completed until 4:00 AM, replaced by the Alhamdulillah card */}
      {isChecklistHiddenUntil4AM ? (
        <section
          className="card overflow-hidden border-[var(--gold)] p-5"
          style={{
            background:
              'linear-gradient(135deg, var(--gold-soft) 0%, var(--surface) 60%, var(--accent-soft) 100%)',
          }}
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--gold)]">
                Alhamdulillah · 5 of 5 Done
              </div>
              <h2 className="mt-1 font-display text-[23px] leading-snug text-[var(--text)]">
                Well done — you made it today!
              </h2>
              <p className="mt-1 text-[13px] leading-snug text-[var(--text-muted)]">
                May Allah accept all your prayers and grant every heartfelt wish.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setCompletionVerse((prev) => getRandomHeartwarmingVerse(prev.key));
                setShowAllDoneModal(true);
              }}
              aria-label="Open celebration card"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--gold)] bg-[var(--surface)] text-[var(--gold)] transition hover:opacity-85"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-3.5 rounded-[14px] border border-[var(--border)] bg-[var(--surface)]/85 px-3.5 py-3">
            <p
              dir="rtl"
              className="text-right text-[19px] leading-loose text-[var(--text)]"
              style={{ fontFamily: 'Amiri, Georgia, serif' }}
            >
              {completionVerse.arabic}
            </p>
            <p className="mt-1 text-[13px] leading-relaxed text-[var(--text)]">
              “{completionVerse.translation}”
            </p>
            <p className="mt-1 text-[11.5px] font-semibold text-[var(--gold)]">
              {completionVerse.reference}
            </p>
          </div>
          <div className="mt-3 flex items-center justify-between gap-2 text-[11.5px] text-[var(--text-muted)]">
            <span>Prayer box hidden until 4:00 AM tomorrow</span>
            <button
              type="button"
              onClick={() => setShowCompletedList(true)}
              className="font-semibold text-[var(--accent)] hover:underline"
            >
              Show prayers
            </button>
          </div>
        </section>
      ) : (
        <DayArc
          entry={entry}
          isToday={isSelectedToday}
          labelDate={formatDate(selectedDay, { day: 'numeric', month: 'short' })}
          onTogglePrayer={togglePrayer}
        />
      )}

      {/* Live 12-Hour Next Prayer Countdown Timer */}
      <section className="night-card p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-wider" style={{ color: 'var(--night-muted)' }}>
            <Clock className="h-3.5 w-3.5" />
            <span>Next Salah{nextPrayer.isTomorrow ? ' (Tomorrow)' : ''}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onTogglePrayerAlarms(!prayerAlarmsEnabled)}
              aria-label={prayerAlarmsEnabled ? 'Mute prayer alarms' : 'Enable prayer alarms'}
              className="flex h-8 w-8 items-center justify-center rounded-lg border"
              style={{
                borderColor: 'var(--night-border)',
                color: prayerAlarmsEnabled ? 'var(--gold)' : 'var(--night-muted)',
              }}
            >
              {prayerAlarmsEnabled ? <Bell className="h-3.5 w-3.5" /> : <BellOff className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => {
                setDraftSchedule(schedule);
                setShowScheduleEditor((v) => !v);
              }}
              className="rounded-lg border px-2.5 py-1 text-[12px] font-semibold"
              style={{ borderColor: 'var(--night-border)', color: 'var(--night-text)' }}
            >
              {showScheduleEditor ? 'Close' : 'Times'}
            </button>
          </div>
        </div>

        <div className="mt-2 flex items-baseline justify-between gap-2">
          <div>
            <span className="font-display text-[26px]" style={{ color: 'var(--night-text)' }}>
              {nextPrayer.name}
            </span>
            <span className="ml-2 text-[14px]" style={{ color: 'var(--gold)' }}>
              {nextPrayer.time12h}
            </span>
          </div>
          <div
            className="font-display tabular-nums text-[22px]"
            style={{ color: 'var(--night-text)' }}
          >
            {nextPrayer.countdownLabel}
          </div>
        </div>

        {showScheduleEditor && (
          <div
            className="mt-3.5 space-y-3 border-t pt-3.5 text-[13px]"
            style={{ borderColor: 'var(--night-border)' }}
          >
            {/* Free-text city/town lookup + GPS (no preset recommendations) */}
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={city}
                  onChange={(e) => {
                    setCity(e.target.value);
                    if (scheduleMsg) setScheduleMsg(null);
                  }}
                  placeholder="City or town name"
                  className="rounded-[12px] border px-3 py-2 text-[13px] placeholder:opacity-65"
                  style={{
                    borderColor: 'var(--night-border)',
                    color: 'var(--night-text)',
                    backgroundColor: 'rgba(255,255,255,0.06)',
                  }}
                />
                <input
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  placeholder="Country"
                  className="rounded-[12px] border px-3 py-2 text-[13px]"
                  style={{
                    borderColor: 'var(--night-border)',
                    color: 'var(--night-text)',
                    backgroundColor: 'rgba(255,255,255,0.06)',
                  }}
                />
              </div>

              <button
                type="button"
                disabled={fetchingTimes}
                onClick={handleAutoFillTimes}
                className="flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-[12px] px-3 font-semibold text-[13px] transition hover:opacity-92 disabled:opacity-60"
                style={{ backgroundColor: 'var(--gold)', color: '#0F1612' }}
              >
                <MapPin className="h-3.5 w-3.5" />
                {fetchingTimes ? 'Fetching…' : 'Auto-fill times'}
              </button>

              {scheduleMsg && (
                <p
                  role="status"
                  className="rounded-[10px] bg-white/10 px-3 py-2 text-[12px]"
                  style={{ color: 'var(--gold)' }}
                >
                  {scheduleMsg}
                </p>
              )}
            </div>

            <div className="space-y-2.5">
              {PRAYERS.map((name) => {
                const key = getPrayerTimeKey(name);
                return (
                  <TimePicker12h
                    key={name}
                    label={name}
                    value={draftSchedule[key]}
                    darkSurface
                    onChange={(hhmm) =>
                      setDraftSchedule((prev) => ({ ...prev, [key]: hhmm }))
                    }
                  />
                );
              })}
            </div>

            <button
              type="button"
              onClick={async () => {
                await onSaveSchedule(draftSchedule);
                setShowScheduleEditor(false);
              }}
              className="min-h-[42px] w-full rounded-[12px] font-semibold text-[14px]"
              style={{
                backgroundColor: 'var(--night-active-bg)',
                color: 'var(--night-active-text)',
              }}
            >
              Save prayer times
            </button>
          </div>
        )}
      </section>

      {/* 2x2 Stat Tiles matching PDF */}
      <section className="grid grid-cols-2 gap-3" aria-label="Summary statistics">
        <div className="card p-4">
          <div className="flex items-center gap-2 font-display tabular-nums text-[28px] leading-none text-[var(--text)]">
            <span aria-hidden="true" className="text-[22px]">🔥</span>
            <span>{streaks.current}</span>
          </div>
          <div className="mt-1.5 text-[13px] text-[var(--text-muted)]">
            Day streak, best {streaks.best}
          </div>
        </div>

        <div className="card p-4">
          <div className="font-display tabular-nums text-[28px] leading-none text-[var(--text)]">
            {monthTahajjud}
          </div>
          <div className="mt-1.5 text-[13px] text-[var(--text-muted)]">Tahajjud this month</div>
        </div>

        <button
          type="button"
          onClick={onOpenSadqah}
          className="card p-4 text-left transition hover:border-[var(--accent)]"
        >
          <div className="font-display tabular-nums text-[28px] leading-none text-[var(--text)]">
            {formatMoney(sadqah.due, settings.currency_symbol)}
          </div>
          <div className="mt-1.5 text-[13px] text-[var(--text-muted)]">Sadqah pending</div>
        </button>

        <button
          type="button"
          onClick={onOpenSadqah}
          className="card p-4 text-left transition hover:border-[var(--accent)]"
        >
          <div className="font-display tabular-nums text-[28px] leading-none text-[var(--text)]">
            {formatMoney(sadqah.given, settings.currency_symbol)}
          </div>
          <div className="mt-1.5 text-[13px] text-[var(--text-muted)]">Sadqah given</div>
        </button>
      </section>

      {/* Prayer Checklist Card — hidden completely until 4:00 AM once all 5 are done (link is on the Alhamdulillah card) */}
      {!isChecklistHiddenUntil4AM && (
        <section className="card divide-y divide-[var(--border)] overflow-hidden">
          {isSelectedToday && allFiveDone && showCompletedList && (
            <div className="flex items-center justify-between bg-[var(--bg)] px-4 py-2 text-[12px] text-[var(--text-muted)]">
              <span>All 5 done · resets at 4:00 AM</span>
              <button
                type="button"
                onClick={() => setShowCompletedList(false)}
                className="font-semibold text-[var(--accent)]"
              >
                Hide
              </button>
            </div>
          )}
          {PRAYERS.map((name, idx) => {
          const done = !!entry.p?.[idx];
          const excused = !!entry.x;
          const time12 = format12Hour(schedule[getPrayerTimeKey(name)]);
          return (
            <button
              key={name}
              type="button"
              role="checkbox"
              aria-checked={done}
              disabled={excused}
              onClick={() => togglePrayer(idx)}
              className="flex min-h-[56px] w-full items-center justify-between px-4 py-3 text-left transition hover:bg-[var(--accent-soft)]/50 disabled:opacity-60 disabled:cursor-default"
            >
              <div className="flex items-center gap-3.5">
                <span
                  className="flex h-7 w-7 items-center justify-center rounded-full border-2 transition-colors"
                  style={
                    excused
                      ? {
                          borderColor: 'var(--border)',
                          borderStyle: 'dashed',
                          backgroundColor: 'transparent',
                          color: 'transparent',
                        }
                      : done
                      ? {
                          borderColor: 'var(--accent)',
                          backgroundColor: 'var(--accent)',
                          color: 'var(--accent-contrast)',
                        }
                      : {
                          borderColor: 'var(--accent)',
                          backgroundColor: 'transparent',
                          color: 'transparent',
                        }
                  }
                >
                  <Check className="h-4 w-4 stroke-[2.8]" />
                </span>
                <div>
                  <div className="font-semibold text-[15px] text-[var(--text)]">{name}</div>
                  <div className="text-[12px] text-[var(--text-muted)] tabular-nums">{time12}</div>
                </div>
              </div>
              <span className="text-right text-[13px] text-[var(--text-muted)]">
                {excused ? (
                  'Excused'
                ) : done ? (
                  <>
                    <span className="font-semibold text-[var(--accent)]">Done</span>
                    {entry.pt?.[idx] && (
                      <span className="block text-[11px] tabular-nums opacity-80">
                        {format12Hour(entry.pt[idx])}
                      </span>
                    )}
                  </>
                ) : (
                  'Not yet'
                )}
              </span>
            </button>
          );
        })}
      </section>
      )}

      {/* Deep Forest Night Card: Tahajjud */}
      <section className="night-card p-4">
        <h2 className="font-display text-[20px] leading-snug" style={{ color: 'var(--night-text)' }}>
          Tahajjud
        </h2>
        <p className="mt-0.5 text-[13px]" style={{ color: 'var(--night-muted)' }}>
          Your own goal, apart from the five prayers.
        </p>

        <div className="mt-3.5 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => setTahajjud(true)}
            className="min-h-[48px] rounded-[14px] border font-semibold text-[15px] transition-colors"
            style={
              entry.t === true
                ? {
                    backgroundColor: 'var(--night-active-bg)',
                    borderColor: 'var(--night-active-bg)',
                    color: 'var(--night-active-text)',
                  }
                : {
                    backgroundColor: 'transparent',
                    borderColor: 'var(--night-border)',
                    color: 'var(--night-text)',
                  }
            }
          >
            I prayed it
          </button>
          <button
            type="button"
            onClick={() => setTahajjud(false)}
            className="min-h-[48px] rounded-[14px] border font-semibold text-[15px] transition-colors"
            style={
              entry.t === false
                ? {
                    backgroundColor: 'var(--night-active-bg)',
                    borderColor: 'var(--night-active-bg)',
                    color: 'var(--night-active-text)',
                  }
                : {
                    backgroundColor: 'transparent',
                    borderColor: 'var(--night-border)',
                    color: 'var(--night-text)',
                  }
            }
          >
            Not last night
          </button>
        </div>
      </section>

      {/* Our Favorite Duas — Faizan & Mehnaz */}
      <section
        className="card overflow-hidden p-4"
        style={{
          background:
            'linear-gradient(155deg, var(--surface) 0%, var(--gold-soft) 55%, var(--accent-soft) 100%)',
          borderColor: 'var(--border)',
        }}
        aria-label="Our Favorite Duas"
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--gold)]">
              Always in our hearts
            </div>
            <h2 className="font-display text-[20px] leading-tight text-[var(--text)]">
              Our Favorite Duas
            </h2>
          </div>
          <span className="rounded-full border border-[var(--border)] bg-[var(--surface)]/80 px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-muted)]">
            Faizan &amp; Mehnaz
          </span>
        </div>

        <div className="space-y-2.5">
          {/* Faizan's favorite dua (Surah Ali Imran 3:173) */}
          <div className="rounded-[16px] border border-[var(--gold)]/35 bg-[var(--surface)]/90 p-3.5">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span
                className="rounded-full px-2.5 py-0.5 text-[10.5px] font-bold uppercase tracking-wider"
                style={{ backgroundColor: 'var(--gold-soft)', color: 'var(--gold)' }}
              >
                Faizan
              </span>
              <span className="text-[11px] text-[var(--text-muted)]">Ali Imran · 3:173</span>
            </div>
            <p
              dir="rtl"
              className="text-right text-[21px] leading-loose text-[var(--text)]"
              style={{ fontFamily: 'Amiri, Georgia, serif' }}
            >
              حَسْبُنَا اللَّهُ وَنِعْمَ الْوَكِيلُ
            </p>
            <p className="mt-1 text-[13px] font-semibold italic text-[var(--accent)]">
              Hasbunallahu wa ni&apos;mal wakeel
            </p>
            <p className="mt-0.5 text-[12px] leading-snug text-[var(--text-muted)]">
              “Sufficient for us is Allah, and He is the best Disposer of affairs.”
            </p>
          </div>

          {/* Mehnaz's favorite dua (Surah Al-Qamar 54:10) */}
          <div className="rounded-[16px] border border-[var(--accent)]/35 bg-[var(--surface)]/90 p-3.5">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span
                className="rounded-full px-2.5 py-0.5 text-[10.5px] font-bold uppercase tracking-wider"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
              >
                Mehnaz
              </span>
              <span className="text-[11px] text-[var(--text-muted)]">Al-Qamar · 54:10</span>
            </div>
            <p
              dir="rtl"
              className="text-right text-[21px] leading-loose text-[var(--text)]"
              style={{ fontFamily: 'Amiri, Georgia, serif' }}
            >
              رَبِّ إِنِّي مَغْلُوبٌ فَانْتَصِرْ
            </p>
            <p className="mt-1 text-[13px] font-semibold italic text-[var(--accent)]">
              Rabbi inni maghlubun fantasir
            </p>
            <p className="mt-0.5 text-[12px] leading-snug text-[var(--text-muted)]">
              “My Lord, indeed I am overpowered, so help me.”
            </p>
          </div>
        </div>
      </section>

      {/* Excused / Period Day Pointer */}
      <button
        type="button"
        onClick={toggleExcused}
        className="btn-outline w-full px-4"
        style={
          entry.x
            ? {
                borderColor: 'var(--gold)',
                backgroundColor: 'var(--gold-soft)',
                color: 'var(--text)',
              }
            : undefined
        }
      >
        {entry.x
          ? `Excused ${isSelectedToday ? 'today' : 'this day'} (Period / exempt)`
          : `Mark ${isSelectedToday ? 'today' : 'this day'} as excused`}
      </button>

      <div className="rounded-[16px] border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-[13px] text-[var(--text-muted)]">
        <div className="flex items-start justify-between gap-2">
          <p className="leading-snug">
            <strong className="text-[var(--text)]">Periods &amp; excused days:</strong> Women cannot
            pray Salah during menstruation. Excused days keep your streak safe and carry no Sadqah
            charge.
          </p>
          <button
            type="button"
            onClick={() => {
              setRangeStart(addDays(selectedDay, -4));
              setRangeEnd(selectedDay);
              setShowPeriodRange((v) => !v);
            }}
            aria-label="Mark multiple period days"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--text)] hover:border-[var(--accent)]"
          >
            <CalendarRange className="h-4 w-4" />
          </button>
        </div>

        {rangeSavedMsg && (
          <p className="mt-2 font-semibold text-[var(--accent)]">{rangeSavedMsg}</p>
        )}

        {showPeriodRange && (
          <div className="mt-3 space-y-2.5 border-t border-[var(--border)] pt-3">
            <div className="grid grid-cols-2 gap-2">
              <label className="block text-[12px]">
                <span className="font-semibold text-[var(--text)]">Start date</span>
                <input
                  type="date"
                  max={today}
                  value={rangeStart}
                  onChange={(e) => setRangeStart(e.target.value)}
                  className="field mt-1 text-[13px] py-2"
                />
              </label>
              <label className="block text-[12px]">
                <span className="font-semibold text-[var(--text)]">End date</span>
                <input
                  type="date"
                  max={today}
                  value={rangeEnd}
                  onChange={(e) => setRangeEnd(e.target.value)}
                  className="field mt-1 text-[13px] py-2"
                />
              </label>
            </div>
            <button
              type="button"
              onClick={applyPeriodRange}
              className="btn-primary w-full text-[14px]"
            >
              Mark range as excused
            </button>
          </div>
        )}
      </div>

      {/* Daily Plan & Alarms Section */}
      <section className="card p-4">
        <div className="flex items-center justify-between gap-2 mb-2">
          <div>
            <h2 className="font-display text-[20px] text-[var(--text)]">Daily plan &amp; alarms</h2>
            <p className="text-[12px] text-[var(--text-muted)]">
              Add Nafl prayers, Quran, or work notes with a 12-hour alarm.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowPlanForm((v) => !v)}
            className="flex h-9 items-center gap-1 rounded-[12px] border border-[var(--accent)] px-3 text-[13px] font-semibold text-[var(--accent)]"
          >
            <Plus className="h-4 w-4" />
            Add
          </button>
        </div>

        {showPlanForm && (
          <form
            onSubmit={handlePlanSubmit}
            className="mb-3 space-y-2.5 rounded-[14px] border border-[var(--border)] bg-[var(--bg)] p-3"
          >
            <input
              value={planTitle}
              onChange={(e) => setPlanTitle(e.target.value)}
              required
              placeholder="e.g., Duha prayer, Read 2 pages, Finish task…"
              className="field text-[14px]"
            />
            <div className="grid grid-cols-4 gap-1.5">
              {(Object.entries(PLAN_CATEGORY_LABEL) as Array<[PlanCategory, string]>).map(([k, v]) => {
                const active = planCategory === k;
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setPlanCategory(k)}
                    className="min-h-[36px] rounded-[10px] border px-1.5 text-[11.5px] font-semibold transition"
                    style={
                      active
                        ? {
                            backgroundColor: 'var(--accent)',
                            borderColor: 'var(--accent)',
                            color: 'var(--accent-contrast)',
                          }
                        : {
                            backgroundColor: 'var(--surface)',
                            borderColor: 'var(--border)',
                            color: 'var(--text-muted)',
                          }
                    }
                  >
                    {k === 'prayer' ? 'Prayer' : v}
                  </button>
                );
              })}
            </div>
            <TimePicker12h
              label="Alarm time (12-hour AM / PM)"
              value={planTime}
              onChange={setPlanTime}
              allowClear
            />
            <label className="flex items-center justify-between text-[13px] text-[var(--text-muted)]">
              <span>
                Ring alarm{planTime ? ` at ${format12Hour(planTime)}` : ' (pick a time)'}
              </span>
              <input
                type="checkbox"
                checked={planAlarm}
                onChange={(e) => setPlanAlarm(e.target.checked)}
                className="h-4 w-4 rounded accent-[var(--accent)]"
              />
            </label>
            {planError && (
              <p className="text-[12px]" style={{ color: 'var(--danger)' }}>
                {planError}
              </p>
            )}
            <button type="submit" className="btn-primary w-full text-[14px]">
              Save to today’s plan
            </button>
          </form>
        )}

        {/* Scalable progress & category filter when list grows */}
        {dayPlans.length > 0 && (
          <div className="mb-3 space-y-2">
            <div className="flex items-center justify-between text-[12px] text-[var(--text-muted)]">
              <span className="tabular-nums">
                {totalDonePlans} of {dayPlans.length} completed
              </span>
              <span className="tabular-nums font-semibold text-[var(--accent)]">
                {Math.round((totalDonePlans / dayPlans.length) * 100)}%
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--border)]">
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${(totalDonePlans / dayPlans.length) * 100}%`,
                  backgroundColor: 'var(--accent)',
                }}
              />
            </div>
            <div className="flex flex-wrap gap-1 pt-0.5">
              {(['all', 'prayer', 'quran', 'work', 'personal'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setPlanFilter(cat)}
                  className="rounded-full border px-2.5 py-1 text-[11px] font-semibold capitalize"
                  style={
                    planFilter === cat
                      ? {
                          backgroundColor: 'var(--accent)',
                          borderColor: 'var(--accent)',
                          color: 'var(--accent-contrast)',
                        }
                      : {
                          backgroundColor: 'var(--bg)',
                          borderColor: 'var(--border)',
                          color: 'var(--text-muted)',
                        }
                  }
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
        )}

        {dayPlans.length === 0 ? (
          <p className="py-2 text-[13px] text-[var(--text-muted)]">
            No notes or alarms yet for this day.
          </p>
        ) : (
          <div className="space-y-2">
            {pendingPlans.length > 0 && (
              <ul className="divide-y divide-[var(--border)]">
                {pendingPlans.map((plan) => (
                  <li key={plan.id} className="flex items-center justify-between gap-2 py-2.5">
                    <button
                      type="button"
                      onClick={() => void onTogglePlanDone(plan)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left"
                    >
                      <span
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2"
                        style={{ borderColor: 'var(--accent)', color: 'transparent' }}
                      >
                        <Check className="h-3.5 w-3.5 stroke-[3]" />
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-[14px] font-semibold">{plan.title}</div>
                        <div className="text-[12px] text-[var(--text-muted)]">
                          {PLAN_CATEGORY_LABEL[plan.category]}
                          {plan.alarm_time ? ` · ${format12Hour(plan.alarm_time)}` : ''}
                        </div>
                      </div>
                    </button>

                    <div className="flex shrink-0 items-center gap-1">
                      {plan.alarm_time && (
                        <button
                          type="button"
                          onClick={() => void onTogglePlanAlarm(plan)}
                          aria-label={plan.alarm_enabled ? 'Disable alarm' : 'Enable alarm'}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--accent-soft)]"
                          style={plan.alarm_enabled ? { color: 'var(--gold)' } : undefined}
                        >
                          {plan.alarm_enabled ? (
                            <Bell className="h-3.5 w-3.5" />
                          ) : (
                            <BellOff className="h-3.5 w-3.5" />
                          )}
                        </button>
                      )}
                      <button
                        type="button"
                        aria-label="Delete plan"
                        onClick={() => void onDeletePlan(plan.id)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {completedPlans.length > 0 && (
              <div className="border-t border-[var(--border)] pt-2">
                <button
                  type="button"
                  onClick={() => setShowCompletedPlans((v) => !v)}
                  className="flex w-full items-center justify-between py-1 text-[12px] font-semibold text-[var(--text-muted)]"
                >
                  <span>Completed ({completedPlans.length})</span>
                  <ChevronDown
                    className={`h-4 w-4 transition-transform ${
                      showCompletedPlans ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {showCompletedPlans && (
                  <ul className="divide-y divide-[var(--border)]">
                    {completedPlans.map((plan) => (
                      <li key={plan.id} className="flex items-center justify-between gap-2 py-2">
                        <button
                          type="button"
                          onClick={() => void onTogglePlanDone(plan)}
                          className="flex min-w-0 flex-1 items-center gap-3 text-left opacity-65"
                        >
                          <span
                            className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full"
                            style={{
                              backgroundColor: 'var(--accent)',
                              color: 'var(--accent-contrast)',
                            }}
                          >
                            <Check className="h-3 w-3 stroke-[3]" />
                          </span>
                          <span className="truncate text-[13.5px] line-through">{plan.title}</span>
                        </button>
                        <button
                          type="button"
                          aria-label="Delete plan"
                          onClick={() => void onDeletePlan(plan.id)}
                          className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--danger)]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
};

import React, { useState } from 'react';
import {
  Bell,
  BellOff,
  Bookmark,
  CalendarRange,
  Check,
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
import { getRandomCombinedQuote } from '../lib/deenContent';
import {
  fetchPrayerTimesByCity,
  format12Hour,
  getPrayerTimeKey,
  type NextPrayerInfo,
} from '../lib/times';
import { DayArc } from './DayArc';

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
  const [planTitle, setPlanTitle] = useState('');
  const [planCategory, setPlanCategory] = useState<PlanCategory>('prayer');
  const [planTime, setPlanTime] = useState('');
  const [planAlarm, setPlanAlarm] = useState(true);
  const [planError, setPlanError] = useState<string | null>(null);

  const [dailyNote, setDailyNote] = useState(() => getRandomCombinedQuote());
  const [noteSaved, setNoteSaved] = useState(false);

  const entry = getEntry(entries, selectedDay);
  const isSelectedToday = selectedDay === today;
  const currentMonth = today.slice(0, 7);
  const monthTahajjud = countTahajjudNights(
    entries,
    Object.keys(entries).filter((d) => d.startsWith(currentMonth))
  );
  const hijri = settings.show_hijri ? formatHijriDate(selectedDay) : '';
  const dayPlans = plans
    .filter((p) => p.day === selectedDay)
    .sort((a, b) => (a.alarm_time ?? '99:99').localeCompare(b.alarm_time ?? '99:99'));

  const togglePrayer = (index: number) => {
    onUpdateEntry(selectedDay, (draft) => {
      const next = draft.p ? [...draft.p] : [0, 0, 0, 0, 0];
      next[index] = next[index] ? 0 : 1;
      draft.p = next;
    });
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

  const handleFetchCityTimes = async () => {
    if (!city.trim()) return;
    setScheduleMsg(null);
    setFetchingTimes(true);
    try {
      const fetched = await fetchPrayerTimesByCity(city, country || 'India');
      setDraftSchedule(fetched);
      await onSaveSchedule(fetched);
      setScheduleMsg(`Updated 12-hour times for ${fetched.city}.`);
    } catch (e) {
      setScheduleMsg(e instanceof Error ? e.message : 'Could not fetch prayer times.');
    } finally {
      setFetchingTimes(false);
    }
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

      {/* Signature Day Arc Hero */}
      <DayArc
        entry={entry}
        isToday={isSelectedToday}
        labelDate={formatDate(selectedDay, { day: 'numeric', month: 'short' })}
        onTogglePrayer={togglePrayer}
      />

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
            {/* Optional auto-fetch by city */}
            <div className="grid grid-cols-2 gap-2">
              <input
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="City (e.g. Mumbai)"
                className="rounded-[12px] border bg-transparent px-3 py-2 text-[13px]"
                style={{ borderColor: 'var(--night-border)', color: 'var(--night-text)' }}
              />
              <input
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                placeholder="Country"
                className="rounded-[12px] border bg-transparent px-3 py-2 text-[13px]"
                style={{ borderColor: 'var(--night-border)', color: 'var(--night-text)' }}
              />
            </div>
            <button
              type="button"
              disabled={fetchingTimes || !city.trim()}
              onClick={() => void handleFetchCityTimes()}
              className="flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-[12px] border font-semibold text-[13px] disabled:opacity-50"
              style={{ borderColor: 'var(--night-border)', color: 'var(--night-text)' }}
            >
              <MapPin className="h-3.5 w-3.5" />
              {fetchingTimes ? 'Fetching times…' : 'Auto-fill prayer times by city'}
            </button>

            <div className="grid grid-cols-2 gap-2">
              {PRAYERS.map((name) => {
                const key = getPrayerTimeKey(name);
                return (
                  <label key={name} className="block">
                    <span className="text-[12px]" style={{ color: 'var(--night-muted)' }}>
                      {name} ({format12Hour(draftSchedule[key])})
                    </span>
                    <input
                      type="time"
                      value={draftSchedule[key]}
                      onChange={(e) =>
                        setDraftSchedule((prev) => ({ ...prev, [key]: e.target.value }))
                      }
                      className="mt-0.5 w-full rounded-[10px] border bg-transparent px-2.5 py-1.5 text-[13px]"
                      style={{ borderColor: 'var(--night-border)', color: 'var(--night-text)' }}
                    />
                  </label>
                );
              })}
            </div>

            {scheduleMsg && (
              <p className="text-[12px]" style={{ color: 'var(--gold)' }}>
                {scheduleMsg}
              </p>
            )}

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

      {/* Prayer Checklist Card with 12-hour AM/PM time beside each prayer */}
      <section className="card divide-y divide-[var(--border)] overflow-hidden">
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
              <span className="text-[13px] text-[var(--text-muted)]">
                {excused ? 'Excused' : done ? 'Done' : 'Not yet'}
              </span>
            </button>
          );
        })}
      </section>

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
            <label className="block">
              <span className="text-[12px] text-[var(--text-muted)]">
                Time (12-hour format{planTime ? `: ${format12Hour(planTime)}` : ''})
              </span>
              <input
                type="time"
                value={planTime}
                onChange={(e) => setPlanTime(e.target.value)}
                aria-label="Alarm time"
                className="field mt-1 text-[14px]"
              />
            </label>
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

        {dayPlans.length === 0 ? (
          <p className="py-2 text-[13px] text-[var(--text-muted)]">
            No notes or alarms yet for this day.
          </p>
        ) : (
          <ul className="divide-y divide-[var(--border)]">
            {dayPlans.map((plan) => (
              <li key={plan.id} className="flex items-center justify-between gap-2 py-2.5">
                <button
                  type="button"
                  onClick={() => void onTogglePlanDone(plan)}
                  className="flex min-w-0 flex-1 items-center gap-3 text-left"
                >
                  <span
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2"
                    style={
                      plan.completed
                        ? {
                            borderColor: 'var(--accent)',
                            backgroundColor: 'var(--accent)',
                            color: 'var(--accent-contrast)',
                          }
                        : {
                            borderColor: 'var(--accent)',
                            color: 'transparent',
                          }
                    }
                  >
                    <Check className="h-3.5 w-3.5 stroke-[3]" />
                  </span>
                  <div className="min-w-0">
                    <div
                      className={`truncate text-[14px] font-semibold ${
                        plan.completed ? 'line-through opacity-55' : ''
                      }`}
                    >
                      {plan.title}
                    </div>
                    <div className="text-[12px] text-[var(--text-muted)]">
                      {PLAN_CATEGORY_LABEL[plan.category]}
                      {plan.alarm_time ? ` · ${format12Hour(plan.alarm_time)}` : ''}
                    </div>
                  </div>
                </button>

                <div className="flex items-center gap-1 shrink-0">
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
      </section>
    </div>
  );
};

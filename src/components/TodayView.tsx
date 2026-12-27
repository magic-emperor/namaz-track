import React from 'react';
import { Check, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  PRAYERS,
  PRAYER_ARABIC,
  PRAYER_TIMES_HINT,
  type DayEntry,
  type EntriesMap,
  type SadqahSummary,
  type StreakStats,
  type UserSettings,
} from '../types';
import {
  countPrayers,
  countTahajjudNights,
  formatMoney,
  getCheerMessage,
  getEntry,
} from '../lib/calculations';
import { addDays, formatDate, formatHijriDate } from '../lib/dates';
import { WeekStrip } from './WeekStrip';

interface TodayViewProps {
  today: string;
  selectedDay: string;
  entries: EntriesMap;
  settings: UserSettings;
  streaks: StreakStats;
  sadqah: SadqahSummary;
  onSelectDay: (day: string) => void;
  onUpdateEntry: (day: string, updater: (draft: DayEntry) => void) => void;
  onOpenSadqah: () => void;
  onOpenReflect: () => void;
}

export const TodayView: React.FC<TodayViewProps> = ({
  today,
  selectedDay,
  entries,
  settings,
  streaks,
  sadqah,
  onSelectDay,
  onUpdateEntry,
  onOpenSadqah,
  onOpenReflect,
}) => {
  const entry = getEntry(entries, selectedDay);
  const isSelectedToday = selectedDay === today;
  const todayCount = countPrayers(entries, today);
  const currentMonth = today.slice(0, 7);
  const monthTahajjud = countTahajjudNights(
    entries,
    Object.keys(entries).filter((d) => d.startsWith(currentMonth))
  );
  const hijriToday = settings.show_hijri ? formatHijriDate(today) : '';
  const selectedHijri = settings.show_hijri ? formatHijriDate(selectedDay) : '';

  const togglePrayer = (index: number) => {
    onUpdateEntry(selectedDay, (draft) => {
      const next = draft.p ? [...draft.p] : [0, 0, 0, 0, 0];
      next[index] = next[index] ? 0 : 1;
      draft.p = next;
    });
  };

  const toggleExcused = (checked: boolean) => {
    onUpdateEntry(selectedDay, (draft) => {
      draft.x = checked;
    });
  };

  const setTahajjud = (value: boolean) => {
    onUpdateEntry(selectedDay, (draft) => {
      draft.t = draft.t === value ? null : value;
    });
  };

  return (
    <div className="flex flex-col gap-4 px-5 pt-4 pb-6">
      {/* Heading */}
      <div>
        <h1 className="font-display text-[26px] leading-tight text-[var(--text)]">
          {isSelectedToday
            ? 'Today'
            : formatDate(selectedDay, { weekday: 'short', day: 'numeric', month: 'short' })}
        </h1>
        <p className="mt-0.5 text-[13px] text-[var(--text-muted)]">
          {isSelectedToday
            ? formatDate(today, { weekday: 'long', day: 'numeric', month: 'long' })
            : formatDate(selectedDay, { day: 'numeric', month: 'long', year: 'numeric' })}
          {(isSelectedToday ? hijriToday : selectedHijri)
            ? ` · ${isSelectedToday ? hijriToday : selectedHijri}`
            : ''}
        </p>
      </div>

      {/* Streak Hero */}
      <section className="card px-5 py-5">
        <div className="flex items-end justify-between gap-4">
          <div>
            <span className="text-[13px] text-[var(--text-muted)]">Current streak</span>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="font-display tabular-nums text-[44px] leading-none text-[var(--text)]">
                {streaks.current}
              </span>
              <span className="text-[14px] text-[var(--text-muted)]">
                {streaks.current === 1 ? 'day' : 'days'}
              </span>
            </div>
          </div>
          <div className="text-right">
            <span className="block text-[13px] text-[var(--text-muted)]">Longest</span>
            <span className="font-display tabular-nums text-[22px] text-[var(--accent)]">
              {streaks.best}
            </span>
          </div>
        </div>
        <p className="mt-3 text-[13px] text-[var(--text-muted)]">
          {getCheerMessage(entries, streaks.current, today)}
        </p>
      </section>

      {/* Summary Row */}
      <section className="grid grid-cols-3 gap-2" aria-label="Summary">
        <div className="card px-3 py-3 text-center">
          <div className="font-display tabular-nums text-[22px] leading-none text-[var(--text)]">
            {todayCount}/5
          </div>
          <div className="mt-1 text-[12px] text-[var(--text-muted)]">Today</div>
        </div>
        <div className="card px-3 py-3 text-center">
          <div className="font-display tabular-nums text-[22px] leading-none text-[var(--text)]">
            {monthTahajjud}
          </div>
          <div className="mt-1 text-[12px] text-[var(--text-muted)]">Tahajjud</div>
        </div>
        <button
          type="button"
          onClick={onOpenSadqah}
          className="card px-3 py-3 text-center transition hover:border-[var(--accent)]"
        >
          <div
            className="font-display tabular-nums text-[22px] leading-none"
            style={{ color: sadqah.due > 0 ? 'var(--accent)' : 'var(--text)' }}
          >
            {formatMoney(sadqah.due, settings.currency_symbol)}
          </div>
          <div className="mt-1 text-[12px] text-[var(--text-muted)]">Pending</div>
        </button>
      </section>

      {/* Week Strip */}
      <section>
        <div className="mb-2 flex items-center justify-between">
          <span className="text-[13px] font-semibold text-[var(--text-muted)]">This week</span>
          <div className="flex items-center gap-1">
            {!isSelectedToday && (
              <button
                type="button"
                onClick={() => onSelectDay(today)}
                className="mr-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[12px] font-semibold text-[var(--accent)] transition hover:border-[var(--accent)]"
              >
                Today
              </button>
            )}
            <button
              type="button"
              aria-label="Previous day"
              onClick={() => onSelectDay(addDays(selectedDay, -1))}
              className="flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:border-[var(--accent)] hover:text-[var(--text)]"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              aria-label="Next day"
              disabled={isSelectedToday}
              onClick={() => onSelectDay(addDays(selectedDay, 1))}
              className="flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:border-[var(--accent)] hover:text-[var(--text)] disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
        <WeekStrip
          selectedDay={selectedDay}
          today={today}
          entries={entries}
          onSelectDay={onSelectDay}
        />
      </section>

      {/* Five Daily Prayers */}
      <section>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-display text-[20px] text-[var(--text)]">Salah</h2>
          <input
            type="date"
            value={selectedDay}
            max={today}
            onChange={(e) => onSelectDay(e.target.value)}
            aria-label="Choose a day"
            className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[12px] text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
          />
        </div>

        <div className="card divide-y divide-[var(--border)] overflow-hidden">
          {PRAYERS.map((name, idx) => {
            const done = !!entry.p?.[idx];
            return (
              <button
                key={name}
                type="button"
                role="checkbox"
                aria-checked={done}
                onClick={() => togglePrayer(idx)}
                className="flex w-full items-center justify-between px-4 py-3.5 text-left transition hover:bg-[var(--surface-muted)]/60"
              >
                <div className="flex items-center gap-3.5">
                  <span
                    className="flex h-6 w-6 items-center justify-center rounded-[8px] border transition-colors"
                    style={
                      done
                        ? {
                            backgroundColor: 'var(--accent)',
                            borderColor: 'var(--accent)',
                            color: 'var(--accent-contrast)',
                          }
                        : {
                            backgroundColor: 'transparent',
                            borderColor: 'var(--accent)',
                            color: 'transparent',
                          }
                    }
                  >
                    <Check className="h-3.5 w-3.5 stroke-[3]" />
                  </span>
                  <div>
                    <div className="font-semibold text-[15px] text-[var(--text)]">{name}</div>
                    <div className="text-[12px] text-[var(--text-muted)]">
                      {PRAYER_TIMES_HINT[name]}
                    </div>
                  </div>
                </div>
                <span className="text-[15px] text-[var(--text-muted)]" dir="rtl" aria-hidden="true">
                  {PRAYER_ARABIC[name]}
                </span>
              </button>
            );
          })}
        </div>

        <label className="mt-2.5 flex cursor-pointer items-center justify-between gap-3 rounded-[14px] border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
          <div>
            <div className="text-[14px] font-semibold text-[var(--text)]">Excused day</div>
            <div className="text-[12px] text-[var(--text-muted)]">
              Neutral for streak · no Sadqah charge
            </div>
          </div>
          <input
            type="checkbox"
            checked={!!entry.x}
            onChange={(e) => toggleExcused(e.target.checked)}
            className="h-5 w-5 rounded accent-[var(--accent)]"
          />
        </label>
      </section>

      {/* Tahajjud */}
      <section className="card p-4">
        <h2 className="font-display text-[20px] text-[var(--text)]">Tahajjud</h2>
        <p className="mt-0.5 mb-3 text-[13px] text-[var(--text-muted)]">
          For the night leading into this morning (before Fajr).
        </p>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setTahajjud(true)}
            className="min-h-[48px] rounded-[14px] border border-[var(--accent)] font-semibold text-[14px] transition-colors"
            style={
              entry.t === true
                ? { backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }
                : { backgroundColor: 'transparent', color: 'var(--text)' }
            }
          >
            I prayed it
          </button>
          <button
            type="button"
            onClick={() => setTahajjud(false)}
            className="min-h-[48px] rounded-[14px] border font-semibold text-[14px] transition-colors"
            style={
              entry.t === false
                ? {
                    backgroundColor: 'var(--danger-soft)',
                    borderColor: 'var(--danger)',
                    color: 'var(--danger)',
                  }
                : {
                    backgroundColor: 'transparent',
                    borderColor: 'var(--border)',
                    color: 'var(--text)',
                  }
            }
          >
            I missed it
          </button>
        </div>

        <p className="mt-2.5 text-[13px] text-[var(--text-muted)]">
          {entry.x
            ? 'Excused day — no Tahajjud Sadqah applies.'
            : entry.t === true
            ? 'MashaAllah. May Allah accept it.'
            : entry.t === false
            ? `That’s alright. Tonight is a new chance. (${formatMoney(settings.sadqah_rate, settings.currency_symbol)} added.)`
            : `Separate from your five prayers. Unticked nights add ${formatMoney(settings.sadqah_rate, settings.currency_symbol)} once passed.`}
        </p>
      </section>

      {/* Gentle link to Reflect */}
      <button
        type="button"
        onClick={onOpenReflect}
        className="card flex items-center justify-between px-4 py-3.5 text-left transition hover:border-[var(--accent)]"
      >
        <div>
          <div className="font-semibold text-[14px] text-[var(--text)]">
            {entry.grateful || entry.dua || entry.intention || entry.r
              ? 'Continue today’s reflection'
              : 'Write a quiet reflection'}
          </div>
          <div className="text-[12px] text-[var(--text-muted)]">
            {entry.r ? `Connection rated ${entry.r}/5` : 'Gratitude, dua & tomorrow’s intention'}
          </div>
        </div>
        <ChevronRight className="h-4 w-4 text-[var(--text-muted)]" />
      </button>
    </div>
  );
};

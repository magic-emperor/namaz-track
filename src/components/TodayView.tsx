import React, { useState } from 'react';
import { CalendarRange, Check, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  PRAYERS,
  type DayEntry,
  type EntriesMap,
  type SadqahSummary,
  type StreakStats,
  type UserSettings,
} from '../types';
import { countTahajjudNights, formatMoney, getEntry } from '../lib/calculations';
import { addDays, formatDate, formatHijriDate } from '../lib/dates';
import { DayArc } from './DayArc';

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
}) => {
  const [showPeriodRange, setShowPeriodRange] = useState(false);
  const [rangeStart, setRangeStart] = useState(selectedDay);
  const [rangeEnd, setRangeEnd] = useState(selectedDay);
  const [rangeSavedMsg, setRangeSavedMsg] = useState<string | null>(null);

  const entry = getEntry(entries, selectedDay);
  const isSelectedToday = selectedDay === today;
  const currentMonth = today.slice(0, 7);
  const monthTahajjud = countTahajjudNights(
    entries,
    Object.keys(entries).filter((d) => d.startsWith(currentMonth))
  );
  const hijri = settings.show_hijri ? formatHijriDate(selectedDay) : '';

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
    const to = (rangeStart <= rangeEnd ? rangeEnd : rangeStart) > today
      ? today
      : rangeStart <= rangeEnd
      ? rangeEnd
      : rangeStart;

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

  return (
    <div className="flex flex-col gap-3 px-5 pt-2 pb-6">
      {/* Title Block matching PDF Page 1 & 7 */}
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

      {/* Day selector when navigating history */}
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

      {/* Signature Day Arc Hero */}
      <DayArc
        entry={entry}
        isToday={isSelectedToday}
        labelDate={formatDate(selectedDay, { day: 'numeric', month: 'short' })}
        onTogglePrayer={togglePrayer}
      />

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

      {/* Prayer Checklist Card matching PDF */}
      <section className="card divide-y divide-[var(--border)] overflow-hidden">
        {PRAYERS.map((name, idx) => {
          const done = !!entry.p?.[idx];
          const excused = !!entry.x;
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
                <span className="font-semibold text-[15px] text-[var(--text)]">{name}</span>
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

        {(entry.t === true || entry.t === false || entry.x) && (
          <p className="mt-2.5 text-[13px]" style={{ color: 'var(--night-muted)' }}>
            {entry.x
              ? 'Excused day — no Tahajjud Sadqah applies.'
              : entry.t === true
              ? 'MashaAllah. May Allah accept your prayer.'
              : 'That’s alright. Tonight is a new chance.'}
          </p>
        )}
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

      {/* Respectful helper pointer for periods */}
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
    </div>
  );
};

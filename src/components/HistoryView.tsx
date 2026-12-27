import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { EntriesMap, StreakStats } from '../types';
import {
  calculatePrayerConsistency,
  countPrayers,
  countTahajjudNights,
  isExcused,
  isFullDay,
} from '../lib/calculations';
import {
  formatDate,
  formatMonthTitle,
  getLastNDays,
  getMonthDays,
  getMonthLeadingBlanks,
  parseLocalDate,
  shiftMonth,
} from '../lib/dates';

interface HistoryViewProps {
  today: string;
  selectedDay: string;
  entries: EntriesMap;
  streaks: StreakStats;
  onSelectDayAndEdit: (day: string) => void;
}

const WEEKDAY_LABELS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export const HistoryView: React.FC<HistoryViewProps> = ({
  today,
  selectedDay,
  entries,
  streaks,
  onSelectDayAndEdit,
}) => {
  const [month, setMonth] = useState<string>(() => today.slice(0, 7));
  const currentMonth = today.slice(0, 7);

  const monthDays = useMemo(() => getMonthDays(month), [month]);
  const leadingBlanks = useMemo(() => getMonthLeadingBlanks(month), [month]);
  const last7Days = useMemo(() => getLastNDays(today, 7), [today]);

  const monthPrayers = useMemo(
    () => monthDays.reduce((sum, d) => sum + countPrayers(entries, d), 0),
    [entries, monthDays]
  );
  const monthTahajjud = useMemo(
    () => countTahajjudNights(entries, monthDays),
    [entries, monthDays]
  );
  const monthFullDays = useMemo(
    () => monthDays.filter((d) => isFullDay(entries, d)).length,
    [entries, monthDays]
  );
  const consistency = useMemo(
    () => calculatePrayerConsistency(entries, monthDays, today),
    [entries, monthDays, today]
  );

  const cellStyle = (day: string): React.CSSProperties => {
    if (day > today) {
      return { backgroundColor: 'transparent', borderColor: 'transparent', opacity: 0.3 };
    }
    if (isExcused(entries, day)) {
      return {
        backgroundColor: 'var(--surface-muted)',
        borderColor: 'var(--border)',
        borderStyle: 'dashed',
        color: 'var(--text-muted)',
      };
    }
    const c = countPrayers(entries, day);
    if (c === 0) return { backgroundColor: 'var(--bg)', borderColor: 'var(--border)' };
    if (c === 5) {
      return {
        backgroundColor: 'var(--accent)',
        borderColor: 'var(--accent)',
        color: 'var(--accent-contrast)',
      };
    }
    const alpha = c === 1 ? 0.2 : c === 2 ? 0.38 : c === 3 ? 0.56 : 0.76;
    return {
      backgroundColor: `color-mix(in srgb, var(--accent) ${Math.round(alpha * 100)}%, transparent)`,
      borderColor: 'var(--accent)',
      color: c >= 4 ? 'var(--accent-contrast)' : 'var(--text)',
    };
  };

  return (
    <div className="flex flex-col gap-4 px-5 pt-4 pb-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-[26px] leading-tight text-[var(--text)]">Progress</h1>
          <span className="text-[13px] text-[var(--text-muted)]">{formatMonthTitle(month)}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Previous month"
            onClick={() => setMonth((m) => shiftMonth(m, -1))}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:border-[var(--accent)] hover:text-[var(--text)]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Next month"
            disabled={month >= currentMonth}
            onClick={() => setMonth((m) => shiftMonth(m, 1))}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:border-[var(--accent)] hover:text-[var(--text)] disabled:opacity-30 disabled:cursor-not-allowed"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Stats Grid */}
      <section className="grid grid-cols-2 gap-2.5">
        <div className="card p-3.5">
          <div className="font-display tabular-nums text-[28px] leading-none text-[var(--text)]">
            {monthPrayers}
          </div>
          <div className="mt-1 text-[13px] text-[var(--text-muted)]">Prayers</div>
        </div>
        <div className="card p-3.5">
          <div className="font-display tabular-nums text-[28px] leading-none text-[var(--text)]">
            {monthTahajjud}
          </div>
          <div className="mt-1 text-[13px] text-[var(--text-muted)]">Tahajjud nights</div>
        </div>
        <div className="card p-3.5">
          <div className="font-display tabular-nums text-[28px] leading-none text-[var(--text)]">
            {monthFullDays}
          </div>
          <div className="mt-1 text-[13px] text-[var(--text-muted)]">Full days</div>
        </div>
        <div className="card p-3.5">
          <div className="font-display tabular-nums text-[28px] leading-none text-[var(--accent)]">
            {streaks.best}
          </div>
          <div className="mt-1 text-[13px] text-[var(--text-muted)]">Longest streak</div>
        </div>
      </section>

      {/* Heatmap Calendar */}
      <section className="card p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-[20px] text-[var(--text)]">Calendar</h2>
          <span className="text-[12px] text-[var(--text-muted)]">Tap a day to edit</span>
        </div>

        <div className="grid grid-cols-7 gap-1.5 mb-1.5">
          {WEEKDAY_LABELS.map((w, i) => (
            <div
              key={`${w}-${i}`}
              className="text-center text-[11px] font-semibold text-[var(--text-muted)]"
            >
              {w}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {Array.from({ length: leadingBlanks }).map((_, i) => (
            <div key={`blank-${i}`} aria-hidden="true" />
          ))}
          {monthDays.map((day) => {
            const future = day > today;
            const c = countPrayers(entries, day);
            const excused = isExcused(entries, day);
            const hasTahajjud = entries[day]?.t === true;
            const isSelected = day === selectedDay;

            return (
              <button
                key={day}
                type="button"
                disabled={future}
                onClick={() => onSelectDayAndEdit(day)}
                title={`${day}: ${excused ? 'Excused' : `${c}/5 prayers`}${hasTahajjud ? ' · Tahajjud' : ''}`}
                style={cellStyle(day)}
                className={`relative flex aspect-square flex-col items-center justify-center rounded-[10px] border text-[12px] font-semibold tabular-nums transition ${
                  isSelected ? 'ring-2 ring-[var(--text)] ring-offset-1 ring-offset-[var(--surface)]' : ''
                } ${future ? 'cursor-not-allowed' : 'hover:opacity-90'}`}
              >
                <span>{parseLocalDate(day).getDate()}</span>
                {hasTahajjud && !future && (
                  <span
                    aria-hidden="true"
                    className="mt-0.5 h-1 w-1 rounded-full"
                    style={{
                      backgroundColor: c >= 4 ? 'var(--accent-contrast)' : 'var(--gold)',
                    }}
                  />
                )}
              </button>
            );
          })}
        </div>

        <div className="mt-3 flex items-center justify-between text-[11px] text-[var(--text-muted)]">
          <div className="flex items-center gap-1.5">
            <span>0</span>
            <span className="h-3 w-3 rounded border border-[var(--border)] bg-[var(--bg)]" />
            <span
              className="h-3 w-3 rounded border border-[var(--accent)]"
              style={{ backgroundColor: 'color-mix(in srgb, var(--accent) 40%, transparent)' }}
            />
            <span
              className="h-3 w-3 rounded border border-[var(--accent)]"
              style={{ backgroundColor: 'var(--accent)' }}
            />
            <span>5/5</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: 'var(--gold)' }} />
            <span>Tahajjud</span>
          </div>
        </div>
      </section>

      {/* Per-prayer consistency */}
      <section className="card p-4">
        <h2 className="font-display text-[20px] text-[var(--text)] mb-3">Consistency</h2>
        <div className="space-y-3">
          {consistency.map((item) => (
            <div key={item.name}>
              <div className="flex items-center justify-between text-[13px] mb-1">
                <span className="font-semibold text-[var(--text)]">{item.name}</span>
                <span className="tabular-nums text-[var(--text-muted)]">
                  {item.count}/{item.totalEligibleDays} ({item.percent}%)
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--surface-muted)]">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{ width: `${item.percent}%`, backgroundColor: 'var(--accent)' }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Last 7 days & month trend */}
      <section className="card p-4 space-y-5">
        <div>
          <h2 className="font-display text-[20px] text-[var(--text)] mb-2.5">Last 7 days</h2>
          <div className="flex h-24 items-end gap-2">
            {last7Days.map((day) => {
              const c = countPrayers(entries, day);
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => onSelectDayAndEdit(day)}
                  title={`${day}: ${c} of 5`}
                  className="flex flex-1 flex-col items-center gap-1 h-full justify-end"
                >
                  <div className="relative flex w-full flex-1 items-end overflow-hidden rounded-t-[8px] bg-[var(--bg)]">
                    <div
                      className="w-full rounded-t-[8px] transition-all duration-300"
                      style={{
                        height: `${c === 0 ? 4 : c * 20}%`,
                        backgroundColor: isExcused(entries, day)
                          ? 'var(--border)'
                          : 'var(--accent)',
                        opacity: c === 5 ? 1 : c > 0 ? 0.65 : 0.3,
                      }}
                    />
                  </div>
                  <span className="text-[11px] font-semibold text-[var(--text-muted)]">
                    {formatDate(day, { weekday: 'narrow' })}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <h2 className="font-display text-[20px] text-[var(--text)] mb-2.5">This month</h2>
          <div className="flex h-20 items-end gap-[2px]">
            {monthDays.map((day) => {
              const future = day > today;
              const c = countPrayers(entries, day);
              return (
                <button
                  key={day}
                  type="button"
                  disabled={future}
                  onClick={() => onSelectDayAndEdit(day)}
                  title={`${day}: ${c} of 5`}
                  className="flex-1 rounded-t-sm transition disabled:opacity-20"
                  style={{
                    height: `${future ? 8 : Math.max(6, c * 20)}%`,
                    backgroundColor: c > 0 ? 'var(--accent)' : 'var(--border)',
                    opacity: c === 5 ? 1 : c > 0 ? 0.62 : 0.5,
                  }}
                />
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
};

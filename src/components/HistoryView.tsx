import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Edit3 } from 'lucide-react';
import { PRAYERS, type EntriesMap, type StreakStats } from '../types';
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
  getWeekDays,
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

const WEEKDAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export const HistoryView: React.FC<HistoryViewProps> = ({
  today,
  selectedDay,
  entries,
  streaks,
  onSelectDayAndEdit,
}) => {
  const [month, setMonth] = useState<string>(() => today.slice(0, 7));
  const [previewDay, setPreviewDay] = useState<string>(selectedDay || today);
  const currentMonth = today.slice(0, 7);

  const monthDays = useMemo(() => getMonthDays(month), [month]);
  const leadingBlanks = useMemo(() => getMonthLeadingBlanks(month), [month]);
  const weekDays = useMemo(() => getWeekDays(today), [today]);
  const last7Days = useMemo(() => getLastNDays(today, 7), [today]);

  const monthPrayers = useMemo(
    () => monthDays.reduce((sum, d) => sum + countPrayers(entries, d), 0),
    [entries, monthDays]
  );
  const eligibleDays = useMemo(
    () => monthDays.filter((d) => d <= today && !isExcused(entries, d)),
    [entries, monthDays, today]
  );
  const monthCompletionPct = useMemo(() => {
    const possible = eligibleDays.length * 5;
    return possible > 0 ? Math.round((monthPrayers / possible) * 100) : 0;
  }, [eligibleDays.length, monthPrayers]);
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

  const previewCount = countPrayers(entries, previewDay);
  const previewExcused = isExcused(entries, previewDay);

  return (
    <div className="flex flex-col gap-3 px-5 pt-2 pb-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="font-display text-[26px] leading-tight text-[var(--text)]">Progress</h1>
          <span className="text-[13px] text-[var(--text-muted)]">{formatMonthTitle(month)}</span>
        </div>
        <div className="mt-1 flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Previous month"
            onClick={() => setMonth((m) => shiftMonth(m, -1))}
            className="flex h-9 w-9 items-center justify-center rounded-[12px] border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:border-[var(--accent)] hover:text-[var(--text)]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Next month"
            disabled={month >= currentMonth}
            onClick={() => setMonth((m) => shiftMonth(m, 1))}
            className="flex h-9 w-9 items-center justify-center rounded-[12px] border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:border-[var(--accent)] hover:text-[var(--text)] disabled:opacity-30 disabled:cursor-not-allowed"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Monthly Completion Hero Card */}
      <section className="night-card p-5">
        <div className="flex items-baseline justify-between">
          <div>
            <div
              className="text-[11px] font-semibold uppercase tracking-wider"
              style={{ color: 'var(--night-muted)' }}
            >
              Monthly consistency
            </div>
            <div
              className="font-display tabular-nums text-[44px] leading-tight"
              style={{ color: 'var(--night-text)' }}
            >
              {monthCompletionPct}%
            </div>
          </div>
          <div className="text-right">
            <div
              className="font-display tabular-nums text-[22px]"
              style={{ color: 'var(--gold)' }}
            >
              {streaks.current}d
            </div>
            <div className="text-[12px]" style={{ color: 'var(--night-muted)' }}>
              Active streak
            </div>
          </div>
        </div>
        <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{ width: `${monthCompletionPct}%`, backgroundColor: 'var(--gold)' }}
          />
        </div>
        <p className="mt-2 text-[12px]" style={{ color: 'var(--night-muted)' }}>
          {monthPrayers} of {eligibleDays.length * 5} prayers completed (excused days excluded)
        </p>
      </section>

      {/* Clear 2x2 Stat Tiles */}
      <section className="grid grid-cols-2 gap-3">
        <div className="card p-4">
          <div className="font-display tabular-nums text-[28px] leading-none text-[var(--text)]">
            {monthFullDays}
          </div>
          <div className="mt-1.5 text-[13px] font-semibold text-[var(--text)]">Full days</div>
          <div className="text-[11px] text-[var(--text-muted)]">Days with all 5 prayers</div>
        </div>
        <div className="card p-4">
          <div className="font-display tabular-nums text-[28px] leading-none text-[var(--text)]">
            {streaks.best}
          </div>
          <div className="mt-1.5 text-[13px] font-semibold text-[var(--text)]">Longest streak</div>
          <div className="text-[11px] text-[var(--text-muted)]">Best run of 5/5 days</div>
        </div>
        <div className="card p-4">
          <div className="font-display tabular-nums text-[28px] leading-none text-[var(--text)]">
            {monthTahajjud}
          </div>
          <div className="mt-1.5 text-[13px] font-semibold text-[var(--text)]">Tahajjud</div>
          <div className="text-[11px] text-[var(--text-muted)]">Nights prayed this month</div>
        </div>
        <div className="card p-4">
          <div className="font-display tabular-nums text-[28px] leading-none text-[var(--text)]">
            {monthPrayers}
          </div>
          <div className="mt-1.5 text-[13px] font-semibold text-[var(--text)]">Prayers done</div>
          <div className="text-[11px] text-[var(--text-muted)]">Total in {formatMonthTitle(month).split(' ')[0]}</div>
        </div>
      </section>

      {/* Full Days Calendar + Preview strip */}
      <section className="card p-4">
        <div className="mb-2.5 flex items-center justify-between">
          <h2 className="font-display text-[20px] text-[var(--text)]">Calendar</h2>
          <span className="text-[12px] text-[var(--text-muted)]">Tap any day</span>
        </div>

        <div className="mb-1.5 grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold text-[var(--text-muted)]">
          {WEEKDAY_LETTERS.map((w, i) => (
            <div key={`${w}-${i}`}>{w}</div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {Array.from({ length: leadingBlanks }).map((_, i) => (
            <div key={`blank-${i}`} aria-hidden="true" />
          ))}
          {monthDays.map((day) => {
            const future = day > today;
            const full = isFullDay(entries, day);
            const excused = isExcused(entries, day);
            const isToday = day === today;
            const isPicked = day === previewDay;

            return (
              <button
                key={day}
                type="button"
                disabled={future}
                onClick={() => setPreviewDay(day)}
                className="flex aspect-square items-center justify-center rounded-[12px] text-[13px] font-semibold tabular-nums transition disabled:opacity-35 disabled:cursor-not-allowed"
                style={
                  full
                    ? {
                        backgroundColor: 'var(--accent)',
                        color: 'var(--accent-contrast)',
                        border: isPicked ? '2px solid var(--gold)' : '1px solid var(--accent)',
                      }
                    : excused
                    ? {
                        backgroundColor: 'var(--gold-soft)',
                        color: 'var(--text)',
                        border: '1.5px dashed var(--gold)',
                      }
                    : isPicked || isToday
                    ? {
                        backgroundColor: 'var(--surface)',
                        color: 'var(--text)',
                        border: '2px solid var(--gold)',
                      }
                    : {
                        backgroundColor: 'var(--bg)',
                        color: 'var(--text)',
                        border: '1px solid var(--border)',
                      }
                }
              >
                {parseLocalDate(day).getDate()}
              </button>
            );
          })}
        </div>

        {/* Selected day preview card */}
        <div className="mt-3.5 flex items-center justify-between rounded-[14px] border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5">
          <div>
            <div className="text-[13px] font-semibold text-[var(--text)]">
              {formatDate(previewDay, { weekday: 'short', day: 'numeric', month: 'short' })}
            </div>
            <div className="text-[12px] text-[var(--text-muted)]">
              {previewExcused
                ? 'Excused day (Period / exempt)'
                : `${previewCount} of 5 prayers completed`}
            </div>
          </div>
          <button
            type="button"
            onClick={() => onSelectDayAndEdit(previewDay)}
            className="inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--accent)] px-3 py-1.5 text-[12px] font-semibold text-[var(--accent)]"
          >
            <Edit3 className="h-3.5 w-3.5" />
            Edit
          </button>
        </div>
      </section>

      {/* Per-prayer breakdown */}
      <section className="card p-4">
        <h2 className="font-display text-[20px] text-[var(--text)] mb-3">Each Salah</h2>
        <div className="space-y-2.5">
          {consistency.map((item) => (
            <div key={item.name}>
              <div className="mb-1 flex items-center justify-between text-[13px]">
                <span className="font-semibold text-[var(--text)]">{item.name}</span>
                <span className="tabular-nums text-[var(--text-muted)]">
                  {item.count}/{item.totalEligibleDays} ({item.percent}%)
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--border)]">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${item.percent}%`,
                    backgroundColor: item.percent >= 80 ? 'var(--gold)' : 'var(--accent)',
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* This Week Dot Matrix */}
      <section className="card p-4">
        <h2 className="font-display text-[20px] text-[var(--text)] mb-3">This week</h2>
        <div className="grid grid-cols-7 gap-2 text-center">
          {weekDays.map((day, colIdx) => {
            const excused = isExcused(entries, day);
            const future = day > today;
            return (
              <button
                key={day}
                type="button"
                disabled={future}
                onClick={() => onSelectDayAndEdit(day)}
                className="flex flex-col items-center gap-2 rounded-[10px] py-1 disabled:cursor-default"
              >
                <span className="text-[12px] font-medium text-[var(--text-muted)]">
                  {WEEKDAY_LETTERS[colIdx]}
                </span>
                <div className="flex flex-col gap-2">
                  {PRAYERS.map((name, pIdx) => {
                    const done = !!entries[day]?.p?.[pIdx];
                    return (
                      <span
                        key={name}
                        className="block h-[14px] w-[14px] rounded-full"
                        style={
                          done && !excused
                            ? { backgroundColor: 'var(--gold)', border: '1.5px solid var(--gold)' }
                            : future || excused
                            ? { backgroundColor: 'transparent', border: '1.5px dashed var(--border)' }
                            : {
                                backgroundColor: 'transparent',
                                border: '1.8px solid var(--text-muted)',
                              }
                        }
                      />
                    );
                  })}
                </div>
              </button>
            );
          })}
        </div>
        <p className="mt-3 text-[12px] text-[var(--text-muted)]">
          Rows are Fajr to Isha. Filled gold: prayed · Ring: missed · Dashed: upcoming/excused.
        </p>
      </section>

      {/* Prayers per day Bar Chart with labels & counts */}
      <section className="card p-4">
        <h2 className="font-display text-[20px] text-[var(--text)] mb-3">Last 7 days</h2>
        <div className="flex h-[112px] items-end gap-2">
          {last7Days.map((day) => {
            const c = countPrayers(entries, day);
            const excused = isExcused(entries, day);
            return (
              <button
                key={day}
                type="button"
                onClick={() => onSelectDayAndEdit(day)}
                className="flex h-full flex-1 flex-col items-center justify-end gap-1"
              >
                <span className="text-[11px] font-semibold tabular-nums text-[var(--text-muted)]">
                  {excused ? '—' : c}
                </span>
                <div className="relative flex w-full flex-1 items-end overflow-hidden rounded-t-[8px] bg-[var(--bg)]">
                  <div
                    className="w-full rounded-t-[8px] transition-all duration-300"
                    style={{
                      height: `${excused ? 20 : Math.max(8, c * 20)}%`,
                      backgroundColor:
                        excused
                          ? 'var(--border)'
                          : c === 5
                          ? 'var(--gold)'
                          : 'var(--accent)',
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
      </section>
    </div>
  );
};

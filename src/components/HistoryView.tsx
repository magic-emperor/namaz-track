import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { PRAYERS, type EntriesMap, type StreakStats } from '../types';
import { countPrayers, countTahajjudNights, isExcused, isFullDay } from '../lib/calculations';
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
  const currentMonth = today.slice(0, 7);

  const monthDays = useMemo(() => getMonthDays(month), [month]);
  const leadingBlanks = useMemo(() => getMonthLeadingBlanks(month), [month]);
  const weekDays = useMemo(() => getWeekDays(today), [today]);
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

  return (
    <div className="flex flex-col gap-3 px-5 pt-2 pb-6">
      {/* Header matching PDF Pages 2 & 8 */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="font-display text-[26px] leading-tight text-[var(--text)]">Progress</h1>
          <span className="text-[13px] text-[var(--text-muted)]">{formatMonthTitle(month)}</span>
        </div>
        <div className="flex items-center gap-1.5 mt-1">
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

      {/* 2x2 Stats Grid matching PDF */}
      <section className="grid grid-cols-2 gap-3">
        <div className="card p-4">
          <div className="font-display tabular-nums text-[28px] leading-none text-[var(--text)]">
            {monthPrayers}
          </div>
          <div className="mt-1.5 text-[13px] text-[var(--text-muted)]">Prayers completed</div>
        </div>
        <div className="card p-4">
          <div className="font-display tabular-nums text-[28px] leading-none text-[var(--text)]">
            {monthTahajjud}
          </div>
          <div className="mt-1.5 text-[13px] text-[var(--text-muted)]">Tahajjud nights</div>
        </div>
        <div className="card p-4">
          <div className="font-display tabular-nums text-[28px] leading-none text-[var(--text)]">
            {monthFullDays}
          </div>
          <div className="mt-1.5 text-[13px] text-[var(--text-muted)]">Full days</div>
        </div>
        <div className="card p-4">
          <div className="font-display tabular-nums text-[28px] leading-none text-[var(--text)]">
            {streaks.best}
          </div>
          <div className="mt-1.5 text-[13px] text-[var(--text-muted)]">Longest streak</div>
        </div>
      </section>

      {/* This Week Dot Matrix (Fajr → Isha × M–S) matching PDF */}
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
                aria-label={`${formatDate(day, { weekday: 'long', day: 'numeric', month: 'short' })}`}
                className="flex flex-col items-center gap-2 rounded-[10px] py-1 disabled:cursor-default"
              >
                <span className="text-[12px] font-medium text-[var(--text-muted)]">
                  {WEEKDAY_LETTERS[colIdx]}
                </span>
                <div className="flex flex-col gap-2">
                  {PRAYERS.map((name, pIdx) => {
                    const done = !!entries[day]?.p?.[pIdx];
                    const isFutureSlot = future;

                    return (
                      <span
                        key={name}
                        title={`${day} ${name}: ${excused ? 'Excused' : isFutureSlot ? 'Upcoming' : done ? 'Prayed' : 'Missed'}`}
                        className="block h-[14px] w-[14px] rounded-full"
                        style={
                          done && !excused
                            ? {
                                backgroundColor: 'var(--gold)',
                                border: '1.5px solid var(--gold)',
                              }
                            : isFutureSlot || excused
                            ? {
                                backgroundColor: 'transparent',
                                border: '1.5px dashed var(--border)',
                              }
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
        <p className="mt-3.5 text-[13px] text-[var(--text-muted)] leading-snug">
          Rows are Fajr to Isha. Filled: prayed. Ring: missed. Dashed: still to come or excused.
        </p>
      </section>

      {/* Full Days Calendar matching PDF */}
      <section className="card p-4">
        <div className="grid grid-cols-7 gap-1.5">
          {Array.from({ length: leadingBlanks }).map((_, i) => (
            <div key={`blank-${i}`} aria-hidden="true" />
          ))}
          {monthDays.map((day) => {
            const future = day > today;
            const full = isFullDay(entries, day);
            const excused = isExcused(entries, day);
            const isToday = day === today;
            const isSelected = day === selectedDay;

            return (
              <button
                key={day}
                type="button"
                disabled={future}
                onClick={() => onSelectDayAndEdit(day)}
                title={`${day}: ${excused ? 'Excused' : `${countPrayers(entries, day)}/5 prayed`}`}
                className="flex aspect-square items-center justify-center rounded-[12px] text-[13px] font-semibold tabular-nums transition disabled:opacity-45 disabled:cursor-not-allowed"
                style={
                  full
                    ? {
                        backgroundColor: 'var(--accent)',
                        color: 'var(--accent-contrast)',
                        border: isToday ? '2px solid var(--gold)' : '1px solid var(--accent)',
                      }
                    : excused
                    ? {
                        backgroundColor: 'var(--gold-soft)',
                        color: 'var(--text)',
                        border: '1px dashed var(--gold)',
                      }
                    : isToday
                    ? {
                        backgroundColor: 'var(--surface)',
                        color: 'var(--text)',
                        border: '1.8px solid var(--gold)',
                      }
                    : {
                        backgroundColor: 'var(--surface)',
                        color: 'var(--text)',
                        border: isSelected ? '1.8px solid var(--accent)' : '1px solid var(--border)',
                      }
                }
              >
                {parseLocalDate(day).getDate()}
              </button>
            );
          })}
        </div>
        <p className="mt-3 text-[13px] text-[var(--text-muted)]">
          Filled days had all five. Tap any day to view or fix it.
        </p>
      </section>

      {/* Prayers per day Bar Chart matching PDF */}
      <section className="card p-4">
        <h2 className="font-display text-[20px] text-[var(--text)] mb-3">Prayers per day</h2>
        <div className="flex h-[88px] items-end gap-2">
          {last7Days.map((day) => {
            const c = countPrayers(entries, day);
            const excused = isExcused(entries, day);
            return (
              <button
                key={day}
                type="button"
                onClick={() => onSelectDayAndEdit(day)}
                title={`${day}: ${excused ? 'Excused' : `${c} of 5`}`}
                aria-label={`${day}: ${c} of 5 prayers`}
                className="flex-1 rounded-t-[8px] transition-all duration-300"
                style={{
                  height: `${excused ? 20 : Math.max(10, c * 20)}%`,
                  backgroundColor: excused ? 'var(--border)' : 'var(--accent)',
                }}
              />
            );
          })}
        </div>
      </section>
    </div>
  );
};

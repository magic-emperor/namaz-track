import React from 'react';
import { PRAYERS, type EntriesMap } from '../types';
import { countPrayers, isExcused } from '../lib/calculations';
import { formatDate, getWeekDays, parseLocalDate } from '../lib/dates';

interface WeekStripProps {
  selectedDay: string;
  today: string;
  entries: EntriesMap;
  onSelectDay: (day: string) => void;
}

export const WeekStrip: React.FC<WeekStripProps> = ({
  selectedDay,
  today,
  entries,
  onSelectDay,
}) => {
  const days = getWeekDays(selectedDay);

  return (
    <div className="grid grid-cols-7 gap-1.5">
      {days.map((day) => {
        const isSelected = day === selectedDay;
        const isFuture = day > today;
        const isToday = day === today;
        const excused = isExcused(entries, day);
        const count = countPrayers(entries, day);
        const p = entries[day]?.p;
        const hasTahajjud = entries[day]?.t === true;

        return (
          <button
            key={day}
            type="button"
            disabled={isFuture}
            onClick={() => onSelectDay(day)}
            aria-label={`${formatDate(day, { weekday: 'long', day: 'numeric', month: 'short' })}: ${
              excused ? 'Excused day' : `${count} of 5 prayed`
            }`}
            className={`flex flex-col items-center rounded-[14px] border px-0.5 py-2.5 transition disabled:opacity-30 disabled:cursor-not-allowed ${
              isSelected
                ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-contrast)]'
                : isToday
                ? 'border-[var(--accent)]/60 bg-[var(--surface)] text-[var(--text)]'
                : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:border-[var(--accent)]/50'
            }`}
          >
            <span className="text-[11px] font-semibold opacity-75">
              {formatDate(day, { weekday: 'narrow' })}
            </span>
            <span className="tabular-nums text-[13px] font-semibold mt-0.5">
              {parseLocalDate(day).getDate()}
            </span>

            {excused ? (
              <span
                className="mt-1.5 flex h-[34px] items-center text-[11px] opacity-65"
                title="Excused day"
              >
                —
              </span>
            ) : (
              <div className="mt-1.5 flex flex-col gap-[3px]">
                {PRAYERS.map((name, idx) => {
                  const done = !!p?.[idx];
                  return (
                    <span
                      key={name}
                      className="h-[5px] w-[5px] rounded-full transition"
                      style={{
                        backgroundColor: done
                          ? isSelected
                            ? 'var(--accent-contrast)'
                            : 'var(--accent)'
                          : isSelected
                          ? 'rgba(15, 22, 18, 0.25)'
                          : 'var(--border)',
                      }}
                    />
                  );
                })}
              </div>
            )}

            <span
              className="mt-1.5 h-1 w-1 rounded-full"
              style={{
                backgroundColor: hasTahajjud
                  ? isSelected
                    ? 'var(--accent-contrast)'
                    : 'var(--gold)'
                  : 'transparent',
              }}
              title={hasTahajjud ? 'Tahajjud prayed' : undefined}
            />
          </button>
        );
      })}
    </div>
  );
};

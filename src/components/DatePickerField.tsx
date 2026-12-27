import React, { useMemo, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  formatDate,
  formatMonthTitle,
  getMonthDays,
  getMonthLeadingBlanks,
  parseLocalDate,
  shiftMonth,
} from '../lib/dates';

interface DatePickerFieldProps {
  value: string;
  max?: string;
  onChange: (isoDate: string) => void;
  label?: string;
}

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export const DatePickerField: React.FC<DatePickerFieldProps> = ({
  value,
  max,
  onChange,
  label,
}) => {
  const [open, setOpen] = useState(false);
  const [viewMonth, setViewMonth] = useState<string>(() => (value || max || '2026-12-27').slice(0, 7));

  const monthDays = useMemo(() => getMonthDays(viewMonth), [viewMonth]);
  const blanks = useMemo(() => getMonthLeadingBlanks(viewMonth), [viewMonth]);
  const maxMonth = max ? max.slice(0, 7) : undefined;

  return (
    <div className="w-full">
      {label && (
        <div className="mb-1.5 text-[13px] font-semibold text-[var(--text)]">{label}</div>
      )}

      <button
        type="button"
        onClick={() => {
          setViewMonth((value || max || '2026-12-27').slice(0, 7));
          setOpen((v) => !v);
        }}
        className="field flex items-center justify-between text-left text-[15px]"
      >
        <span>
          {value
            ? formatDate(value, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })
            : 'Choose a date'}
        </span>
        <Calendar className="h-4 w-4 text-[var(--accent)]" />
      </button>

      {open && (
        <div className="mt-2 rounded-[18px] border border-[var(--border)] bg-[var(--bg)] p-3.5">
          <div className="mb-3 flex items-center justify-between">
            <button
              type="button"
              aria-label="Previous month"
              onClick={() => setViewMonth((m) => shiftMonth(m, -1))}
              className="flex h-8 w-8 items-center justify-center rounded-[10px] border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:border-[var(--accent)]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="font-display text-[17px] text-[var(--text)]">
              {formatMonthTitle(viewMonth)}
            </span>
            <button
              type="button"
              aria-label="Next month"
              disabled={Boolean(maxMonth && viewMonth >= maxMonth)}
              onClick={() => setViewMonth((m) => shiftMonth(m, 1))}
              className="flex h-8 w-8 items-center justify-center rounded-[10px] border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:border-[var(--accent)] disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="mb-1.5 grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-[var(--text-muted)]">
            {WEEKDAYS.map((w, i) => (
              <div key={`${w}-${i}`}>{w}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: blanks }).map((_, i) => (
              <div key={`b-${i}`} aria-hidden="true" />
            ))}
            {monthDays.map((day) => {
              const disabled = Boolean(max && day > max);
              const selected = day === value;
              return (
                <button
                  key={day}
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    onChange(day);
                    setOpen(false);
                  }}
                  className="flex aspect-square items-center justify-center rounded-[10px] text-[13px] font-semibold tabular-nums transition disabled:opacity-30 disabled:cursor-not-allowed"
                  style={
                    selected
                      ? {
                          backgroundColor: 'var(--accent)',
                          color: 'var(--accent-contrast)',
                        }
                      : {
                          backgroundColor: 'var(--surface)',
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
        </div>
      )}
    </div>
  );
};

import React, { useState } from 'react';
import { Clock } from 'lucide-react';
import { format12Hour } from '../lib/times';

interface TimePicker12hProps {
  value: string; // "HH:MM" 24h internal, or ""
  onChange: (hhmm: string) => void;
  label?: string;
  allowClear?: boolean;
  darkSurface?: boolean;
}

function parse24To12(hhmm: string): { h12: number; minute: number; period: 'AM' | 'PM' } {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm || '');
  if (!m) return { h12: 9, minute: 0, period: 'AM' };
  const h24 = Math.min(23, Math.max(0, Number(m[1])));
  const minute = Math.min(59, Math.max(0, Number(m[2])));
  const period: 'AM' | 'PM' = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return { h12, minute, period };
}

function to24(h12: number, minute: number, period: 'AM' | 'PM'): string {
  let h24 = h12 % 12;
  if (period === 'PM') h24 += 12;
  return `${String(h24).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

const HOURS = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const QUICK_MINUTES = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];

export const TimePicker12h: React.FC<TimePicker12hProps> = ({
  value,
  onChange,
  label,
  allowClear = false,
  darkSurface = false,
}) => {
  const [open, setOpen] = useState(false);
  const parsed = parse24To12(value || '09:00');

  const setPart = (h12: number, minute: number, period: 'AM' | 'PM') => {
    onChange(to24(h12, minute, period));
  };

  return (
    <div className="w-full">
      {label && (
        <div
          className="mb-1 text-[12px] font-semibold"
          style={{ color: darkSurface ? 'var(--night-muted)' : 'var(--text-muted)' }}
        >
          {label}
        </div>
      )}

      <button
        type="button"
        onClick={() => {
          if (!value && !open) onChange('09:00');
          setOpen((v) => !v);
        }}
        className="flex min-h-[46px] w-full items-center justify-between rounded-[14px] border px-3.5 text-left text-[14px] font-semibold tabular-nums transition"
        style={
          darkSurface
            ? {
                borderColor: open ? 'var(--gold)' : 'var(--night-border)',
                color: 'var(--night-text)',
                backgroundColor: 'rgba(255,255,255,0.04)',
              }
            : {
                borderColor: open ? 'var(--accent)' : 'var(--border)',
                color: value ? 'var(--text)' : 'var(--text-muted)',
                backgroundColor: 'var(--surface)',
              }
        }
      >
        <span>{value ? format12Hour(value) : 'Select time (AM / PM)'}</span>
        <Clock
          className="h-4 w-4 shrink-0"
          style={{ color: darkSurface ? 'var(--gold)' : 'var(--accent)' }}
        />
      </button>

      {open && (
        <div
          className="mt-2 space-y-3 rounded-[16px] border p-3"
          style={
            darkSurface
              ? {
                  borderColor: 'var(--night-border)',
                  backgroundColor: '#132018',
                  color: 'var(--night-text)',
                }
              : {
                  borderColor: 'var(--border)',
                  backgroundColor: 'var(--surface)',
                  color: 'var(--text)',
                }
          }
        >
          {/* Display + AM/PM Switch */}
          <div className="flex items-center justify-between gap-2">
            <div className="font-display tabular-nums text-[26px] leading-none">
              {parsed.h12}:{String(parsed.minute).padStart(2, '0')}
            </div>
            <div className="flex gap-1 rounded-[12px] border p-0.5" style={{ borderColor: darkSurface ? 'var(--night-border)' : 'var(--border)' }}>
              {(['AM', 'PM'] as const).map((p) => {
                const active = parsed.period === p;
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPart(parsed.h12, parsed.minute, p)}
                    className="min-h-[34px] min-w-[46px] rounded-[9px] text-[12.5px] font-bold transition"
                    style={
                      active
                        ? {
                            backgroundColor: darkSurface ? 'var(--gold)' : 'var(--accent)',
                            color: darkSurface ? '#0F1612' : 'var(--accent-contrast)',
                          }
                        : {
                            backgroundColor: 'transparent',
                            color: darkSurface ? 'var(--night-muted)' : 'var(--text-muted)',
                          }
                    }
                  >
                    {p}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Hour Grid */}
          <div>
            <div className="mb-1 text-[11px] font-semibold opacity-70">Hour</div>
            <div className="grid grid-cols-6 gap-1">
              {HOURS.map((h) => {
                const active = parsed.h12 === h;
                return (
                  <button
                    key={h}
                    type="button"
                    onClick={() => setPart(h, parsed.minute, parsed.period)}
                    className="min-h-[34px] rounded-[9px] border text-[12.5px] font-semibold tabular-nums transition"
                    style={
                      active
                        ? {
                            backgroundColor: darkSurface ? 'var(--gold)' : 'var(--accent)',
                            borderColor: darkSurface ? 'var(--gold)' : 'var(--accent)',
                            color: darkSurface ? '#0F1612' : 'var(--accent-contrast)',
                          }
                        : {
                            borderColor: darkSurface ? 'var(--night-border)' : 'var(--border)',
                            backgroundColor: 'transparent',
                          }
                    }
                  >
                    {h}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Minutes Grid + Exact stepper */}
          <div>
            <div className="mb-1 flex items-center justify-between text-[11px] font-semibold opacity-70">
              <span>Minute</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPart(parsed.h12, (parsed.minute + 59) % 60, parsed.period)}
                  className="rounded-md border px-2 py-0.5 text-[11px]"
                  style={{ borderColor: darkSurface ? 'var(--night-border)' : 'var(--border)' }}
                >
                  −1
                </button>
                <span className="tabular-nums">{String(parsed.minute).padStart(2, '0')}</span>
                <button
                  type="button"
                  onClick={() => setPart(parsed.h12, (parsed.minute + 1) % 60, parsed.period)}
                  className="rounded-md border px-2 py-0.5 text-[11px]"
                  style={{ borderColor: darkSurface ? 'var(--night-border)' : 'var(--border)' }}
                >
                  +1
                </button>
              </div>
            </div>
            <div className="grid grid-cols-6 gap-1">
              {QUICK_MINUTES.map((m) => {
                const active = parsed.minute === m;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setPart(parsed.h12, m, parsed.period)}
                    className="min-h-[34px] rounded-[9px] border text-[12px] font-semibold tabular-nums transition"
                    style={
                      active
                        ? {
                            backgroundColor: darkSurface ? 'var(--gold)' : 'var(--accent)',
                            borderColor: darkSurface ? 'var(--gold)' : 'var(--accent)',
                            color: darkSurface ? '#0F1612' : 'var(--accent-contrast)',
                          }
                        : {
                            borderColor: darkSurface ? 'var(--night-border)' : 'var(--border)',
                            backgroundColor: 'transparent',
                          }
                    }
                  >
                    {String(m).padStart(2, '0')}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex gap-2 pt-0.5">
            {allowClear && (
              <button
                type="button"
                onClick={() => {
                  onChange('');
                  setOpen(false);
                }}
                className="flex-1 rounded-[10px] border py-2 text-[12.5px] font-semibold"
                style={{ borderColor: darkSurface ? 'var(--night-border)' : 'var(--border)' }}
              >
                Clear
              </button>
            )}
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="flex-1 rounded-[10px] py-2 text-[12.5px] font-semibold"
              style={{
                backgroundColor: darkSurface ? 'var(--gold)' : 'var(--accent)',
                color: darkSurface ? '#0F1612' : 'var(--accent-contrast)',
              }}
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

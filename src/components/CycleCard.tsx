import React, { useEffect, useState } from 'react';
import { Calendar, Check, Pencil } from 'lucide-react';
import { addDays, formatDate, parseLocalDate } from '../lib/dates';
import { DatePickerField } from './DatePickerField';

interface CycleData {
  lastStartIso: string;
  periodDays: number;
  cycleDays: number;
}

interface CycleCardProps {
  userKey: string;
  today: string;
  selectedDay: string;
  isSelectedToday: boolean;
  isExcusedToday: boolean;
  onSetExcusedRange: (fromIso: string, toIso: string, excused: boolean) => void;
  onToggleSingleExcused: () => void;
}

const DEFAULT_PERIOD_DAYS = 5;
const DEFAULT_CYCLE_DAYS = 28;

function loadCycle(storageKey: string): CycleData | null {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CycleData;
    if (!parsed?.lastStartIso) return null;
    return {
      lastStartIso: parsed.lastStartIso,
      periodDays: Math.min(12, Math.max(2, Number(parsed.periodDays) || DEFAULT_PERIOD_DAYS)),
      cycleDays: Math.min(45, Math.max(20, Number(parsed.cycleDays) || DEFAULT_CYCLE_DAYS)),
    };
  } catch {
    return null;
  }
}

function saveCycle(storageKey: string, data: CycleData | null): void {
  try {
    if (!data) localStorage.removeItem(storageKey);
    else localStorage.setItem(storageKey, JSON.stringify(data));
  } catch {
    // Ignore
  }
}

function formatDurationLeft(ms: number): string {
  const safe = Math.max(0, ms);
  const totalMin = Math.floor(safe / 60_000);
  const days = Math.floor(totalMin / (60 * 24));
  const hours = Math.floor((totalMin % (60 * 24)) / 60);
  const mins = totalMin % 60;
  if (days > 0) return `${days}d ${hours}h ${mins}m`;
  return `${hours}h ${String(mins).padStart(2, '0')}m`;
}

/**
 * Computes the most recent / active cycle start automatically so users
 * can just set it once and let predictions roll forward seamlessly.
 */
function resolveCycleWindow(data: CycleData, todayIso: string) {
  let start = data.lastStartIso;
  let guard = 0;
  // Advance start forward by cycleDays if a whole cycle has passed since last log
  while (addDays(start, data.cycleDays) <= todayIso && guard < 120) {
    start = addDays(start, data.cycleDays);
    guard++;
  }
  const end = addDays(start, data.periodDays - 1);
  const nextStart = addDays(start, data.cycleDays);
  const nextEnd = addDays(nextStart, data.periodDays - 1);
  const isActive = todayIso >= start && todayIso <= end;
  const activeDayNumber = isActive
    ? Math.round(
        (parseLocalDate(todayIso).getTime() - parseLocalDate(start).getTime()) / (86400 * 1000)
      ) + 1
    : 0;

  return { start, end, nextStart, nextEnd, isActive, activeDayNumber };
}

export const CycleCard: React.FC<CycleCardProps> = ({
  userKey,
  today,
  selectedDay,
  isSelectedToday,
  isExcusedToday,
  onSetExcusedRange,
  onToggleSingleExcused,
}) => {
  const storageKey = `journey-cycle-v1:${userKey}`;
  const [cycle, setCycle] = useState<CycleData | null>(() => loadCycle(storageKey));
  const [editing, setEditing] = useState(false);
  const [draftStart, setDraftStart] = useState<string>(today);
  const [draftPeriodDays, setDraftPeriodDays] = useState<number>(DEFAULT_PERIOD_DAYS);
  const [draftCycleDays, setDraftCycleDays] = useState<number>(DEFAULT_CYCLE_DAYS);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    const loaded = loadCycle(storageKey);
    setCycle(loaded);
  }, [storageKey]);

  useEffect(() => {
    const t = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(t);
  }, []);

  const flash = (msg: string) => {
    setSavedNotice(msg);
    window.setTimeout(() => setSavedNotice(null), 2600);
  };

  const openEditor = () => {
    setDraftStart(cycle?.lastStartIso ?? selectedDay);
    setDraftPeriodDays(cycle?.periodDays ?? DEFAULT_PERIOD_DAYS);
    setDraftCycleDays(cycle?.cycleDays ?? DEFAULT_CYCLE_DAYS);
    setEditing((v) => !v);
  };

  const handleSave = () => {
    const next: CycleData = {
      lastStartIso: draftStart || today,
      periodDays: draftPeriodDays,
      cycleDays: draftCycleDays,
    };
    setCycle(next);
    saveCycle(storageKey, next);
    const endIso = addDays(next.lastStartIso, next.periodDays - 1);
    onSetExcusedRange(next.lastStartIso, endIso > today ? today : endIso, true);
    setEditing(false);
    flash('Cycle saved — excused days & next prediction updated.');
  };

  const win = cycle ? resolveCycleWindow(cycle, today) : null;

  // Countdown target timestamp
  const countdownTargetMs = win
    ? win.isActive
      ? new Date(`${addDays(win.end, 1)}T00:00:00`).getTime()
      : new Date(`${win.nextStart}T00:00:00`).getTime()
    : 0;
  const remainingMs = Math.max(0, countdownTargetMs - nowMs);

  // Cooldown progress percentage between periods
  const progressPct = win
    ? win.isActive
      ? Math.min(100, (win.activeDayNumber / cycle!.periodDays) * 100)
      : (() => {
          const totalWait = Math.max(1, cycle!.cycleDays - cycle!.periodDays);
          const elapsed = Math.max(
            0,
            Math.round(
              (parseLocalDate(today).getTime() - parseLocalDate(win.end).getTime()) /
                (86400 * 1000)
            )
          );
          return Math.min(100, Math.round((elapsed / totalWait) * 100));
        })()
    : 0;

  return (
    <section
      className="card p-4"
      style={
        win?.isActive || isExcusedToday
          ? { borderColor: 'var(--gold)', backgroundColor: 'var(--surface)' }
          : undefined
      }
      aria-label="Periods and excused days tracker"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <h2 className="font-display text-[18px] leading-snug text-[var(--text)]">
              Periods &amp; excused days
            </h2>
            {(win?.isActive || isExcusedToday) && (
              <span
                className="rounded-full px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-wide"
                style={{ backgroundColor: 'var(--gold-soft)', color: 'var(--gold)' }}
              >
                {win?.isActive
                  ? `Active · Day ${win.activeDayNumber} of ${cycle?.periodDays}`
                  : 'Excused today'}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-[12px] leading-snug text-[var(--text-muted)]">
            Women cannot pray Salah during menstruation. Streaks stay safe &amp; Sadqah is exempt.
          </p>
        </div>

        <button
          type="button"
          onClick={openEditor}
          aria-label="Edit period dates"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--bg)] text-[var(--text)] hover:border-[var(--accent)]"
        >
          {cycle ? <Pencil className="h-3.5 w-3.5" /> : <Calendar className="h-3.5 w-3.5" />}
        </button>
      </div>

      {/* Live Cycle / Cooldown Display */}
      {win && cycle && !editing && (
        <div className="mt-3 space-y-2.5 rounded-[14px] border border-[var(--border)] bg-[var(--bg)] p-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                {win.isActive ? 'Ends in' : 'Next predicted in'}
              </div>
              <div className="font-display text-[22px] tabular-nums leading-tight text-[var(--text)]">
                {formatDurationLeft(remainingMs)}
              </div>
            </div>
            <div className="text-right text-[12px]">
              <div className="font-semibold text-[var(--gold)]">
                {win.isActive ? 'Current dates' : 'Predicted dates'}
              </div>
              <div className="tabular-nums text-[var(--text)]">
                {win.isActive
                  ? `${formatDate(win.start, { day: 'numeric', month: 'short' })} – ${formatDate(win.end, { day: 'numeric', month: 'short' })}`
                  : `${formatDate(win.nextStart, { day: 'numeric', month: 'short' })} – ${formatDate(win.nextEnd, { day: 'numeric', month: 'short' })}`}
              </div>
            </div>
          </div>

          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--border)]">
            <div
              className="h-full rounded-full transition-all"
              style={{
                width: `${Math.max(4, progressPct)}%`,
                backgroundColor: win.isActive ? 'var(--gold)' : 'var(--accent)',
              }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[var(--text-muted)]">
            <span>
              Last: {formatDate(win.start, { day: 'numeric', month: 'short' })} –{' '}
              {formatDate(win.end, { day: 'numeric', month: 'short' })} · {cycle.cycleDays}-day
              cycle
            </span>
            <button
              type="button"
              onClick={onToggleSingleExcused}
              className="inline-flex items-center gap-1 font-semibold text-[var(--accent)]"
            >
              {isExcusedToday && <Check className="h-3 w-3" />}
              {isExcusedToday
                ? `${isSelectedToday ? 'Today' : 'Day'} excused`
                : `Excuse ${isSelectedToday ? 'today' : 'day'}`}
            </button>
          </div>
        </div>
      )}

      {/* First-time quiet prompt when no dates have been logged yet */}
      {!cycle && !editing && (
        <div className="mt-3 flex items-center justify-between gap-2 rounded-[14px] border border-dashed border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-[12px]">
          <span className="text-[var(--text-muted)]">
            {isExcusedToday
              ? `${isSelectedToday ? 'Today' : 'This day'} is marked excused.`
              : 'Set dates to start countdown & cycle prediction.'}
          </span>
          <button
            type="button"
            onClick={openEditor}
            className="shrink-0 font-semibold text-[var(--accent)] hover:underline"
          >
            Set dates
          </button>
        </div>
      )}

      {savedNotice && (
        <p className="mt-2 text-[12px] font-semibold text-[var(--accent)]">{savedNotice}</p>
      )}

      {/* Inline Custom Editor */}
      {editing && (
        <div className="mt-3 space-y-3 border-t border-[var(--border)] pt-3">
          <DatePickerField
            label="Period start date"
            value={draftStart}
            max={today}
            onChange={(iso) => setDraftStart(iso)}
          />

          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-[12px] border border-[var(--border)] bg-[var(--bg)] p-2.5">
              <div className="text-[11px] font-semibold text-[var(--text-muted)]">
                Period length
              </div>
              <div className="mt-1 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setDraftPeriodDays((d) => Math.max(2, d - 1))}
                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] font-bold"
                >
                  −
                </button>
                <span className="text-[13.5px] font-semibold tabular-nums text-[var(--text)]">
                  {draftPeriodDays} days
                </span>
                <button
                  type="button"
                  onClick={() => setDraftPeriodDays((d) => Math.min(12, d + 1))}
                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] font-bold"
                >
                  +
                </button>
              </div>
            </div>

            <div className="rounded-[12px] border border-[var(--border)] bg-[var(--bg)] p-2.5">
              <div className="text-[11px] font-semibold text-[var(--text-muted)]">Cycle length</div>
              <div className="mt-1 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setDraftCycleDays((d) => Math.max(20, d - 1))}
                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] font-bold"
                >
                  −
                </button>
                <span className="text-[13.5px] font-semibold tabular-nums text-[var(--text)]">
                  {draftCycleDays} days
                </span>
                <button
                  type="button"
                  onClick={() => setDraftCycleDays((d) => Math.min(45, d + 1))}
                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] font-bold"
                >
                  +
                </button>
              </div>
            </div>
          </div>

          <p className="text-[11.5px] text-[var(--text-muted)]">
            Future cycles auto-continue every {draftCycleDays} days. You can edit anytime or leave
            it running.
          </p>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleSave}
              className="btn-primary flex-1 min-h-[40px] text-[13px]"
            >
              Save &amp; start tracker
            </button>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="btn-outline min-h-[40px] px-4 text-[13px]"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </section>
  );
};

import {
  PRAYERS,
  type DayEntry,
  type EntriesMap,
  type Payment,
  type PrayerConsistency,
  type SadqahSummary,
  type StreakStats,
} from '../types';
import { addDays, toLocalISO } from './dates';

export function getEntry(entries: EntriesMap, day: string): DayEntry {
  return entries[day] ?? {};
}

export function countPrayers(entries: EntriesMap, day: string): number {
  const p = entries[day]?.p;
  if (!p) return 0;
  let total = 0;
  for (let i = 0; i < PRAYERS.length; i++) {
    if (p[i]) total++;
  }
  return total;
}

export function isFullDay(entries: EntriesMap, day: string): boolean {
  return countPrayers(entries, day) === PRAYERS.length;
}

export function isExcused(entries: EntriesMap, day: string): boolean {
  return !!entries[day]?.x;
}

export function countTahajjudNights(entries: EntriesMap, days: string[]): number {
  let count = 0;
  for (const d of days) {
    if (entries[d]?.t === true) count++;
  }
  return count;
}

/**
 * Computes current & longest prayer streaks.
 * Rules:
 * - A day with all 5 prayers increments the streak.
 * - An excused day neither breaks nor increments the streak.
 * - Today being incomplete does not break an active streak.
 */
export function calculateStreaks(entries: EntriesMap, today: string = toLocalISO()): StreakStats {
  const keys = Object.keys(entries).sort();
  const first = keys[0] ?? today;
  if (first > today) return { current: 0, best: 0 };

  let run = 0;
  let best = 0;

  for (let d = first; d <= today; d = addDays(d, 1)) {
    if (isFullDay(entries, d)) {
      run++;
      if (run > best) best = run;
    } else if (!isExcused(entries, d) && d !== today) {
      run = 0;
    }
  }

  return { current: run, best };
}

/**
 * Dynamically calculates Sadqah balance — never stored in DB so edits can never double-charge.
 * Rules:
 * - Counting begins on `startDate`.
 * - An unticked Tahajjud costs `rate` once that date has passed (`d < today`) OR when marked missed (`t === false`).
 * - Excused days carry no Sadqah charge.
 * - Overpayments count as credit toward future nights.
 */
export function calculateSadqah(
  entries: EntriesMap,
  payments: Payment[],
  startDate: string,
  rate: number,
  today: string = toLocalISO()
): SadqahSummary {
  const safeRate = Math.max(0, Math.floor(Number.isFinite(rate) ? rate : 10));
  const effectiveStart = startDate && startDate <= today ? startDate : today;
  const missedDays: string[] = [];

  for (let d = effectiveStart; d <= today; d = addDays(d, 1)) {
    const e = getEntry(entries, d);
    if (!e.x && e.t !== true && (d < today || e.t === false)) {
      missedDays.push(d);
    }
  }

  const totalOwed = missedDays.length * safeRate;
  const given = payments.reduce((sum, p) => sum + Math.max(0, Math.floor(p.amount || 0)), 0);

  return {
    missedNights: missedDays.length,
    missedDays,
    totalOwed,
    given,
    due: Math.max(0, totalOwed - given),
    credit: Math.max(0, given - totalOwed),
    rate: safeRate,
  };
}

/**
 * Per-prayer consistency over a list of days, excluding future days and excused days.
 */
export function calculatePrayerConsistency(
  entries: EntriesMap,
  days: string[],
  today: string = toLocalISO()
): PrayerConsistency[] {
  const eligible = days.filter((d) => d <= today && !isExcused(entries, d));
  const totalEligibleDays = eligible.length;

  return PRAYERS.map((name, idx) => {
    let count = 0;
    for (const d of eligible) {
      if (entries[d]?.p?.[idx]) count++;
    }
    const percent = totalEligibleDays > 0 ? Math.round((count / totalEligibleDays) * 100) : 0;
    return { name, count, totalEligibleDays, percent };
  });
}

export function formatMoney(amount: number, symbol: string): string {
  const formatted = new Intl.NumberFormat('en-IN').format(Math.max(0, Math.round(amount)));
  return `${symbol}${formatted}`;
}

export function getCheerMessage(entries: EntriesMap, currentStreak: number, today: string): string {
  if (isExcused(entries, today)) {
    return 'Rest with ease today. Your streak is safe, inshaAllah.';
  }
  if (isFullDay(entries, today)) {
    return 'All five prayers today. Alhamdulillah.';
  }
  if (currentStreak > 0) {
    return 'Keep it going, one Salah at a time.';
  }
  return 'A new beginning starts with the next Salah.';
}

import { describe, expect, it } from 'vitest';
import {
  calculatePrayerConsistency,
  calculateSadqah,
  calculateStreaks,
  countPrayers,
  countTahajjudNights,
} from './calculations';
import { addDays, getMonthLeadingBlanks, getWeekDays, shiftMonth } from './dates';
import type { EntriesMap, Payment } from '../types';

describe('calculations', () => {
  it('calculates streaks ignoring excused days and incomplete today', () => {
    const today = '2026-05-10';
    const entries: EntriesMap = {
      '2026-05-06': { p: [1, 1, 1, 1, 1] },
      '2026-05-07': { x: true }, // excused: neutral
      '2026-05-08': { p: [1, 1, 1, 1, 1] },
      '2026-05-09': { p: [1, 1, 1, 1, 1] },
      '2026-05-10': { p: [1, 1, 0, 0, 0] }, // today incomplete: does not break
    };

    expect(calculateStreaks(entries, today)).toEqual({ current: 3, best: 3 });
  });

  it('resets current streak after a non-excused missed past day while keeping best', () => {
    const today = '2026-05-10';
    const entries: EntriesMap = {
      '2026-05-04': { p: [1, 1, 1, 1, 1] },
      '2026-05-05': { p: [1, 1, 1, 1, 1] },
      '2026-05-06': { p: [1, 1, 1, 1, 1] },
      '2026-05-07': { p: [1, 1, 1, 0, 0] }, // broke streak
      '2026-05-08': { p: [1, 1, 1, 1, 1] },
      '2026-05-09': { p: [1, 1, 1, 1, 1] },
      '2026-05-10': { p: [1, 1, 1, 1, 1] },
    };

    expect(calculateStreaks(entries, today)).toEqual({ current: 3, best: 3 });

    entries['2026-05-09'] = { p: [1, 1, 1, 1, 0] };
    expect(calculateStreaks(entries, today)).toEqual({ current: 1, best: 3 });
  });

  it('calculates Sadqah dynamically with excused exemption and credits', () => {
    const today = '2026-05-05';
    const entries: EntriesMap = {
      '2026-05-01': { t: false }, // missed
      '2026-05-02': { t: true }, // prayed
      '2026-05-03': { x: true, t: false }, // excused -> no charge
      '2026-05-04': {}, // past & unset -> missed
      '2026-05-05': {}, // today & unset -> not charged yet
    };
    const payments: Payment[] = [{ id: '1', amount: 15, paid_on: '2026-05-04' }];

    const s1 = calculateSadqah(entries, payments, '2026-05-01', 10, today);
    expect(s1.missedNights).toBe(2);
    expect(s1.totalOwed).toBe(20);
    expect(s1.given).toBe(15);
    expect(s1.due).toBe(5);
    expect(s1.credit).toBe(0);

    // Explicitly marking today as missed adds a charge
    entries['2026-05-05'] = { t: false };
    const s2 = calculateSadqah(entries, payments, '2026-05-01', 10, today);
    expect(s2.missedNights).toBe(3);
    expect(s2.due).toBe(15);

    // Overpayment creates credit
    const s3 = calculateSadqah(
      entries,
      [...payments, { id: '2', amount: 30, paid_on: '2026-05-05' }],
      '2026-05-01',
      10,
      today
    );
    expect(s3.due).toBe(0);
    expect(s3.credit).toBe(15);
  });

  it('computes per-prayer consistency excluding future and excused days', () => {
    const today = '2026-05-03';
    const entries: EntriesMap = {
      '2026-05-01': { p: [1, 1, 1, 1, 1] },
      '2026-05-02': { x: true },
      '2026-05-03': { p: [1, 0, 1, 0, 0] },
    };
    const stats = calculatePrayerConsistency(
      entries,
      ['2026-05-01', '2026-05-02', '2026-05-03', '2026-05-04'],
      today
    );
    expect(stats[0]).toMatchObject({ name: 'Fajr', count: 2, totalEligibleDays: 2, percent: 100 });
    expect(stats[1]).toMatchObject({ name: 'Dhuhr', count: 1, totalEligibleDays: 2, percent: 50 });
    expect(countPrayers(entries, '2026-05-03')).toBe(2);
    expect(countTahajjudNights({ '2026-05-01': { t: true }, '2026-05-02': { t: false } }, ['2026-05-01', '2026-05-02'])).toBe(1);
  });
});

describe('dates', () => {
  it('handles date stepping, week alignment, and month shifts', () => {
    expect(addDays('2026-05-01', -1)).toBe('2026-04-30');
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    const week = getWeekDays('2026-05-10'); // Sunday
    expect(week[0]).toBe('2026-05-04'); // Monday
    expect(week[6]).toBe('2026-05-10'); // Sunday
    expect(getMonthLeadingBlanks('2026-06')).toBe(0); // June 1, 2026 is Monday
  });
});

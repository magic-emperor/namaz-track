import { describe, expect, it } from 'vitest';
import { format12Hour, formatCountdown, getNextPrayer } from './times';

describe('times helpers', () => {
  it('formats 24h strings strictly into 12-hour AM/PM format', () => {
    expect(format12Hour('00:05')).toBe('12:05 AM');
    expect(format12Hour('05:22')).toBe('5:22 AM');
    expect(format12Hour('12:00')).toBe('12:00 PM');
    expect(format12Hour('16:08')).toBe('4:08 PM');
    expect(format12Hour('23:59')).toBe('11:59 PM');
  });

  it('finds next prayer and countdown correctly', () => {
    const schedule = {
      fajr: '05:15',
      dhuhr: '12:30',
      asr: '16:00',
      maghrib: '18:10',
      isha: '19:30',
    };

    const morning = new Date('2026-12-27T11:30:00');
    const next = getNextPrayer(schedule, morning);
    expect(next.name).toBe('Dhuhr');
    expect(next.time12h).toBe('12:30 PM');
    expect(next.isTomorrow).toBe(false);
    expect(next.remainingSeconds).toBe(3600);
    expect(formatCountdown(next.remainingSeconds)).toBe('1h 00m 00s');

    const lateNight = new Date('2026-12-27T22:00:00');
    const tomorrow = getNextPrayer(schedule, lateNight);
    expect(tomorrow.name).toBe('Fajr');
    expect(tomorrow.isTomorrow).toBe(true);
    expect(tomorrow.time12h).toBe('5:15 AM');
  });
});

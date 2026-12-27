import type { EntriesMap, Payment, UserSettings } from '../types';
import { addDays, toLocalISO } from './dates';

const PENDING_PREFIX = 'journey-pending-';
const DEMO_KEY = 'journey-demo-state-v1';

export function loadPendingEntries(userId: string): EntriesMap {
  try {
    const raw = localStorage.getItem(`${PENDING_PREFIX}${userId}`);
    return raw ? (JSON.parse(raw) as EntriesMap) : {};
  } catch {
    return {};
  }
}

export function savePendingEntries(userId: string, dirty: EntriesMap): void {
  try {
    if (Object.keys(dirty).length === 0) {
      localStorage.removeItem(`${PENDING_PREFIX}${userId}`);
    } else {
      localStorage.setItem(`${PENDING_PREFIX}${userId}`, JSON.stringify(dirty));
    }
  } catch {
    // Ignore storage quota errors silently
  }
}

export function defaultSettings(startDate: string = toLocalISO()): UserSettings {
  return {
    sadqah_enabled: true,
    sadqah_rate: 10,
    currency_symbol: '₹',
    currency_code: 'INR',
    start_date: startDate,
    show_hijri: true,
    theme: 'dark',
  };
}

export interface DemoSnapshot {
  entries: EntriesMap;
  payments: Payment[];
  settings: UserSettings;
}

export function createSeedDemoData(): DemoSnapshot {
  const today = toLocalISO();
  const start = addDays(today, -11);
  const entries: EntriesMap = {};

  const pattern: Array<{ p: number[]; t: boolean | null; x?: boolean; r?: number; g?: string }> = [
    { p: [1, 1, 1, 1, 1], t: true, r: 5, g: 'A peaceful morning after Fajr' },
    { p: [1, 1, 1, 1, 1], t: false, r: 4 },
    { p: [1, 1, 1, 1, 0], t: true, r: 3 },
    { p: [0, 0, 0, 0, 0], t: null, x: true },
    { p: [1, 1, 1, 1, 1], t: true, r: 5, g: 'Family dinner and health' },
    { p: [1, 1, 1, 1, 1], t: false, r: 4 },
    { p: [1, 1, 1, 1, 1], t: true, r: 5 },
    { p: [1, 1, 1, 1, 1], t: true, r: 4 },
    { p: [1, 1, 1, 1, 1], t: false, r: 3 },
    { p: [1, 1, 1, 1, 1], t: true, r: 5 },
    { p: [1, 1, 1, 1, 1], t: false, r: 4 },
    {
      p: [1, 1, 1, 0, 0],
      t: true,
      r: 4,
      g: 'Grateful for another day to try again',
    },
  ];

  pattern.forEach((item, idx) => {
    const day = addDays(start, idx);
    entries[day] = {
      p: item.p,
      t: item.t,
      x: item.x,
      r: item.r,
      grateful: item.g,
      dua: idx === pattern.length - 1 ? 'Steadiness in Salah and peace in the heart.' : undefined,
      intention: idx === pattern.length - 1 ? 'Pray Maghrib and Isha on time.' : undefined,
    };
  });

  const payments: Payment[] = [
    {
      id: 'demo-pay-1',
      amount: 20,
      paid_on: addDays(today, -3),
      note: 'Given to local masjid box',
      created_at: new Date().toISOString(),
    },
  ];

  return {
    entries,
    payments,
    settings: defaultSettings(start),
  };
}

export function loadDemoData(): DemoSnapshot {
  try {
    const raw = localStorage.getItem(DEMO_KEY);
    if (raw) {
      return JSON.parse(raw) as DemoSnapshot;
    }
  } catch {
    // Fall through to seed
  }
  const seeded = createSeedDemoData();
  saveDemoData(seeded);
  return seeded;
}

export function saveDemoData(snapshot: DemoSnapshot): void {
  try {
    localStorage.setItem(DEMO_KEY, JSON.stringify(snapshot));
  } catch {
    // Ignore quota errors
  }
}

export function resetDemoData(): DemoSnapshot {
  const seeded = createSeedDemoData();
  saveDemoData(seeded);
  return seeded;
}

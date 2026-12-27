import { PRAYERS, type PrayerName, type PrayerSchedule } from '../types';

export const DEFAULT_SCHEDULE: PrayerSchedule = {
  fajr: '05:15',
  dhuhr: '12:30',
  asr: '16:00',
  maghrib: '18:10',
  isha: '19:30',
  city: null,
  country: null,
};

export function getPrayerTimeKey(name: PrayerName): keyof Pick<PrayerSchedule, 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha'> {
  return name.toLowerCase() as 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';
}

/**
 * Formats an "HH:MM" (24h internal storage) string strictly into 12-hour AM/PM format.
 * Example: "16:05" -> "4:05 PM", "00:30" -> "12:30 AM".
 */
export function format12Hour(hhmm?: string | null): string {
  if (!hhmm) return '';
  const match = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!match) return hhmm;
  const h24 = Number(match[1]);
  const m = Number(match[2]);
  if (!Number.isFinite(h24) || !Number.isFinite(m) || h24 < 0 || h24 > 23 || m < 0 || m > 59) {
    return hhmm;
  }
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${period}`;
}

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export interface NextPrayerInfo {
  name: PrayerName;
  timeHHMM: string;
  time12h: string;
  remainingSeconds: number;
  countdownLabel: string;
  isTomorrow: boolean;
}

export function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
  return `${m}m ${String(s).padStart(2, '0')}s`;
}

export function getNextPrayer(schedule: PrayerSchedule, now: Date = new Date()): NextPrayerInfo {
  const nowSec = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();

  for (const name of PRAYERS) {
    const t = schedule[getPrayerTimeKey(name)];
    const targetSec = timeToMinutes(t) * 60;
    if (targetSec > nowSec) {
      const rem = targetSec - nowSec;
      return {
        name,
        timeHHMM: t,
        time12h: format12Hour(t),
        remainingSeconds: rem,
        countdownLabel: formatCountdown(rem),
        isTomorrow: false,
      };
    }
  }

  // All today's prayers passed -> Fajr tomorrow
  const fajrSec = timeToMinutes(schedule.fajr) * 60;
  const rem = 24 * 3600 - nowSec + fajrSec;
  return {
    name: 'Fajr',
    timeHHMM: schedule.fajr,
    time12h: format12Hour(schedule.fajr),
    remainingSeconds: rem,
    countdownLabel: formatCountdown(rem),
    isTomorrow: true,
  };
}

export function currentHHMM(now: Date = new Date()): string {
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

/**
 * Fetches accurate daily Salah timings by city from the free Aladhan API.
 */
export async function fetchPrayerTimesByCity(
  city: string,
  country: string
): Promise<PrayerSchedule> {
  const qCity = encodeURIComponent(city.trim());
  const qCountry = encodeURIComponent(country.trim());
  const url = `https://api.aladhan.com/v1/timingsByCity?city=${qCity}&country=${qCountry}&method=2`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('Could not fetch prayer times. Check city/country name.');
  const json = (await res.json()) as {
    data?: { timings?: Record<string, string> };
  };
  const timings = json.data?.timings;
  if (!timings) throw new Error('Prayer timings not found for that location.');

  const clean = (v?: string) => (v ? v.split(' ')[0].slice(0, 5) : '05:00');
  return {
    fajr: clean(timings.Fajr),
    dhuhr: clean(timings.Dhuhr),
    asr: clean(timings.Asr),
    maghrib: clean(timings.Maghrib),
    isha: clean(timings.Isha),
    city: city.trim(),
    country: country.trim(),
  };
}

/**
 * Plays a gentle 3-note chime using Web Audio API (no external MP3 needed).
 */
export function playGentleAlarmChime(): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99]; // C5, E5, G5 — calm chord chime
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = ctx.currentTime + i * 0.22;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.18, start + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.75);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.8);
    });
    if ('vibrate' in navigator) {
      navigator.vibrate([180, 100, 180]);
    }
  } catch {
    // Audio playback blocked before interaction
  }
}

export function canUseBrowserNotifications(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export async function requestNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (!canUseBrowserNotifications()) return 'unsupported';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export function sendBrowserNotification(title: string, body: string): void {
  if (!canUseBrowserNotifications() || Notification.permission !== 'granted') return;
  try {
    new Notification(title, {
      body,
      icon: '/pwa-192x192.png',
      badge: '/pwa-192x192.png',
    });
  } catch {
    // Some mobile browsers require ServiceWorkerRegistration.showNotification
    navigator.serviceWorker?.ready
      .then((reg) =>
        reg.showNotification(title, {
          body,
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
        })
      )
      .catch(() => {});
  }
}

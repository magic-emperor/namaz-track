import { PRAYERS, type NotifSound, type PrayerName, type PrayerSchedule } from '../types';
import {
  isNativeAndroid,
  requestNativeNotificationPermissions,
  showNativeStyledNotification,
} from './nativeBridge';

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
 * Fetches accurate daily Salah timings for ANY city or town worldwide.
 * Uses OpenStreetMap Nominatim geocoding -> Aladhan coordinates (Karachi method 1, best for South Asia),
 * with fallback to Aladhan timingsByCity if geocoding is unavailable.
 */
export async function fetchPrayerTimesByCity(
  city: string,
  country: string
): Promise<PrayerSchedule> {
  const cleanCity = city.trim();
  const cleanCountry = country.trim();
  const cleanTime = (v?: string) => (v ? v.split(' ')[0].slice(0, 5) : '05:00');

  // Step 1: Try exact lat/lon geocoding so even small towns work accurately
  try {
    const query = encodeURIComponent(cleanCountry ? `${cleanCity}, ${cleanCountry}` : cleanCity);
    const geoRes = await fetch(
      `https://nominatim.openstreetmap.org/search?q=${query}&format=json&limit=1`
    );
    if (geoRes.ok) {
      const geoList = (await geoRes.json()) as Array<{ lat?: string; lon?: string; name?: string }>;
      const first = geoList[0];
      if (first?.lat && first?.lon) {
        const tRes = await fetch(
          `https://api.aladhan.com/v1/timings?latitude=${first.lat}&longitude=${first.lon}&method=1`
        );
        if (tRes.ok) {
          const json = (await tRes.json()) as { data?: { timings?: Record<string, string> } };
          const timings = json.data?.timings;
          if (timings) {
            return {
              fajr: cleanTime(timings.Fajr),
              dhuhr: cleanTime(timings.Dhuhr),
              asr: cleanTime(timings.Asr),
              maghrib: cleanTime(timings.Maghrib),
              isha: cleanTime(timings.Isha),
              city: cleanCity,
              country: cleanCountry || null,
            };
          }
        }
      }
    }
  } catch {
    // Fall through to timingsByCity fallback
  }

  // Step 2: Direct Aladhan timingsByCity fallback
  const qCity = encodeURIComponent(cleanCity);
  const qCountry = encodeURIComponent(cleanCountry || 'India');
  const url = `https://api.aladhan.com/v1/timingsByCity?city=${qCity}&country=${qCountry}&method=1`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('Could not find prayer times for that city/town.');
  const json = (await res.json()) as {
    data?: { timings?: Record<string, string> };
  };
  const timings = json.data?.timings;
  if (!timings) throw new Error('Prayer timings not found for that location.');

  return {
    fajr: cleanTime(timings.Fajr),
    dhuhr: cleanTime(timings.Dhuhr),
    asr: cleanTime(timings.Asr),
    maghrib: cleanTime(timings.Maghrib),
    isha: cleanTime(timings.Isha),
    city: cleanCity,
    country: cleanCountry || null,
  };
}

export async function fetchPrayerTimesByCoords(
  lat: number,
  lon: number
): Promise<PrayerSchedule> {
  const cleanTime = (v?: string) => (v ? v.split(' ')[0].slice(0, 5) : '05:00');
  const res = await fetch(
    `https://api.aladhan.com/v1/timings?latitude=${lat}&longitude=${lon}&method=1`
  );
  if (!res.ok) throw new Error('Could not fetch prayer times for your location.');
  const json = (await res.json()) as { data?: { timings?: Record<string, string> } };
  const timings = json.data?.timings;
  if (!timings) throw new Error('Prayer timings not found.');

  return {
    fajr: cleanTime(timings.Fajr),
    dhuhr: cleanTime(timings.Dhuhr),
    asr: cleanTime(timings.Asr),
    maghrib: cleanTime(timings.Maghrib),
    isha: cleanTime(timings.Isha),
    city: 'Current location',
    country: null,
  };
}

/**
 * Plays one of 3 gentle Web Audio notification sounds (no external MP3 needed).
 * `'chime'` is the original default 3-note C5-E5-G5 sine chord.
 */
export function playGentleAlarmChime(tone: NotifSound = 'chime'): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    let maxEnd = 1.1;

    if (tone === 'bell') {
      // Warm resonant harmonic bell (D5 fundamental + soft A5 fifth + D6 shimmer)
      const partials = [
        { freq: 587.33, peak: 0.2, decay: 1.7, delay: 0 },
        { freq: 880.0, peak: 0.08, decay: 1.25, delay: 0.01 },
        { freq: 1174.66, peak: 0.06, decay: 1.0, delay: 0.02 },
        { freq: 587.33, peak: 0.14, decay: 1.5, delay: 0.48 },
      ];
      partials.forEach(({ freq, peak, decay, delay }) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const start = ctx.currentTime + delay;
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(peak, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + decay);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + decay + 0.05);
        maxEnd = Math.max(maxEnd, delay + decay + 0.1);
      });
    } else if (tone === 'breeze') {
      // Calm airy ascending pentatonic drops (G4 -> B4 -> D5 -> G5)
      const notes = [392.0, 493.88, 587.33, 783.99];
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.value = freq;
        const start = ctx.currentTime + i * 0.16;
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(0.11, start + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.9);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.95);
        maxEnd = Math.max(maxEnd, i * 0.16 + 1.0);
      });
    } else {
      // Default original gentle 3-note chime (C5, E5, G5)
      const notes = [523.25, 659.25, 783.99];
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
        maxEnd = Math.max(maxEnd, i * 0.22 + 0.85);
      });
    }

    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, Math.ceil(maxEnd * 1000) + 150);

    if ('vibrate' in navigator) {
      navigator.vibrate([180, 100, 180]);
    }
  } catch {
    // Audio playback blocked before interaction
  }
}

export function canUseBrowserNotifications(): boolean {
  if (isNativeAndroid()) return true;
  return typeof window !== 'undefined' && 'Notification' in window;
}

export async function requestNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (isNativeAndroid()) {
    const granted = await requestNativeNotificationPermissions();
    return granted ? 'granted' : 'denied';
  }
  if (!canUseBrowserNotifications()) return 'unsupported';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export function sendBrowserNotification(
  title: string,
  body: string,
  tag?: string,
  iconUrl?: string
): void {
  // On our Native Android APK, render the custom Forest-Green & Gold RemoteViews banner!
  if (isNativeAndroid()) {
    const lower = `${title} ${tag ?? ''}`.toLowerCase();
    const targetTab = lower.includes('quote')
      ? 'quotes'
      : lower.includes('dua')
      ? 'duas'
      : lower.includes('chat') || lower.includes('question')
      ? 'chat'
      : 'today';
    void showNativeStyledNotification({
      title,
      body,
      tag: tag || 'journey-alert',
      targetTab,
      isOverdue: (tag || '').startsWith('overdue-'),
    });
    return;
  }

  if (!canUseBrowserNotifications() || Notification.permission !== 'granted') return;
  const options: NotificationOptions & { renotify?: boolean; vibrate?: number[] } = {
    body,
    icon: iconUrl || '/pwa-192x192.png',
    badge: '/notif-badge.png',
    tag: tag || 'journey-alert',
    renotify: true,
    vibrate: [160, 80, 160],
  };
  try {
    if (navigator.serviceWorker?.ready) {
      navigator.serviceWorker.ready
        .then((reg) => reg.showNotification(title, options))
        .catch(() => {
          try {
            new Notification(title, options);
          } catch {
            // Ignore
          }
        });
    } else {
      new Notification(title, options);
    }
  } catch {
    // Ignore
  }
}

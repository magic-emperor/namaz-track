import { useCallback, useEffect, useState } from 'react';
import type { NotifAccent, NotifSound, NotificationPrefs } from '../types';

const STORAGE_KEY = 'journey-notif-prefs-v2';

export const DEFAULT_NOTIF_PREFS: NotificationPrefs = {
  prayerTimes: true,
  dailyAlarms: true,
  chatMessages: true, // Enabled by default so chat alerts appear immediately
  deenQuestions: true,
  newQuotes: true,
  partnerUpdates: true,
  showPreview: true,
  soundEnabled: true,
  soundTone: 'chime',
  accent: 'gold',
  style: 'detailed',
  durationSec: 5,
};

export const NOTIF_SOUND_OPTIONS: Array<{ id: NotifSound; label: string; desc: string }> = [
  { id: 'chime', label: 'Gentle Chime', desc: 'Default · Soft 3-note chord' },
  { id: 'bell', label: 'Warm Bell', desc: 'Resonant single bell tone' },
  { id: 'breeze', label: 'Calm Drops', desc: 'Airy ascending melody' },
];

export const NOTIF_ACCENT_HEX: Record<NotifAccent, { label: string; bg: string; border: string }> = {
  gold: { label: 'Gold', bg: '#D9B45F', border: '#8F6C1D' },
  sage: { label: 'Sage', bg: '#A7C9A9', border: '#3F604A' },
  forest: { label: 'Forest', bg: '#22362B', border: '#3F604A' },
  cream: { label: 'Cream', bg: '#F5F1E6', border: '#C9BEA4' },
  rose: { label: 'Rose', bg: '#D49A9A', border: '#9B4F4F' },
};

export function loadNotifPrefs(): NotificationPrefs {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return { ...DEFAULT_NOTIF_PREFS, ...(JSON.parse(raw) as Partial<NotificationPrefs>) };
  } catch {
    // Ignore
  }
  return DEFAULT_NOTIF_PREFS;
}

export function useNotificationPrefs() {
  const [prefs, setPrefs] = useState<NotificationPrefs>(() => loadNotifPrefs());

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore
    }
  }, [prefs]);

  const updatePrefs = useCallback((patch: Partial<NotificationPrefs>) => {
    setPrefs((prev) => ({ ...prev, ...patch }));
  }, []);

  return { prefs, updatePrefs };
}

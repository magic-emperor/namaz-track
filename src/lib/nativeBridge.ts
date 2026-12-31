import { Capacitor, registerPlugin } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import type { PrayerSchedule } from '../types';

export interface JourneyNativePlugin {
  showCustomNotification(options: {
    title: string;
    body: string;
    tag?: string;
    targetTab?: string;
    accentHex?: string;
    badgeLabel?: string;
    isOverdue?: boolean;
    prayerName?: string;
  }): Promise<{ ok: boolean }>;
  schedulePrayerAlarms(options: {
    fajr: string;
    dhuhr: string;
    asr: string;
    maghrib: string;
    isha: string;
    enabled: boolean;
  }): Promise<{ ok: boolean; scheduled: number }>;
  cancelPrayerAlarms(): Promise<{ ok: boolean }>;
  setSoundPrefs(options: { soundEnabled: boolean; soundTone: string }): Promise<{ ok: boolean }>;
  requestNativePermissions(): Promise<{ notifications: boolean; exactAlarms: boolean }>;
  authenticateDevice(options: { title: string; subtitle: string }): Promise<{ ok: boolean; reason?: string }>;
}

const JourneyNative = registerPlugin<JourneyNativePlugin>('JourneyNative');

export function isNativeAndroid(): boolean {
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
  } catch {
    return false;
  }
}

export async function syncNativeStatusBar(isDark: boolean): Promise<void> {
  if (!isNativeAndroid()) return;
  try {
    await StatusBar.setStyle({ style: isDark ? Style.Dark : Style.Light });
    await StatusBar.setBackgroundColor({ color: isDark ? '#0F1612' : '#F4F0E6' });
  } catch {
    // Non-blocking
  }
}

export async function requestNativeNotificationPermissions(): Promise<boolean> {
  if (!isNativeAndroid()) return false;
  try {
    const res = await JourneyNative.requestNativePermissions();
    return Boolean(res?.notifications);
  } catch {
    return false;
  }
}

export async function showNativeStyledNotification(options: {
  title: string;
  body: string;
  tag?: string;
  targetTab?: string;
  accentHex?: string;
  badgeLabel?: string;
  isOverdue?: boolean;
  prayerName?: string;
}): Promise<boolean> {
  if (!isNativeAndroid()) return false;
  try {
    const res = await JourneyNative.showCustomNotification(options);
    return Boolean(res?.ok);
  } catch {
    return false;
  }
}

export async function syncNativeSoundPrefs(
  soundEnabled: boolean,
  soundTone: string
): Promise<void> {
  if (!isNativeAndroid()) return;
  try {
    await JourneyNative.setSoundPrefs({ soundEnabled, soundTone });
  } catch {
    // Non-blocking
  }
}

export async function authenticateNativeDevice(
  title = 'Unlock Journey',
  subtitle = 'Confirm your identity to continue'
): Promise<boolean> {
  if (!isNativeAndroid()) return false;
  try {
    const res = await JourneyNative.authenticateDevice({ title, subtitle });
    return Boolean(res?.ok);
  } catch {
    return false;
  }
}

export async function syncNativePrayerAlarms(
  schedule: PrayerSchedule,
  enabled: boolean
): Promise<void> {
  if (!isNativeAndroid()) return;
  try {
    if (!enabled) {
      await JourneyNative.cancelPrayerAlarms();
      return;
    }
    await JourneyNative.schedulePrayerAlarms({
      fajr: schedule.fajr,
      dhuhr: schedule.dhuhr,
      asr: schedule.asr,
      maghrib: schedule.maghrib,
      isha: schedule.isha,
      enabled,
    });
  } catch {
    // Non-blocking
  }
}

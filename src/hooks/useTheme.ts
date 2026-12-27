import { useEffect, useState } from 'react';
import type { ThemePreference } from '../types';

const STORAGE_KEY = 'journey-theme';

function getSystemPrefersDark(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function applyThemeToDocument(preference: ThemePreference): boolean {
  const isDark = preference === 'dark' || (preference === 'system' && getSystemPrefersDark());
  const root = document.documentElement;
  root.classList.toggle('dark', isDark);

  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', isDark ? '#0F1612' : '#F6F3EC');
  }
  return isDark;
}

export function useTheme(initialPreference?: ThemePreference) {
  const [preference, setPreferenceState] = useState<ThemePreference>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY) as ThemePreference | null;
      if (saved === 'light' || saved === 'dark' || saved === 'system') return saved;
    } catch {
      // Ignore
    }
    return initialPreference ?? 'dark';
  });

  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof document === 'undefined') return false;
    return document.documentElement.classList.contains('dark');
  });

  useEffect(() => {
    if (initialPreference && initialPreference !== preference) {
      setPreferenceState(initialPreference);
    }
    // Only sync when remote/settings preference explicitly changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPreference]);

  useEffect(() => {
    setIsDark(applyThemeToDocument(preference));
    try {
      localStorage.setItem(STORAGE_KEY, preference);
    } catch {
      // Ignore
    }

    if (preference !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => setIsDark(applyThemeToDocument('system'));
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, [preference]);

  const setPreference = (next: ThemePreference) => {
    setPreferenceState(next);
  };

  return { preference, isDark, setPreference };
}

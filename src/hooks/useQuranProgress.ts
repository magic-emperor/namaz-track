import { useCallback, useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import type { QuranProgress } from '../types';
import { supabase } from '../lib/supabase';

const DEFAULT_PROGRESS: QuranProgress = {
  last_surah: 1,
  last_ayah: 1,
  reciter: 'ar.alafasy',
  last_page: 1,
  read_lang: 'arabic',
  audio_mode: 'ar-en',
};

function getLocalKey(userId?: string, demoMode?: boolean): string {
  if (demoMode) return 'journey-quran-progress-v2:demo';
  return userId ? `journey-quran-progress-v2:${userId}` : 'journey-quran-progress-v2';
}

function readLocal(key: string): QuranProgress {
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      return { ...DEFAULT_PROGRESS, ...(JSON.parse(raw) as Partial<QuranProgress>) };
    }
    // One-time fallback from legacy shared page key if present
    const legacyPage = Number(localStorage.getItem('journey-mushaf-page-v1'));
    if (legacyPage >= 1 && legacyPage <= 604) {
      return { ...DEFAULT_PROGRESS, last_page: legacyPage };
    }
  } catch {
    // Ignore
  }
  return DEFAULT_PROGRESS;
}

export function useQuranProgress(user: User | null, demoMode: boolean) {
  const storageKey = getLocalKey(user?.id, demoMode);
  const [progress, setProgress] = useState<QuranProgress>(() => readLocal(storageKey));

  // Reload per-user local cache when switching accounts (Instagram-style switch!)
  useEffect(() => {
    setProgress(readLocal(storageKey));
  }, [storageKey]);

  useEffect(() => {
    if (demoMode || !user || !supabase) return;
    let active = true;
    supabase
      .from('quran_progress')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (!active || !data) return;
        const loaded: QuranProgress = {
          last_surah: data.last_surah || 1,
          last_ayah: data.last_ayah || 1,
          reciter: data.reciter || 'ar.alafasy',
          last_page: data.last_page || 1,
          read_lang: data.read_lang || 'arabic',
          audio_mode: data.audio_mode || 'ar-en',
        };
        setProgress(loaded);
        try {
          localStorage.setItem(storageKey, JSON.stringify(loaded));
        } catch {
          // Ignore
        }
      });
    return () => {
      active = false;
    };
  }, [demoMode, storageKey, user]);

  const updateProgress = useCallback(
    async (patch: Partial<QuranProgress>) => {
      setProgress((prev) => {
        const next: QuranProgress = { ...prev, ...patch };
        try {
          localStorage.setItem(storageKey, JSON.stringify(next));
        } catch {
          // Ignore
        }
        if (!demoMode && user && supabase) {
          void supabase
            .from('quran_progress')
            .upsert({ user_id: user.id, ...next }, { onConflict: 'user_id' })
            .then(() => {});
        }
        return next;
      });
    },
    [demoMode, storageKey, user]
  );

  return { progress, updateProgress };
}

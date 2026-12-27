import { useCallback, useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import type { QuranProgress } from '../types';
import { supabase } from '../lib/supabase';

const LOCAL_KEY = 'journey-quran-progress-v1';

const DEFAULT_PROGRESS: QuranProgress = {
  last_surah: 1,
  last_ayah: 1,
  reciter: 'ar.alafasy',
};

export function useQuranProgress(user: User | null, demoMode: boolean) {
  const [progress, setProgress] = useState<QuranProgress>(() => {
    try {
      const raw = localStorage.getItem(LOCAL_KEY);
      if (raw) return JSON.parse(raw) as QuranProgress;
    } catch {
      // Ignore
    }
    return DEFAULT_PROGRESS;
  });

  useEffect(() => {
    if (demoMode || !user || !supabase) return;
    supabase
      .from('quran_progress')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (data) {
          const loaded: QuranProgress = {
            last_surah: data.last_surah || 1,
            last_ayah: data.last_ayah || 1,
            reciter: data.reciter || 'ar.alafasy',
          };
          setProgress(loaded);
          try {
            localStorage.setItem(LOCAL_KEY, JSON.stringify(loaded));
          } catch {
            // Ignore
          }
        }
      });
  }, [demoMode, user]);

  const updateProgress = useCallback(
    async (patch: Partial<QuranProgress>) => {
      setProgress((prev) => {
        const next = { ...prev, ...patch };
        try {
          localStorage.setItem(LOCAL_KEY, JSON.stringify(next));
        } catch {
          // Ignore
        }
        if (!demoMode && user && supabase) {
          void supabase
            .from('quran_progress')
            .upsert({ user_id: user.id, ...next }, { onConflict: 'user_id' });
        }
        return next;
      });
    },
    [demoMode, user]
  );

  return { progress, updateProgress };
}

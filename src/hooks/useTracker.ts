import { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import type {
  DayEntry,
  EntriesMap,
  Payment,
  SyncState,
  UserSettings,
} from '../types';
import { toLocalISO } from '../lib/dates';
import { supabase } from '../lib/supabase';
import {
  defaultSettings,
  loadDemoData,
  loadPendingEntries,
  resetDemoData,
  saveDemoData,
  savePendingEntries,
} from '../lib/storage';

interface UseTrackerParams {
  user: User | null;
  demoMode: boolean;
}

async function fetchAllRows<T>(table: 'entries' | 'payments'): Promise<T[]> {
  if (!supabase) return [];
  const orderCol = table === 'entries' ? 'day' : 'paid_on';
  const out: T[] = [];
  let offset = 0;

  for (;;) {
    const { data, error } = await supabase
      .from(table)
      .select('*')
      .order(orderCol, { ascending: true })
      .range(offset, offset + 999);

    if (error) throw error;
    const rows = (data ?? []) as T[];
    out.push(...rows);
    if (rows.length < 1000) return out;
    offset += 1000;
  }
}

export function useTracker({ user, demoMode }: UseTrackerParams) {
  const [today, setToday] = useState<string>(() => toLocalISO());
  const [selectedDay, setSelectedDay] = useState<string>(() => toLocalISO());
  const [entries, setEntries] = useState<EntriesMap>({});
  const [payments, setPayments] = useState<Payment[]>([]);
  const [settings, setSettings] = useState<UserSettings>(() => defaultSettings());
  const [loading, setLoading] = useState<boolean>(true);
  const [syncState, setSyncState] = useState<SyncState>('idle');
  const [pendingCount, setPendingCount] = useState<number>(0);

  const dirtyRef = useRef<EntriesMap>({});
  const flushTimerRef = useRef<number | null>(null);
  const flushingRef = useRef<boolean>(false);
  const userIdRef = useRef<string | null>(null);
  const entriesRef = useRef<EntriesMap>({});
  const paymentsRef = useRef<Payment[]>([]);
  const settingsRef = useRef<UserSettings>(defaultSettings());
  const hasSettingsTableRef = useRef<boolean>(true);

  entriesRef.current = entries;
  paymentsRef.current = payments;
  settingsRef.current = settings;
  userIdRef.current = user?.id ?? null;

  const persistDemo = useCallback(
    (nextEntries?: EntriesMap, nextPayments?: Payment[], nextSettings?: UserSettings) => {
      if (!demoMode) return;
      saveDemoData({
        entries: nextEntries ?? entriesRef.current,
        payments: nextPayments ?? paymentsRef.current,
        settings: nextSettings ?? settingsRef.current,
      });
    },
    [demoMode]
  );

  const flushPending = useCallback(async () => {
    const uid = userIdRef.current;
    if (!uid || !supabase || demoMode || flushingRef.current) return;

    const keys = Object.keys(dirtyRef.current);
    if (keys.length === 0) return;

    flushingRef.current = true;
    setSyncState('saving');

    for (const day of keys) {
      const snapshot = dirtyRef.current[day];
      const { error } = await supabase
        .from('entries')
        .upsert({ user_id: uid, day, data: snapshot }, { onConflict: 'user_id,day' });

      if (error) {
        setSyncState(navigator.onLine ? 'error' : 'offline');
        break;
      }

      if (dirtyRef.current[day] === snapshot) {
        delete dirtyRef.current[day];
      }
    }

    savePendingEntries(uid, dirtyRef.current);
    const remaining = Object.keys(dirtyRef.current).length;
    setPendingCount(remaining);
    flushingRef.current = false;

    if (remaining === 0) {
      setSyncState('saved');
    }
  }, [demoMode]);

  const loadRemoteData = useCallback(async () => {
    if (demoMode) {
      const demo = loadDemoData();
      setEntries(demo.entries);
      setPayments(demo.payments);
      setSettings(demo.settings);
      setSyncState('idle');
      setPendingCount(0);
      setLoading(false);
      return;
    }

    if (!user || !supabase) {
      setLoading(false);
      return;
    }

    setLoading(true);
    dirtyRef.current = loadPendingEntries(user.id);
    setPendingCount(Object.keys(dirtyRef.current).length);

    try {
      await flushPending();

      const [entryRows, paymentRows] = await Promise.all([
        fetchAllRows<{ day: string; data: DayEntry }>('entries'),
        fetchAllRows<Payment>('payments'),
      ]);

      const nextEntries: EntriesMap = {};
      for (const row of entryRows) {
        nextEntries[row.day] = row.data ?? {};
      }
      // Overlay unsynced local edits so nothing is ever lost
      for (const [day, val] of Object.entries(dirtyRef.current)) {
        nextEntries[day] = val;
      }

      setEntries(nextEntries);
      setPayments(
        [...paymentRows].sort((a, b) => (a.paid_on < b.paid_on ? 1 : a.paid_on > b.paid_on ? -1 : 0))
      );

      // Load user_settings gracefully (supports both upgraded and original schema)
      let startFallback =
        (typeof user.user_metadata?.start === 'string' && user.user_metadata.start) ||
        toLocalISO();

      const { data: settingsRow, error: settingsError } = await supabase
        .from('user_settings')
        .select('*')
        .eq('user_id', user.id)
        .maybeSingle();

      if (settingsError) {
        // Table may not exist yet if user stayed on original schema.sql
        hasSettingsTableRef.current = false;
        if (!user.user_metadata?.start) {
          await supabase.auth.updateUser({ data: { start: startFallback } });
        }
        setSettings(defaultSettings(startFallback));
      } else if (settingsRow) {
        hasSettingsTableRef.current = true;
        setSettings({
          sadqah_enabled: settingsRow.sadqah_enabled ?? true,
          sadqah_rate: Number(settingsRow.sadqah_rate ?? 10),
          currency_symbol: settingsRow.currency_symbol || '₹',
          currency_code: settingsRow.currency_code || 'INR',
          start_date: settingsRow.start_date || startFallback,
          show_hijri: settingsRow.show_hijri ?? true,
          theme: settingsRow.theme || 'dark',
          partner_name: settingsRow.partner_name ?? null,
        });
      } else {
        hasSettingsTableRef.current = true;
        const fresh = defaultSettings(startFallback);
        setSettings(fresh);
        await supabase.from('user_settings').upsert({ user_id: user.id, ...fresh });
      }

      setSyncState(Object.keys(dirtyRef.current).length > 0 ? 'offline' : 'saved');
    } catch {
      setSyncState('offline');
    } finally {
      setLoading(false);
    }
  }, [demoMode, flushPending, user]);

  useEffect(() => {
    void loadRemoteData();
  }, [loadRemoteData]);

  // Keep `today` current across midnight and retry dirty writes on reconnect/focus
  useEffect(() => {
    const refresh = () => {
      if (document.hidden) return;
      const nowIso = toLocalISO();
      setToday((prev) => {
        if (prev !== nowIso) {
          setSelectedDay((sel) => (sel === prev ? nowIso : sel));
        }
        return nowIso;
      });
      if (!demoMode && Object.keys(dirtyRef.current).length > 0) {
        void flushPending();
      }
    };

    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('online', refresh);
    const interval = window.setInterval(() => {
      if (!demoMode && Object.keys(dirtyRef.current).length > 0) {
        void flushPending();
      }
    }, 15000);

    return () => {
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('online', refresh);
      window.clearInterval(interval);
    };
  }, [demoMode, flushPending]);

  // Cleanup debounce timer on unmount
  useEffect(() => {
    return () => {
      if (flushTimerRef.current !== null) {
        window.clearTimeout(flushTimerRef.current);
      }
    };
  }, []);

  const updateDayEntry = useCallback(
    (day: string, updater: (draft: DayEntry) => void) => {
      const current = entriesRef.current[day] ?? {};
      const draft: DayEntry = structuredClone(current);
      updater(draft);

      const nextEntries: EntriesMap = { ...entriesRef.current, [day]: draft };
      setEntries(nextEntries);

      if (demoMode) {
        persistDemo(nextEntries);
        setSyncState('saved');
        return;
      }

      const uid = userIdRef.current;
      if (!uid) return;

      dirtyRef.current = { ...dirtyRef.current, [day]: draft };
      savePendingEntries(uid, dirtyRef.current);
      setPendingCount(Object.keys(dirtyRef.current).length);
      setSyncState('saving');

      if (flushTimerRef.current !== null) {
        window.clearTimeout(flushTimerRef.current);
      }
      flushTimerRef.current = window.setTimeout(() => {
        void flushPending();
      }, 550);
    },
    [demoMode, flushPending, persistDemo]
  );

  const addPayment = useCallback(
    async (amount: number, paidOn: string, note?: string): Promise<string | null> => {
      const cleanAmount = Math.floor(amount);
      if (!Number.isFinite(cleanAmount) || cleanAmount <= 0) {
        return 'Please enter a valid positive amount.';
      }
      const cleanNote = note?.trim() || null;

      if (demoMode) {
        const created: Payment = {
          id: `demo-pay-${Date.now()}`,
          amount: cleanAmount,
          paid_on: paidOn,
          note: cleanNote,
          created_at: new Date().toISOString(),
        };
        const next = [created, ...paymentsRef.current].sort((a, b) =>
          a.paid_on < b.paid_on ? 1 : a.paid_on > b.paid_on ? -1 : 0
        );
        setPayments(next);
        persistDemo(undefined, next);
        return null;
      }

      if (!supabase || !user) return 'Not signed in.';
      setSyncState('saving');

      // Try inserting with note; gracefully fall back if original schema lacks `note` column
      let res = await supabase
        .from('payments')
        .insert({ amount: cleanAmount, paid_on: paidOn, note: cleanNote })
        .select()
        .single();

      if (res.error && cleanNote === null) {
        res = await supabase
          .from('payments')
          .insert({ amount: cleanAmount, paid_on: paidOn })
          .select()
          .single();
      } else if (res.error && /note/i.test(res.error.message)) {
        res = await supabase
          .from('payments')
          .insert({ amount: cleanAmount, paid_on: paidOn })
          .select()
          .single();
      }

      if (res.error || !res.data) {
        setSyncState('error');
        return res.error?.message ?? 'Could not record payment.';
      }

      const created = res.data as Payment;
      setPayments((prev) =>
        [created, ...prev].sort((a, b) =>
          a.paid_on < b.paid_on ? 1 : a.paid_on > b.paid_on ? -1 : 0
        )
      );
      setSyncState('saved');
      return null;
    },
    [demoMode, persistDemo, user]
  );

  const deletePayment = useCallback(
    async (id: string): Promise<string | null> => {
      if (demoMode) {
        const next = paymentsRef.current.filter((p) => p.id !== id);
        setPayments(next);
        persistDemo(undefined, next);
        return null;
      }

      if (!supabase || !user) return 'Not signed in.';
      setSyncState('saving');
      const { error } = await supabase.from('payments').delete().eq('id', id);
      if (error) {
        setSyncState('error');
        return error.message;
      }
      setPayments((prev) => prev.filter((p) => p.id !== id));
      setSyncState('saved');
      return null;
    },
    [demoMode, persistDemo, user]
  );

  const updateSettings = useCallback(
    async (patch: Partial<UserSettings>): Promise<string | null> => {
      const next: UserSettings = { ...settingsRef.current, ...patch };
      setSettings(next);

      if (demoMode) {
        persistDemo(undefined, undefined, next);
        return null;
      }

      if (!supabase || !user) return null;

      if (hasSettingsTableRef.current) {
        setSyncState('saving');
        const { error } = await supabase
          .from('user_settings')
          .upsert({ user_id: user.id, ...next }, { onConflict: 'user_id' });
        if (error) {
          setSyncState('error');
          return error.message;
        }
        setSyncState('saved');
      } else if (patch.start_date) {
        await supabase.auth.updateUser({ data: { start: patch.start_date } });
      }
      return null;
    },
    [demoMode, persistDemo, user]
  );

  const handleResetDemo = useCallback(() => {
    if (!demoMode) return;
    const fresh = resetDemoData();
    setEntries(fresh.entries);
    setPayments(fresh.payments);
    setSettings(fresh.settings);
    setSelectedDay(toLocalISO());
  }, [demoMode]);

  const exportJson = useCallback(() => {
    const payload = {
      exported_at: new Date().toISOString(),
      settings: settingsRef.current,
      entries: entriesRef.current,
      payments: paymentsRef.current,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `my-journey-to-allah-${toLocalISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, []);

  const goToDay = useCallback(
    (day: string) => {
      if (!day || day > today) return;
      setSelectedDay(day);
    },
    [today]
  );

  return {
    today,
    selectedDay,
    entries,
    payments,
    settings,
    loading,
    syncState,
    pendingCount,
    goToDay,
    updateDayEntry,
    addPayment,
    deletePayment,
    updateSettings,
    flushPending,
    reload: loadRemoteData,
    exportJson,
    resetDemo: handleResetDemo,
  };
}

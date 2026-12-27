import { useCallback, useEffect, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { rememberAccount } from '../lib/profiles';

const DEMO_ACTIVE_KEY = 'journey-demo-active';

export function useAuth() {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);
  const [demoMode, setDemoMode] = useState<boolean>(() => {
    if (isSupabaseConfigured) return false;
    try {
      return localStorage.getItem(DEMO_ACTIVE_KEY) === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    let mounted = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      if (data.session?.user?.email) {
        rememberAccount(data.session.user.email);
      }
      setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      if (nextSession?.user?.email) {
        rememberAccount(nextSession.user.email);
      }
      setLoading(false);
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    if (!supabase) {
      return { error: 'Supabase is not configured yet.' };
    }
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    return { error: error ? error.message : null };
  }, []);

  const signOut = useCallback(async () => {
    if (demoMode) {
      try {
        localStorage.removeItem(DEMO_ACTIVE_KEY);
      } catch {
        // Ignore
      }
      setDemoMode(false);
      return;
    }
    if (!supabase) return;
    await supabase.auth.signOut();
  }, [demoMode]);

  const enterDemoMode = useCallback(() => {
    try {
      localStorage.setItem(DEMO_ACTIVE_KEY, '1');
    } catch {
      // Ignore
    }
    setDemoMode(true);
  }, []);

  const user: User | null = session?.user ?? null;

  return {
    user,
    session,
    loading,
    demoMode,
    isSupabaseConfigured,
    signIn,
    signOut,
    enterDemoMode,
  };
}

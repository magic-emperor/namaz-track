import { useCallback, useEffect, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  clearAccountSession,
  forgetAccount,
  isDisplayNameLocked,
  loadSavedAccounts,
  rememberAccount,
  type SavedAccount,
} from '../lib/profiles';

const DEMO_ACTIVE_KEY = 'journey-demo-active';
const DEMO_NAME_KEY = 'journey-demo-name-v1';

export function useAuth() {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);
  const [savedAccounts, setSavedAccounts] = useState<SavedAccount[]>(() => loadSavedAccounts());
  const [demoMode, setDemoMode] = useState<boolean>(() => {
    if (isSupabaseConfigured) return false;
    try {
      return localStorage.getItem(DEMO_ACTIVE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [demoName, setDemoName] = useState<{ name: string; locked: boolean }>(() => {
    try {
      const raw = localStorage.getItem(DEMO_NAME_KEY);
      if (raw) return JSON.parse(raw) as { name: string; locked: boolean };
    } catch {
      // Ignore
    }
    return { name: 'Preview', locked: false };
  });

  const syncAccountCache = useCallback((nextSession: Session | null) => {
    const u = nextSession?.user;
    if (!u?.email || !nextSession) return;
    const metaName =
      typeof u.user_metadata?.display_name === 'string' ? u.user_metadata.display_name : undefined;
    const metaLocked = u.user_metadata?.name_locked === true ? true : undefined;
    const updated = rememberAccount(u.email, metaName, metaLocked, {
      accessToken: nextSession.access_token,
      refreshToken: nextSession.refresh_token,
    });
    setSavedAccounts(updated);
  }, []);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    let mounted = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      syncAccountCache(data.session);
      setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      syncAccountCache(nextSession);
      setLoading(false);
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [syncAccountCache]);

  const signIn = useCallback(async (email: string, password: string, preferredName?: string) => {
    if (!supabase) {
      return { error: 'Supabase is not configured yet.' };
    }
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) return { error: error.message };

    const cleanName = preferredName?.trim();
    const userObj = data.user;
    if (userObj?.email && data.session) {
      const alreadyLocked =
        userObj.user_metadata?.name_locked === true || isDisplayNameLocked(userObj.email);
      const existingMetaName =
        typeof userObj.user_metadata?.display_name === 'string'
          ? userObj.user_metadata.display_name.trim()
          : '';

      if (cleanName && !alreadyLocked) {
        const nextMeta = await supabase.auth.updateUser({
          data: { display_name: cleanName, name_locked: false },
        });
        const nextUser = nextMeta.data.user ?? userObj;
        const nextSession = { ...data.session, user: nextUser };
        setSession(nextSession);
        setSavedAccounts(
          rememberAccount(userObj.email, cleanName, false, {
            accessToken: nextSession.access_token,
            refreshToken: nextSession.refresh_token,
          })
        );
      } else {
        setSavedAccounts(
          rememberAccount(userObj.email, existingMetaName || undefined, alreadyLocked, {
            accessToken: data.session.access_token,
            refreshToken: data.session.refresh_token,
          })
        );
      }
    }

    return { error: null };
  }, []);

  /**
   * Instagram-style instant switch using saved device session tokens (no password required!).
   */
  const switchToSavedAccount = useCallback(
    async (account: SavedAccount): Promise<{ error: string | null; needsPassword?: boolean }> => {
      if (!supabase) return { error: 'Supabase is not configured.' };
      if (!account.refreshToken || !account.accessToken) {
        return { error: 'Please sign in once to save this account for quick switching.', needsPassword: true };
      }

      // Preserve the current account's latest tokens BEFORE switching away (do NOT revoke via signOut)
      if (session?.user?.email) {
        syncAccountCache(session);
      }

      const { data, error } = await supabase.auth.setSession({
        access_token: account.accessToken,
        refresh_token: account.refreshToken,
      });

      if (error || !data.session) {
        setSavedAccounts(clearAccountSession(account.email));
        return {
          error: 'Saved session expired — please enter your password once to reconnect.',
          needsPassword: true,
        };
      }

      setSession(data.session);
      syncAccountCache(data.session);
      return { error: null };
    },
    [session, syncAccountCache]
  );

  const removeSavedAccount = useCallback((email: string) => {
    setSavedAccounts(forgetAccount(email));
  }, []);

  /**
   * Opens the sign-in screen to add/switch accounts WITHOUT revoking the current account's saved session.
   */
  const openAccountSwitcher = useCallback(() => {
    if (session?.user?.email) {
      syncAccountCache(session);
    }
    setSession(null);
  }, [session, syncAccountCache]);

  const updateDisplayName = useCallback(
    async (newName: string): Promise<string | null> => {
      const clean = newName.trim().slice(0, 24);
      if (!clean) return 'Please enter a display name.';

      if (demoMode) {
        if (demoName.locked) return 'Display name can only be edited once.';
        const next = { name: clean, locked: true };
        setDemoName(next);
        try {
          localStorage.setItem(DEMO_NAME_KEY, JSON.stringify(next));
        } catch {
          // Ignore
        }
        return null;
      }

      if (!supabase || !session?.user) return 'Not signed in.';
      const u = session.user;
      if (isDisplayNameLocked(u.email, u.user_metadata?.name_locked === true)) {
        return 'Display name can only be edited once.';
      }

      const { data, error } = await supabase.auth.updateUser({
        data: { display_name: clean, name_locked: true },
      });
      if (error) return error.message;
      if (data.user) {
        const nextSession = { ...session, user: data.user };
        setSession(nextSession);
        if (data.user.email) {
          setSavedAccounts(
            rememberAccount(data.user.email, clean, true, {
              accessToken: nextSession.access_token,
              refreshToken: nextSession.refresh_token,
            })
          );
        }
      }
      return null;
    },
    [demoMode, demoName.locked, session]
  );

  const updatePartnerName = useCallback(
    async (newPartnerName: string): Promise<string | null> => {
      const clean = newPartnerName.trim().slice(0, 24);
      if (demoMode) {
        try {
          if (clean) localStorage.setItem('journey-partner-name-demo', clean);
          else localStorage.removeItem('journey-partner-name-demo');
        } catch {
          // Ignore
        }
        return null;
      }
      if (!supabase || !session?.user) return 'Not signed in.';
      const { data, error } = await supabase.auth.updateUser({
        data: { partner_name: clean || null },
      });
      if (error) return error.message;
      if (data.user) {
        const nextSession = { ...session, user: data.user };
        setSession(nextSession);
      }
      return null;
    },
    [demoMode, session]
  );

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
    if (session?.user?.email) {
      setSavedAccounts(clearAccountSession(session.user.email));
    }
    if (!supabase) return;
    await supabase.auth.signOut({ scope: 'local' });
  }, [demoMode, session?.user?.email]);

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
    savedAccounts,
    demoMode,
    demoName,
    isSupabaseConfigured,
    signIn,
    switchToSavedAccount,
    removeSavedAccount,
    openAccountSwitcher,
    updateDisplayName,
    updatePartnerName,
    signOut,
    enterDemoMode,
  };
}

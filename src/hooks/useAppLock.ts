import { useCallback, useEffect, useRef, useState } from 'react';
import { authenticateNativeDevice, isNativeAndroid } from '../lib/nativeBridge';

export type AppLockMethod = 'pin' | 'biometric' | 'both';
export type AppLockTimeoutSec = 0 | 60 | 300 | 900 | -1; // -1 = only on cold restart

export interface AppLockPrefs {
  enabled: boolean;
  method: AppLockMethod;
  timeoutSec: AppLockTimeoutSec;
  pinHash: string | null;
  pinSalt: string | null;
}

const STORAGE_KEY = 'journey-app-lock-v1';

const DEFAULT_PREFS: AppLockPrefs = {
  enabled: false,
  method: 'pin',
  timeoutSec: 60,
  pinHash: null,
  pinSalt: null,
};

function loadPrefs(): AppLockPrefs {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<AppLockPrefs>;
    return {
      enabled: Boolean(parsed.enabled),
      method:
        parsed.method === 'biometric' || parsed.method === 'both' || parsed.method === 'pin'
          ? parsed.method
          : 'pin',
      timeoutSec:
        parsed.timeoutSec === 0 ||
        parsed.timeoutSec === 60 ||
        parsed.timeoutSec === 300 ||
        parsed.timeoutSec === 900 ||
        parsed.timeoutSec === -1
          ? parsed.timeoutSec
          : 60,
      pinHash: typeof parsed.pinHash === 'string' ? parsed.pinHash : null,
      pinSalt: typeof parsed.pinSalt === 'string' ? parsed.pinSalt : null,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

function savePrefs(next: AppLockPrefs) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore
  }
}

async function hashPin(pin: string, salt: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const bytes = new TextEncoder().encode(`journey-lock:${salt}:${pin}`);
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Minimal fallback hash for non-secure contexts
  let h = 5381;
  const s = `${salt}:${pin}`;
  for (let i = 0; i < s.length; i++) h = (h * 33) ^ s.charCodeAt(i);
  return (h >>> 0).toString(16);
}

function randomSalt(): string {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const arr = new Uint8Array(12);
    crypto.getRandomValues(arr);
    return Array.from(arr)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return String(Date.now());
}

export function useAppLock() {
  const [prefs, setPrefs] = useState<AppLockPrefs>(() => loadPrefs());
  const [isLocked, setIsLocked] = useState<boolean>(() => {
    const initial = loadPrefs();
    return initial.enabled && (initial.method === 'biometric' || Boolean(initial.pinHash));
  });
  const backgroundedAtRef = useRef<number | null>(null);
  const nativeAuthInProgressRef = useRef<boolean>(false);

  const updatePrefs = useCallback((patch: Partial<AppLockPrefs>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      savePrefs(next);
      return next;
    });
  }, []);

  const setPin = useCallback(async (pin: string) => {
    const salt = randomSalt();
    const hash = await hashPin(pin, salt);
    setPrefs((prev) => {
      const next: AppLockPrefs = { ...prev, pinHash: hash, pinSalt: salt };
      savePrefs(next);
      return next;
    });
  }, []);

  const verifyPin = useCallback(
    async (pin: string): Promise<boolean> => {
      if (!prefs.pinHash || !prefs.pinSalt) return false;
      const attempt = await hashPin(pin, prefs.pinSalt);
      if (attempt === prefs.pinHash) {
        setIsLocked(false);
        return true;
      }
      return false;
    },
    [prefs.pinHash, prefs.pinSalt]
  );

  const unlockWithBiometric = useCallback(async (): Promise<boolean> => {
    if (!isNativeAndroid()) return false;
    nativeAuthInProgressRef.current = true;
    try {
      const ok = await authenticateNativeDevice(
        'Unlock Journey',
        'Confirm your fingerprint, face, or screen lock'
      );
      if (ok) setIsLocked(false);
      return ok;
    } finally {
      window.setTimeout(() => {
        nativeAuthInProgressRef.current = false;
      }, 600);
    }
  }, []);

  const lockNow = useCallback(() => {
    if (prefs.enabled && (prefs.method === 'biometric' || Boolean(prefs.pinHash))) {
      setIsLocked(true);
    }
  }, [prefs.enabled, prefs.method, prefs.pinHash]);

  // Auto-lock according to user's chosen timeout whenever app goes to background
  useEffect(() => {
    if (!prefs.enabled || prefs.timeoutSec === -1) return;
    if (prefs.method !== 'biometric' && !prefs.pinHash) return;

    const onVis = () => {
      if (nativeAuthInProgressRef.current) return;
      if (document.visibilityState === 'hidden') {
        backgroundedAtRef.current = Date.now();
      } else if (document.visibilityState === 'visible') {
        const leftAt = backgroundedAtRef.current;
        backgroundedAtRef.current = null;
        if (leftAt === null) return;
        const elapsedSec = (Date.now() - leftAt) / 1000;
        if (elapsedSec >= prefs.timeoutSec) {
          setIsLocked(true);
        }
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [prefs.enabled, prefs.method, prefs.pinHash, prefs.timeoutSec]);

  return {
    prefs,
    isLocked,
    hasPin: Boolean(prefs.pinHash),
    supportsBiometric: isNativeAndroid(),
    updatePrefs,
    setPin,
    verifyPin,
    unlockWithBiometric,
    lockNow,
  };
}

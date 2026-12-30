import { useCallback, useEffect, useState } from 'react';
import { CapacitorUpdater } from '@capgo/capacitor-updater';
import { isNativeAndroid } from '../lib/nativeBridge';

const OTA_MANIFEST_URL = 'https://namaz-quran-sadqa.vercel.app/ota/version.json';
const OTA_BUILD_KEY = 'journey-ota-build-v1';
const OTA_VERSION_KEY = 'journey-ota-version-v1';
export const BASE_OTA_BUILD = 1;
export const BASE_OTA_VERSION = '1.4.3.0';

export interface OtaUpdateInfo {
  version: string;
  build: number;
  url: string;
  notes?: string;
}

function readCurrentBuild(): number {
  try {
    const saved = Number(localStorage.getItem(OTA_BUILD_KEY) || 0);
    return Math.max(BASE_OTA_BUILD, Number.isFinite(saved) ? saved : 0);
  } catch {
    return BASE_OTA_BUILD;
  }
}

function readCurrentVersion(): string {
  try {
    return localStorage.getItem(OTA_VERSION_KEY) || BASE_OTA_VERSION;
  } catch {
    return BASE_OTA_VERSION;
  }
}

export function useOtaUpdater() {
  const nativeApp = isNativeAndroid();
  const [currentVersion, setCurrentVersion] = useState<string>(() => readCurrentVersion());
  const [available, setAvailable] = useState<OtaUpdateInfo | null>(null);
  const [checking, setChecking] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [dismissedBuild, setDismissedBuild] = useState<number>(0);

  // Confirm to @capgo/capacitor-updater that this bundle booted cleanly (prevents auto-rollback)
  useEffect(() => {
    if (!nativeApp) return;
    void CapacitorUpdater.notifyAppReady().catch(() => {});
  }, [nativeApp]);

  const checkForUpdate = useCallback(
    async (manual = false): Promise<boolean> => {
      if (!nativeApp) {
        if (manual) {
          setStatusMsg('Web/PWA updates automatically on refresh.');
          window.setTimeout(() => setStatusMsg(null), 2800);
        }
        return false;
      }
      setChecking(true);
      if (manual) setStatusMsg('Checking for updates…');
      try {
        const res = await fetch(`${OTA_MANIFEST_URL}?t=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) throw new Error('Could not reach update server.');
        const manifest = (await res.json()) as Partial<OtaUpdateInfo>;
        const remoteBuild = Number(manifest.build || 0);
        const currentBuild = readCurrentBuild();

        if (manifest.url && manifest.version && remoteBuild > currentBuild) {
          setAvailable({
            version: manifest.version,
            build: remoteBuild,
            url: manifest.url,
            notes: manifest.notes,
          });
          setDismissedBuild(0);
          if (manual) setStatusMsg(`Update ${manifest.version} available!`);
          return true;
        }
        if (manual) {
          setStatusMsg('You are on the latest version ✓');
          window.setTimeout(() => setStatusMsg(null), 2800);
        }
        return false;
      } catch {
        if (manual) {
          setStatusMsg('Could not check updates right now.');
          window.setTimeout(() => setStatusMsg(null), 2800);
        }
        return false;
      } finally {
        setChecking(false);
      }
    },
    [nativeApp]
  );

  // Check quietly on app start and whenever app returns to foreground
  useEffect(() => {
    if (!nativeApp) return;
    const t = window.setTimeout(() => void checkForUpdate(false), 2500);
    const onVis = () => {
      if (document.visibilityState === 'visible') {
        void checkForUpdate(false);
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [checkForUpdate, nativeApp]);

  const applyUpdate = useCallback(async () => {
    if (!nativeApp || !available || downloading) return;
    setDownloading(true);
    setStatusMsg(`Downloading ${available.version}…`);
    try {
      const bundle = await CapacitorUpdater.download({
        url: available.url,
        version: `${available.version}-b${available.build}`,
      });
      try {
        localStorage.setItem(OTA_BUILD_KEY, String(available.build));
        localStorage.setItem(OTA_VERSION_KEY, available.version);
      } catch {
        // Ignore
      }
      setCurrentVersion(available.version);
      setStatusMsg('Applying update…');
      await CapacitorUpdater.set({ id: bundle.id });
    } catch {
      setStatusMsg('Update download failed. Please retry.');
      setDownloading(false);
    }
  }, [available, downloading, nativeApp]);

  const dismissBanner = useCallback(() => {
    if (available) setDismissedBuild(available.build);
  }, [available]);

  return {
    nativeApp,
    currentVersion,
    available: available && available.build !== dismissedBuild ? available : null,
    checking,
    downloading,
    statusMsg,
    checkForUpdate,
    applyUpdate,
    dismissBanner,
  };
}

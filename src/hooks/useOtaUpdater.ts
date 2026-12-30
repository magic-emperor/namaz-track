import { useCallback, useEffect, useState } from 'react';
import { CapacitorUpdater } from '@capgo/capacitor-updater';
import { isNativeAndroid } from '../lib/nativeBridge';

const OTA_MANIFEST_URL = 'https://namaz-quran-sadqa.vercel.app/ota/version.json';
const OTA_BUILD_KEY = 'journey-ota-build-v1';
const OTA_VERSION_KEY = 'journey-ota-version-v1';
export const BASE_OTA_BUILD = 5;
export const BASE_OTA_VERSION = '1.4.3.4';

export interface OtaUpdateInfo {
  version: string;
  build: number;
  url: string;
  checksum?: string;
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
    const savedBuild = Number(localStorage.getItem(OTA_BUILD_KEY) || 0);
    if (!Number.isFinite(savedBuild) || savedBuild < BASE_OTA_BUILD) {
      return BASE_OTA_VERSION;
    }
    return localStorage.getItem(OTA_VERSION_KEY) || BASE_OTA_VERSION;
  } catch {
    return BASE_OTA_VERSION;
  }
}

export function useOtaUpdater() {
  const nativeApp = isNativeAndroid();
  const [currentVersion, setCurrentVersion] = useState<string>(() => readCurrentVersion());
  const [rawAvailable, setRawAvailable] = useState<OtaUpdateInfo | null>(null);
  const [checking, setChecking] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [hasError, setHasError] = useState(false);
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
      setHasError(false);
      if (manual) setStatusMsg('Checking for updates…');
      try {
        const res = await fetch(`${OTA_MANIFEST_URL}?t=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const manifest = (await res.json()) as Partial<OtaUpdateInfo>;
        const remoteBuild = Number(manifest.build || 0);
        const currentBuild = readCurrentBuild();

        if (manifest.url && manifest.version && remoteBuild > currentBuild) {
          setRawAvailable({
            version: manifest.version,
            build: remoteBuild,
            url: manifest.url,
            checksum: manifest.checksum,
            notes: manifest.notes,
          });
          if (manual) {
            setDismissedBuild(0);
            setStatusMsg(`Update ${manifest.version} available!`);
          }
          return true;
        }
        setRawAvailable(null);
        if (manual) {
          setStatusMsg('You are on the latest version ✓');
          window.setTimeout(() => setStatusMsg(null), 2800);
        }
        return false;
      } catch (err) {
        if (manual) {
          const detail = err instanceof Error ? err.message : 'Network error';
          setHasError(true);
          setStatusMsg(`Could not check updates (${detail}).`);
          window.setTimeout(() => setStatusMsg(null), 3500);
        }
        return false;
      } finally {
        setChecking(false);
      }
    },
    [nativeApp]
  );

  // Check automatically on app start and whenever app returns to foreground
  useEffect(() => {
    if (!nativeApp) return;
    const t = window.setTimeout(() => void checkForUpdate(false), 1800);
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
    if (!nativeApp || !rawAvailable || downloading) return;
    setDownloading(true);
    setHasError(false);
    setStatusMsg(`Downloading v${rawAvailable.version}…`);
    try {
      if (!rawAvailable.checksum) {
        throw new Error('Missing bundle checksum in update manifest.');
      }
      const cacheBustUrl = `${rawAvailable.url}${rawAvailable.url.includes('?') ? '&' : '?'}b=${rawAvailable.build}`;
      const bundle = await CapacitorUpdater.download({
        url: cacheBustUrl,
        version: `${rawAvailable.version}-b${rawAvailable.build}`,
        checksum: rawAvailable.checksum,
      });
      try {
        localStorage.setItem(OTA_BUILD_KEY, String(rawAvailable.build));
        localStorage.setItem(OTA_VERSION_KEY, rawAvailable.version);
      } catch {
        // Ignore
      }
      setCurrentVersion(rawAvailable.version);
      setStatusMsg('Applying update…');
      await CapacitorUpdater.set({ id: bundle.id });
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err || '');
      const clean = detail.replace(/\s+/g, ' ').trim().slice(0, 72);
      setHasError(true);
      setStatusMsg(clean ? `Update failed: ${clean}` : 'Update download failed. Please retry.');
      setDownloading(false);
    }
  }, [downloading, nativeApp, rawAvailable]);

  const dismissBanner = useCallback(() => {
    if (rawAvailable) setDismissedBuild(rawAvailable.build);
  }, [rawAvailable]);

  return {
    nativeApp,
    currentVersion,
    // Floating top banner respects dismissal; Settings keeps `rawAvailable` visible with its Update button!
    available: rawAvailable && rawAvailable.build !== dismissedBuild ? rawAvailable : null,
    rawAvailable,
    checking,
    downloading,
    hasError,
    statusMsg,
    checkForUpdate,
    applyUpdate,
    dismissBanner,
  };
}

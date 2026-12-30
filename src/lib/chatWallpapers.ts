export type WallpaperId =
  | 'default'
  | 'islamic-geo'
  | 'crescent-night'
  | 'sage-botanical'
  | 'warm-parchment'
  | 'solid-forest'
  | 'solid-cream'
  | 'custom';

export interface ChatWallpaperOption {
  id: Exclude<WallpaperId, 'custom'>;
  label: string;
  previewCss: string;
  backgroundCss: string;
  isLight?: boolean;
}

function svgPattern(svg: string): string {
  return `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`;
}

const GEO_TILE = svgPattern(
  `<svg xmlns="http://www.w3.org/2000/svg" width="84" height="84" viewBox="0 0 84 84" fill="none">
    <path d="M42 6l10 26 26 10-26 10-10 26-10-26L6 42l26-10L42 6z" stroke="#D4AF6A" stroke-width="0.9" stroke-opacity="0.24"/>
    <circle cx="42" cy="42" r="14" stroke="#A7C9A9" stroke-width="0.8" stroke-opacity="0.18"/>
    <circle cx="42" cy="42" r="2.2" fill="#D4AF6A" fill-opacity="0.22"/>
  </svg>`
);

const STARS_TILE = svgPattern(
  `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120" fill="none">
    <path d="M32 22a11 11 0 1 0 8 18 9 9 0 1 1-8-18z" fill="#E3C17B" fill-opacity="0.22"/>
    <circle cx="92" cy="28" r="1.4" fill="#F4E6C3" fill-opacity="0.32"/>
    <circle cx="64" cy="58" r="1.1" fill="#F4E6C3" fill-opacity="0.25"/>
    <circle cx="24" cy="90" r="1.2" fill="#E3C17B" fill-opacity="0.26"/>
    <circle cx="96" cy="94" r="1.6" fill="#F4E6C3" fill-opacity="0.28"/>
    <path d="M78 76l1.4 3 3 .4-2.2 2 .6 3-2.8-1.6-2.8 1.6.6-3-2.2-2 3-.4L78 76z" fill="#E3C17B" fill-opacity="0.2"/>
  </svg>`
);

const LEAF_TILE = svgPattern(
  `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100" fill="none">
    <path d="M22 76C34 56 50 38 74 22" stroke="#5E856B" stroke-width="1.2" stroke-opacity="0.22" stroke-linecap="round"/>
    <ellipse cx="38" cy="52" rx="7" ry="3.2" transform="rotate(-35 38 52)" fill="#6B9378" fill-opacity="0.16"/>
    <ellipse cx="52" cy="40" rx="6.5" ry="3" transform="rotate(-35 52 40)" fill="#6B9378" fill-opacity="0.14"/>
    <ellipse cx="46" cy="60" rx="6.5" ry="3" transform="rotate(25 46 60)" fill="#4D7359" fill-opacity="0.14"/>
    <ellipse cx="60" cy="48" rx="6" ry="2.8" transform="rotate(25 60 48)" fill="#4D7359" fill-opacity="0.12"/>
  </svg>`
);

const ARCH_TILE = svgPattern(
  `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96" fill="none">
    <path d="M24 88V48c0-18 14-30 24-36 10 6 24 18 24 36v40" stroke="#9B8152" stroke-width="1" stroke-opacity="0.22"/>
    <circle cx="48" cy="40" r="2.2" fill="#9B8152" fill-opacity="0.2"/>
  </svg>`
);

export const CHAT_WALLPAPERS: ChatWallpaperOption[] = [
  {
    id: 'default',
    label: 'Theme default',
    previewCss: 'var(--bg)',
    backgroundCss: 'var(--bg)',
  },
  {
    id: 'islamic-geo',
    label: 'Geometric',
    previewCss: `${GEO_TILE}, linear-gradient(160deg, #16241C 0%, #0E1712 100%)`,
    backgroundCss: `${GEO_TILE}, linear-gradient(160deg, #16241C 0%, #0E1712 100%)`,
  },
  {
    id: 'crescent-night',
    label: 'Night sky',
    previewCss: `${STARS_TILE}, linear-gradient(180deg, #111927 0%, #0A0F18 100%)`,
    backgroundCss: `${STARS_TILE}, linear-gradient(180deg, #111927 0%, #0A0F18 100%)`,
  },
  {
    id: 'sage-botanical',
    label: 'Sage leaf',
    previewCss: `${LEAF_TILE}, linear-gradient(160deg, #E8EFE5 0%, #D9E4D5 100%)`,
    backgroundCss: `${LEAF_TILE}, linear-gradient(160deg, #E8EFE5 0%, #D9E4D5 100%)`,
    isLight: true,
  },
  {
    id: 'warm-parchment',
    label: 'Arch cream',
    previewCss: `${ARCH_TILE}, linear-gradient(180deg, #F6F1E6 0%, #ECE4D3 100%)`,
    backgroundCss: `${ARCH_TILE}, linear-gradient(180deg, #F6F1E6 0%, #ECE4D3 100%)`,
    isLight: true,
  },
  {
    id: 'solid-forest',
    label: 'Deep forest',
    previewCss: 'linear-gradient(160deg, #18271E 0%, #0E1612 100%)',
    backgroundCss: 'linear-gradient(160deg, #18271E 0%, #0E1612 100%)',
  },
  {
    id: 'solid-cream',
    label: 'Warm ivory',
    previewCss: 'linear-gradient(180deg, #F4F0E6 0%, #E9E2D2 100%)',
    backgroundCss: 'linear-gradient(180deg, #F4F0E6 0%, #E9E2D2 100%)',
    isLight: true,
  },
];

const PREF_KEY = 'journey-chat-wallpaper-v1';
const WP_DB_NAME = 'journey-chat-wallpaper-db-v1';
const WP_STORE = 'wallpapers';

export interface ChatWallpaperPrefs {
  id: WallpaperId;
  dim: number; // 0 to 0.7 overlay dim so bubbles always stay crisp
}

export function loadWallpaperPrefs(): ChatWallpaperPrefs {
  try {
    const raw = localStorage.getItem(PREF_KEY);
    if (!raw) return { id: 'default', dim: 0.25 };
    const parsed = JSON.parse(raw) as Partial<ChatWallpaperPrefs>;
    return {
      id: (parsed.id as WallpaperId) || 'default',
      dim: typeof parsed.dim === 'number' ? Math.min(0.75, Math.max(0, parsed.dim)) : 0.25,
    };
  } catch {
    return { id: 'default', dim: 0.25 };
  }
}

export function saveWallpaperPrefs(prefs: ChatWallpaperPrefs): void {
  try {
    localStorage.setItem(PREF_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore
  }
}

function openWpDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(WP_DB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(WP_STORE)) {
          req.result.createObjectStore(WP_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveCustomWallpaper(file: File): Promise<string | null> {
  const db = await openWpDb();
  if (!db) return null;
  const ok = await new Promise<boolean>((resolve) => {
    try {
      const tx = db.transaction(WP_STORE, 'readwrite');
      tx.objectStore(WP_STORE).put(file, 'custom');
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
    } catch {
      db.close();
      resolve(false);
    }
  });
  return ok ? URL.createObjectURL(file) : null;
}

export async function loadCustomWallpaperUrl(): Promise<string | null> {
  const db = await openWpDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(WP_STORE, 'readonly');
      const req = tx.objectStore(WP_STORE).get('custom');
      req.onsuccess = () => {
        db.close();
        const blob = req.result as Blob | undefined;
        resolve(blob ? URL.createObjectURL(blob) : null);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

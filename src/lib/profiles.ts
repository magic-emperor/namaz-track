export interface SavedAccount {
  email: string;
  name: string;
  lastUsedAt: string;
  nameLocked?: boolean;
  accessToken?: string;
  refreshToken?: string;
}

const SAVED_ACCOUNTS_KEY = 'journey-saved-accounts-v1';

export function deriveDisplayName(email: string): string {
  const lower = email.trim().toLowerCase();
  if (lower.includes('faizan') || lower.includes('faizzan')) return 'Faizan';
  if (lower.includes('mehnaz')) return 'Mehnaz';

  const prefix = email.split('@')[0] ?? 'Member';
  const cleaned = prefix.replace(/[._-]+/g, ' ').trim();
  if (!cleaned) return 'Member';
  return cleaned
    .split(/\s+/)[0]
    .replace(/^./, (c) => c.toUpperCase());
}

export function loadSavedAccounts(): SavedAccount[] {
  try {
    const raw = localStorage.getItem(SAVED_ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SavedAccount[];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((a) => a && typeof a.email === 'string' && typeof a.name === 'string')
      .sort((a, b) => (a.lastUsedAt < b.lastUsedAt ? 1 : -1));
  } catch {
    return [];
  }
}

function writeSavedAccounts(accounts: SavedAccount[]): void {
  try {
    if (accounts.length === 0) {
      localStorage.removeItem(SAVED_ACCOUNTS_KEY);
    } else {
      localStorage.setItem(SAVED_ACCOUNTS_KEY, JSON.stringify(accounts));
    }
  } catch {
    // Ignore storage errors
  }
}

export function rememberAccount(
  email: string,
  preferredName?: string,
  nameLocked?: boolean,
  tokens?: { accessToken?: string; refreshToken?: string }
): SavedAccount[] {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail) return loadSavedAccounts();

  const existing = loadSavedAccounts();
  const previous = existing.find((a) => a.email.toLowerCase() === cleanEmail);
  const name = preferredName?.trim() || previous?.name || deriveDisplayName(cleanEmail);
  const locked = nameLocked ?? previous?.nameLocked ?? false;
  const accessToken = tokens?.accessToken ?? previous?.accessToken;
  const refreshToken = tokens?.refreshToken ?? previous?.refreshToken;

  const next: SavedAccount[] = [
    {
      email: cleanEmail,
      name,
      lastUsedAt: new Date().toISOString(),
      nameLocked: locked,
      accessToken,
      refreshToken,
    },
    ...existing.filter((a) => a.email.toLowerCase() !== cleanEmail),
  ];

  writeSavedAccounts(next);
  return next;
}

export function clearAccountSession(email: string): SavedAccount[] {
  const cleanEmail = email.trim().toLowerCase();
  const next = loadSavedAccounts().map((a) =>
    a.email.toLowerCase() === cleanEmail
      ? { ...a, accessToken: undefined, refreshToken: undefined }
      : a
  );
  writeSavedAccounts(next);
  return next;
}

export function forgetAccount(email: string): SavedAccount[] {
  const cleanEmail = email.trim().toLowerCase();
  const next = loadSavedAccounts().filter((a) => a.email.toLowerCase() !== cleanEmail);
  writeSavedAccounts(next);
  return next;
}

export function resolveDisplayName(
  email?: string | null,
  metadataName?: string | null
): string | null {
  if (metadataName?.trim()) return metadataName.trim();
  if (!email) return null;
  const cleanEmail = email.trim().toLowerCase();
  const saved = loadSavedAccounts().find((a) => a.email.toLowerCase() === cleanEmail);
  if (saved?.name) return saved.name;
  return deriveDisplayName(cleanEmail);
}

export function isDisplayNameLocked(
  email?: string | null,
  metadataLocked?: boolean | null
): boolean {
  if (metadataLocked === true) return true;
  if (!email) return false;
  const cleanEmail = email.trim().toLowerCase();
  return Boolean(loadSavedAccounts().find((a) => a.email.toLowerCase() === cleanEmail)?.nameLocked);
}

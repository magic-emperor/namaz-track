export interface QuickProfile {
  id: 'faizan' | 'mehnaz';
  name: string;
  initial: string;
  envEmail: string;
}

const PROFILE_EMAIL_PREFIX = 'journey-profile-email-';

export const QUICK_PROFILES: QuickProfile[] = [
  {
    id: 'faizan',
    name: 'Faizan',
    initial: 'F',
    envEmail: import.meta.env.VITE_FAIZAN_EMAIL?.trim() ?? '',
  },
  {
    id: 'mehnaz',
    name: 'Mehnaz',
    initial: 'M',
    envEmail: import.meta.env.VITE_MEHNAZ_EMAIL?.trim() ?? '',
  },
];

export function getSavedProfileEmail(profileId: QuickProfile['id']): string {
  const profile = QUICK_PROFILES.find((p) => p.id === profileId);
  if (profile?.envEmail) return profile.envEmail;
  try {
    return localStorage.getItem(`${PROFILE_EMAIL_PREFIX}${profileId}`)?.trim() ?? '';
  } catch {
    return '';
  }
}

export function saveProfileEmail(profileId: QuickProfile['id'], email: string): void {
  const clean = email.trim();
  if (!clean) return;
  try {
    localStorage.setItem(`${PROFILE_EMAIL_PREFIX}${profileId}`, clean);
  } catch {
    // Ignore storage errors
  }
}

export function resolveDisplayName(email?: string | null): string | null {
  if (!email) return null;
  const lower = email.trim().toLowerCase();
  for (const profile of QUICK_PROFILES) {
    const saved = getSavedProfileEmail(profile.id).toLowerCase();
    if (saved && saved === lower) return profile.name;
    if (lower.startsWith(`${profile.id}@`) || lower.includes(profile.id)) return profile.name;
  }
  return null;
}

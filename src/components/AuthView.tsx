import React, { useState } from 'react';
import { ArrowLeft, ChevronRight, Loader2, Lock } from 'lucide-react';
import {
  QUICK_PROFILES,
  getSavedProfileEmail,
  saveProfileEmail,
  type QuickProfile,
} from '../lib/profiles';

interface AuthViewProps {
  isSupabaseConfigured: boolean;
  onSignIn: (email: string, password: string) => Promise<{ error: string | null }>;
  onEnterDemo: () => void;
}

type Selection = QuickProfile | 'other' | null;

export const AuthView: React.FC<AuthViewProps> = ({
  isSupabaseConfigured,
  onSignIn,
  onEnterDemo,
}) => {
  const [selected, setSelected] = useState<Selection>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [editingEmail, setEditingEmail] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pickProfile = (profile: QuickProfile) => {
    const knownEmail = getSavedProfileEmail(profile.id);
    setSelected(profile);
    setEmail(knownEmail);
    setEditingEmail(!knownEmail);
    setPassword('');
    setError(null);
  };

  const pickOther = () => {
    setSelected('other');
    setEmail('');
    setEditingEmail(true);
    setPassword('');
    setError(null);
  };

  const goBack = () => {
    setSelected(null);
    setPassword('');
    setError(null);
    setEditingEmail(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    const res = await onSignIn(email, password);
    setSubmitting(false);

    if (res.error) {
      setError(res.error);
      return;
    }

    if (selected && selected !== 'other') {
      saveProfileEmail(selected.id, email);
    }
  };

  const activeProfile = selected && selected !== 'other' ? selected : null;

  return (
    <div className="mx-auto flex min-h-dvh max-w-[430px] flex-col justify-center px-5 py-10">
      <div className="mb-8">
        <h1 className="font-display text-[32px] leading-tight text-[var(--text)]">
          My Journey to Allah
        </h1>
        <p className="mt-1.5 text-[14px] text-[var(--text-muted)]">
          Consistency over perfection. Every Salah is a step closer to Allah.
        </p>
      </div>

      {!isSupabaseConfigured ? (
        <div className="space-y-4">
          <div className="card p-4 text-[13px] leading-relaxed text-[var(--text-muted)]">
            <p className="font-semibold text-[var(--text)] mb-1">Supabase setup pending</p>
            <p>
              Add <code className="text-[var(--text)]">VITE_SUPABASE_URL</code> and{' '}
              <code className="text-[var(--text)]">VITE_SUPABASE_ANON_KEY</code> to a{' '}
              <code className="text-[var(--text)]">.env</code> file to enable cloud sync.
            </p>
          </div>

          <button
            type="button"
            onClick={onEnterDemo}
            className="min-h-[50px] w-full rounded-[14px] font-semibold text-[15px] transition hover:opacity-95"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
          >
            Open preview
          </button>
          <p className="text-center text-[13px] text-[var(--text-muted)]">
            Uses sample data saved only in this browser.
          </p>
        </div>
      ) : selected === null ? (
        <div className="space-y-3">
          <p className="text-[13px] font-semibold text-[var(--text-muted)]">
            Select your profile
          </p>

          <div className="space-y-2.5">
            {QUICK_PROFILES.map((profile) => (
              <button
                key={profile.id}
                type="button"
                onClick={() => pickProfile(profile)}
                className="card flex w-full items-center justify-between px-4 py-4 text-left transition hover:border-[var(--accent)]"
              >
                <div className="flex items-center gap-3.5">
                  <span
                    className="flex h-11 w-11 items-center justify-center rounded-[14px] font-display text-[22px]"
                    style={{
                      backgroundColor: 'var(--accent-soft)',
                      color: 'var(--accent)',
                    }}
                  >
                    {profile.initial}
                  </span>
                  <div>
                    <div className="font-display text-[20px] leading-tight text-[var(--text)]">
                      {profile.name}
                    </div>
                    <div className="text-[12px] text-[var(--text-muted)]">
                      Private account · password protected
                    </div>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-[var(--text-muted)]" />
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={pickOther}
            className="mt-2 w-full rounded-[14px] py-2.5 text-center text-[13px] font-semibold text-[var(--text-muted)] transition hover:text-[var(--text)]"
          >
            Use another email
          </button>

          <p className="flex items-center justify-center gap-1.5 pt-2 text-[12px] text-[var(--text-muted)]">
            <Lock className="h-3.5 w-3.5" />
            Protected by Supabase Auth & Row Level Security
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <button
            type="button"
            onClick={goBack}
            className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[var(--text-muted)] transition hover:text-[var(--text)]"
          >
            <ArrowLeft className="h-4 w-4" />
            Switch profile
          </button>

          {activeProfile && (
            <div className="card flex items-center justify-between gap-3 px-4 py-3">
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] font-display text-[20px]"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    color: 'var(--accent)',
                  }}
                >
                  {activeProfile.initial}
                </span>
                <div className="min-w-0">
                  <div className="font-display text-[19px] leading-tight text-[var(--text)]">
                    {activeProfile.name}
                  </div>
                  {email && !editingEmail && (
                    <div className="truncate text-[12px] text-[var(--text-muted)]">{email}</div>
                  )}
                </div>
              </div>
              {email && !editingEmail && (
                <button
                  type="button"
                  onClick={() => setEditingEmail(true)}
                  className="shrink-0 text-[12px] font-semibold text-[var(--accent)] hover:underline"
                >
                  Change
                </button>
              )}
            </div>
          )}

          {editingEmail && (
            <label className="block">
              <span className="font-semibold text-[14px] text-[var(--text)]">Email</span>
              <input
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="field mt-1.5 text-[15px]"
              />
            </label>
          )}

          <label className="block">
            <span className="font-semibold text-[14px] text-[var(--text)]">Password</span>
            <input
              type="password"
              autoComplete="current-password"
              autoFocus={!editingEmail}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              className="field mt-1.5 text-[15px]"
            />
          </label>

          {error && (
            <p
              role="alert"
              className="rounded-[14px] px-3.5 py-2.5 text-[13px]"
              style={{ backgroundColor: 'var(--danger-soft)', color: 'var(--danger)' }}
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-[14px] font-semibold text-[15px] transition disabled:opacity-60"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Signing in…
              </>
            ) : activeProfile ? (
              `Continue as ${activeProfile.name}`
            ) : (
              'Sign in'
            )}
          </button>
        </form>
      )}
    </div>
  );
};

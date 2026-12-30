import React, { useState } from 'react';
import { ArrowLeft, ChevronRight, Loader2, X } from 'lucide-react';
import {
  forgetAccount,
  loadSavedAccounts,
  rememberAccount,
  type SavedAccount,
} from '../lib/profiles';
import { SiteFooter } from './SiteFooter';

interface AuthViewProps {
  isSupabaseConfigured: boolean;
  onSignIn: (email: string, password: string, preferredName?: string) => Promise<{ error: string | null }>;
  onSwitchAccount: (account: SavedAccount) => Promise<{ error: string | null; needsPassword?: boolean }>;
  onEnterDemo: () => void;
}

export const AuthView: React.FC<AuthViewProps> = ({
  isSupabaseConfigured,
  onSignIn,
  onSwitchAccount,
  onEnterDemo,
}) => {
  const [savedAccounts, setSavedAccounts] = useState<SavedAccount[]>(() => loadSavedAccounts());
  const [selected, setSelected] = useState<SavedAccount | null>(null);
  const [switchingEmail, setSwitchingEmail] = useState<string | null>(null);
  const [showEmailForm, setShowEmailForm] = useState<boolean>(() => loadSavedAccounts().length === 0);
  const [email, setEmail] = useState('');
  const [preferredName, setPreferredName] = useState('');
  const [showNameField, setShowNameField] = useState(false);
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pickAccount = async (account: SavedAccount) => {
    setError(null);
    if (account.refreshToken && account.accessToken) {
      setSwitchingEmail(account.email);
      const res = await onSwitchAccount(account);
      setSwitchingEmail(null);
      if (!res.error) return;
      if (!res.needsPassword) {
        setError(res.error);
        return;
      }
      setSavedAccounts(loadSavedAccounts());
      setError(res.error);
    }
    setSelected(account);
    setEmail(account.email);
    setPassword('');
    setShowEmailForm(false);
  };

  const openAnotherAccount = () => {
    setSelected(null);
    setEmail('');
    setPassword('');
    setError(null);
    setShowEmailForm(true);
  };

  const handleForget = (e: React.MouseEvent, targetEmail: string) => {
    e.stopPropagation();
    const next = forgetAccount(targetEmail);
    setSavedAccounts(next);
    if (next.length === 0) {
      setShowEmailForm(true);
    }
  };

  const goBackToList = () => {
    setSelected(null);
    setPassword('');
    setError(null);
    setShowEmailForm(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const chosenName = selected ? undefined : preferredName.trim() || undefined;
    setSubmitting(true);
    const res = await onSignIn(email, password, chosenName);
    setSubmitting(false);

    if (res.error) {
      setError(res.error);
      return;
    }

    setSavedAccounts(rememberAccount(email, chosenName || selected?.name));
  };

  const showSavedPicker = isSupabaseConfigured && !selected && !showEmailForm && savedAccounts.length > 0;

  return (
    <div className="mx-auto flex min-h-dvh max-w-[430px] flex-col justify-center px-5 py-10">
      <div className="mb-8 text-center">
        <div aria-hidden="true" className="mb-3 text-[40px] leading-none">
          🌙
        </div>
        <h1 className="font-display text-[30px] leading-tight text-[var(--text)]">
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

          <button type="button" onClick={onEnterDemo} className="btn-primary w-full">
            Open preview
          </button>
          <p className="text-center text-[13px] text-[var(--text-muted)]">
            Uses sample data saved only in this browser.
          </p>
        </div>
      ) : showSavedPicker ? (
        <div className="space-y-3">
          <div className="space-y-2.5">
            {savedAccounts.map((account) => (
              <div
                key={account.email}
                role="button"
                tabIndex={0}
                onClick={() => void pickAccount(account)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    void pickAccount(account);
                  }
                }}
                className="card flex min-h-[58px] w-full cursor-pointer items-center justify-between px-4 py-3.5 text-left transition hover:border-[var(--accent)]"
              >
                <div>
                  <div className="font-display text-[21px] leading-tight text-[var(--text)]">
                    {account.name}
                  </div>
                  <div className="text-[11.5px] text-[var(--text-muted)]">
                    {switchingEmail === account.email
                      ? 'Switching…'
                      : account.refreshToken
                      ? 'Tap to switch instantly'
                      : 'Sign in once to enable quick switch'}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  {switchingEmail === account.email ? (
                    <Loader2 className="h-4 w-4 animate-spin text-[var(--accent)]" />
                  ) : (
                    <>
                      <button
                        type="button"
                        aria-label={`Remove ${account.name} from this device`}
                        onClick={(e) => handleForget(e, account.email)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] transition hover:bg-[var(--danger-soft)] hover:text-[var(--danger)]"
                      >
                        <X className="h-4 w-4" />
                      </button>
                      <ChevronRight className="h-4 w-4 text-[var(--text-muted)]" />
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={openAnotherAccount}
            className="btn-outline w-full text-[14px]"
          >
            Use another account
          </button>

          <p className="pt-2 text-center text-[13px] text-[var(--text-muted)]">
            Your record is shown only to you in the app.
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-3.5">
          {savedAccounts.length > 0 && (
            <button
              type="button"
              onClick={goBackToList}
              className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[var(--text-muted)] transition hover:text-[var(--text)]"
            >
              <ArrowLeft className="h-4 w-4" />
              Saved accounts
            </button>
          )}

          {selected ? (
            <div className="card px-4 py-3.5">
              <div className="font-display text-[21px] leading-tight text-[var(--text)]">
                {selected.name}
              </div>
            </div>
          ) : (
            <>
              <label className="block">
                <span className="font-semibold text-[15px] text-[var(--text)]">Email</span>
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

              {showNameField ? (
                <label className="block">
                  <span className="font-semibold text-[14px] text-[var(--text)]">
                    Display name <span className="text-[var(--text-muted)] font-normal">(optional)</span>
                  </span>
                  <input
                    type="text"
                    maxLength={24}
                    autoComplete="given-name"
                    value={preferredName}
                    onChange={(e) => setPreferredName(e.target.value)}
                    placeholder="e.g., Faizan or Mehnaz"
                    className="field mt-1.5 text-[15px]"
                  />
                  <span className="mt-1 block text-[11.5px] text-[var(--text-muted)]">
                    Only needed on your first sign-in — saved permanently to your account.
                  </span>
                </label>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowNameField(true)}
                  className="text-[12px] font-semibold text-[var(--accent)] hover:underline"
                >
                  First time signing in? Set your display name
                </button>
              )}
            </>
          )}

          <label className="block">
            <span className="font-semibold text-[15px] text-[var(--text)]">Password</span>
            <input
              type="password"
              autoComplete="current-password"
              autoFocus={Boolean(selected)}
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
            className="btn-primary flex w-full items-center justify-center gap-2"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Signing in…
              </>
            ) : selected ? (
              `Continue as ${selected.name}`
            ) : (
              'Sign in'
            )}
          </button>

          <p className="pt-2 text-center text-[13px] text-[var(--text-muted)]">
            Stays signed in on this device until you sign out.
          </p>
        </form>
      )}
      <div className="mt-4 -mx-5">
        <SiteFooter />
      </div>
    </div>
  );
};

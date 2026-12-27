import React, { useState } from 'react';
import { Loader2 } from 'lucide-react';

interface AuthViewProps {
  isSupabaseConfigured: boolean;
  onSignIn: (email: string, password: string) => Promise<{ error: string | null }>;
  onEnterDemo: () => void;
}

export const AuthView: React.FC<AuthViewProps> = ({
  isSupabaseConfigured,
  onSignIn,
  onEnterDemo,
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    const res = await onSignIn(email, password);
    setSubmitting(false);
    if (res.error) setError(res.error);
  };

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

      {isSupabaseConfigured ? (
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <label className="block">
            <span className="font-semibold text-[14px] text-[var(--text)]">Email</span>
            <input
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="field mt-1.5 text-[15px]"
            />
          </label>

          <label className="block">
            <span className="font-semibold text-[14px] text-[var(--text)]">Password</span>
            <input
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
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
            ) : (
              'Sign in'
            )}
          </button>
        </form>
      ) : (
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
      )}
    </div>
  );
};

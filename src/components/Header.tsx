import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeftRight, Check, Home, Loader2, Moon, Settings, Sun, UserPlus } from 'lucide-react';
import type { SyncState } from '../types';
import type { SavedAccount } from '../lib/profiles';

interface HeaderProps {
  syncState: SyncState;
  pendingCount: number;
  demoMode: boolean;
  currentEmail?: string | null;
  displayName?: string | null;
  myAvatarUrl?: string | null;
  nameLocked?: boolean;
  savedAccounts: SavedAccount[];
  isDark: boolean;
  isHome: boolean;
  isSettingsOpen: boolean;
  onGoHome: () => void;
  onToggleTheme: () => void;
  onOpenSettings: () => void;
  onGoToAddAccount: () => void;
  onSwitchAccount: (account: SavedAccount) => Promise<{ error: string | null; needsPassword?: boolean }>;
  onRetrySync: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  syncState,
  pendingCount,
  demoMode,
  currentEmail,
  displayName,
  myAvatarUrl,
  nameLocked,
  savedAccounts,
  isDark,
  isHome,
  isSettingsOpen,
  onGoHome,
  onToggleTheme,
  onOpenSettings,
  onGoToAddAccount,
  onSwitchAccount,
  onRetrySync,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [switchingEmail, setSwitchingEmail] = useState<string | null>(null);
  const [switchErr, setSwitchErr] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
        setSwitchErr(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        setSwitchErr(null);
      }
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  const otherAccounts = savedAccounts.filter(
    (a) => a.email.toLowerCase() !== (currentEmail ?? '').toLowerCase()
  );

  const renderStatus = () => {
    if (demoMode) {
      return (
        <span className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-muted)]">
          Preview
        </span>
      );
    }
    if (syncState === 'offline' || syncState === 'error') {
      return (
        <button
          type="button"
          onClick={onRetrySync}
          className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
          style={{ backgroundColor: 'var(--danger-soft)', color: 'var(--danger)' }}
        >
          {syncState === 'offline'
            ? `Offline${pendingCount > 0 ? ` (${pendingCount})` : ''}`
            : 'Retry sync'}
        </button>
      );
    }
    return null;
  };

  return (
    <header className="sticky top-0 z-30 flex items-center justify-between border-b border-[var(--border)]/50 bg-[var(--bg)]/95 px-5 pt-[max(0.85rem,env(safe-area-inset-top))] pb-2.5 backdrop-blur-md">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onGoHome}
          aria-label="Go to Home (Today)"
          className="inline-flex items-center gap-1.5 rounded-[10px] py-1 pr-1.5 font-display text-[17px] tracking-wide text-[var(--text)] transition hover:opacity-80"
        >
          {!isHome && <Home className="h-4 w-4 text-[var(--accent)]" />}
          <span>Journey</span>
        </button>
        {displayName && !demoMode && (
          <button
            type="button"
            onClick={onOpenSettings}
            title={nameLocked ? displayName : 'Tap to edit your display name (1 edit left)'}
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] py-0.5 pl-0.5 pr-2.5 text-[11px] font-semibold text-[var(--accent)] transition hover:border-[var(--accent)]"
          >
            {myAvatarUrl ? (
              <img
                src={myAvatarUrl}
                alt=""
                className="h-5 w-5 rounded-full object-cover"
              />
            ) : (
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[10px] font-bold">
                {displayName[0]?.toUpperCase()}
              </span>
            )}
            <span>{displayName}</span>
          </button>
        )}
        {renderStatus()}
      </div>

      <div className="flex items-center gap-1.5">
        {/* Quick Switch Account Button + Dropdown */}
        {!demoMode && (
          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setSwitchErr(null);
                setMenuOpen((v) => !v);
              }}
              aria-label="Switch account"
              aria-expanded={menuOpen}
              title="Switch account"
              className="flex h-9 w-9 items-center justify-center rounded-xl border transition"
              style={
                menuOpen
                  ? {
                      backgroundColor: 'var(--accent)',
                      borderColor: 'var(--accent)',
                      color: 'var(--accent-contrast)',
                    }
                  : {
                      backgroundColor: 'var(--surface)',
                      borderColor: 'var(--border)',
                      color: 'var(--text-muted)',
                    }
              }
            >
              <ArrowLeftRight className="h-4 w-4" />
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="absolute right-0 top-11 z-50 w-[256px] overflow-hidden rounded-[18px] border border-[var(--border)] bg-[var(--surface)] p-2 shadow-2xl"
              >
                <div className="px-2.5 pt-1 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--gold)]">
                  Switch account
                </div>

                {/* Current Active Account */}
                {savedAccounts
                  .filter((a) => a.email.toLowerCase() === (currentEmail ?? '').toLowerCase())
                  .map((acc) => (
                    <div
                      key={acc.email}
                      className="mb-1 flex items-center justify-between gap-2 rounded-[12px] bg-[var(--accent-soft)] px-2.5 py-2"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-[13.5px] font-semibold text-[var(--text)]">
                          {acc.name}
                        </div>
                        <div className="text-[10.5px] text-[var(--accent)]">Signed in now</div>
                      </div>
                      <Check className="h-4 w-4 shrink-0 text-[var(--accent)]" />
                    </div>
                  ))}

                {/* Other Saved Accounts OR Prompt to Add Account in Settings */}
                {otherAccounts.length === 0 ? (
                  <div className="mt-1 rounded-[12px] border border-dashed border-[var(--border)] bg-[var(--bg)] p-3 text-center">
                    <p className="text-[12px] leading-snug text-[var(--text-muted)]">
                      No other account signed in on this device yet.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onGoToAddAccount();
                      }}
                      className="btn-primary mt-2.5 inline-flex min-h-[36px] w-full items-center justify-center gap-1.5 px-3 text-[12px]"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      Add account in Settings
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="space-y-1">
                      {otherAccounts.map((acc) => (
                        <button
                          key={acc.email}
                          type="button"
                          role="menuitem"
                          disabled={switchingEmail === acc.email}
                          onClick={async () => {
                            setSwitchErr(null);
                            if (!acc.refreshToken || !acc.accessToken) {
                              setMenuOpen(false);
                              onGoToAddAccount();
                              return;
                            }
                            setSwitchingEmail(acc.email);
                            const res = await onSwitchAccount(acc);
                            setSwitchingEmail(null);
                            if (!res.error) {
                              setMenuOpen(false);
                            } else if (res.needsPassword) {
                              setMenuOpen(false);
                              onGoToAddAccount();
                            } else {
                              setSwitchErr(res.error);
                            }
                          }}
                          className="flex w-full items-center justify-between gap-2 rounded-[12px] border border-[var(--border)] bg-[var(--bg)] px-2.5 py-2 text-left transition hover:border-[var(--accent)]"
                        >
                          <div className="min-w-0">
                            <div className="truncate text-[13.5px] font-semibold text-[var(--text)]">
                              {acc.name}
                            </div>
                            <div className="text-[10.5px] text-[var(--text-muted)]">
                              {acc.refreshToken ? 'Tap to switch instantly' : 'Sign in once'}
                            </div>
                          </div>
                          {switchingEmail === acc.email ? (
                            <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[var(--accent)]" />
                          ) : (
                            <ArrowLeftRight className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
                          )}
                        </button>
                      ))}
                    </div>

                    {switchErr && (
                      <p
                        className="mt-1.5 rounded-[10px] px-2.5 py-1.5 text-[11px]"
                        style={{ backgroundColor: 'var(--danger-soft)', color: 'var(--danger)' }}
                      >
                        {switchErr}
                      </p>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onGoToAddAccount();
                      }}
                      className="mt-1.5 flex w-full items-center justify-center gap-1.5 rounded-[10px] border-t border-[var(--border)] pt-2 pb-1 text-[11.5px] font-semibold text-[var(--text-muted)] hover:text-[var(--accent)]"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      Manage accounts in Settings
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] transition hover:border-[var(--accent)] hover:text-[var(--text)]"
        >
          {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Settings"
          aria-current={isSettingsOpen ? 'page' : undefined}
          className="flex h-9 w-9 items-center justify-center rounded-xl border transition"
          style={
            isSettingsOpen
              ? {
                  backgroundColor: 'var(--accent)',
                  borderColor: 'var(--accent)',
                  color: 'var(--accent-contrast)',
                }
              : {
                  backgroundColor: 'var(--surface)',
                  borderColor: 'var(--border)',
                  color: 'var(--text-muted)',
                }
          }
        >
          <Settings className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
};

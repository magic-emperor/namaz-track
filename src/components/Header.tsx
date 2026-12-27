import React from 'react';
import { Home, Moon, Settings, Sun } from 'lucide-react';
import type { SyncState } from '../types';

interface HeaderProps {
  syncState: SyncState;
  pendingCount: number;
  demoMode: boolean;
  displayName?: string | null;
  nameLocked?: boolean;
  isDark: boolean;
  isHome: boolean;
  isSettingsOpen: boolean;
  onGoHome: () => void;
  onToggleTheme: () => void;
  onOpenSettings: () => void;
  onRetrySync: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  syncState,
  pendingCount,
  demoMode,
  displayName,
  nameLocked,
  isDark,
  isHome,
  isSettingsOpen,
  onGoHome,
  onToggleTheme,
  onOpenSettings,
  onRetrySync,
}) => {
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
    <header className="flex items-center justify-between px-5 pt-4 pb-1">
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
            className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--accent)] transition hover:border-[var(--accent)]"
          >
            {displayName}
          </button>
        )}
        {renderStatus()}
      </div>

      <div className="flex items-center gap-1.5">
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

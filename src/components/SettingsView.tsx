import React, { useState } from 'react';
import { CURRENCY_OPTIONS, type ThemePreference, type UserSettings } from '../types';

interface SettingsViewProps {
  today: string;
  userEmail?: string;
  displayName?: string | null;
  demoMode: boolean;
  settings: UserSettings;
  themePreference: ThemePreference;
  onChangeTheme: (next: ThemePreference) => void;
  onUpdateSettings: (patch: Partial<UserSettings>) => Promise<string | null>;
  onExportJson: () => void;
  onResetDemo: () => void;
  onSignOut: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  today,
  userEmail,
  displayName,
  demoMode,
  settings,
  themePreference,
  onChangeTheme,
  onUpdateSettings,
  onExportJson,
  onResetDemo,
  onSignOut,
}) => {
  const [rateDraft, setRateDraft] = useState<string>(String(settings.sadqah_rate));
  const [status, setStatus] = useState<string | null>(null);

  const showSaved = (msg = 'Saved') => {
    setStatus(msg);
    window.setTimeout(() => setStatus(null), 2000);
  };

  const handleRateSave = async () => {
    const parsed = Math.max(0, Math.floor(Number(rateDraft)));
    if (!Number.isFinite(parsed)) return;
    await onUpdateSettings({ sadqah_rate: parsed });
    setRateDraft(String(parsed));
    showSaved();
  };

  const handleCurrencyChange = async (code: string) => {
    const found = CURRENCY_OPTIONS.find((c) => c.code === code);
    if (!found) return;
    await onUpdateSettings({ currency_code: found.code, currency_symbol: found.symbol });
    showSaved();
  };

  const handleThemePick = async (pref: ThemePreference) => {
    onChangeTheme(pref);
    await onUpdateSettings({ theme: pref });
    showSaved();
  };

  return (
    <div className="flex flex-col gap-4 px-5 pt-4 pb-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="font-display text-[26px] leading-tight text-[var(--text)]">Settings</h1>
          <span className="text-[13px] text-[var(--text-muted)]">
            {status || 'Preferences & account'}
          </span>
        </div>
      </div>

      {/* Appearance */}
      <section className="card p-4 space-y-4">
        <h2 className="font-display text-[20px] text-[var(--text)]">Appearance</h2>

        <div>
          <div className="mb-2 text-[13px] font-semibold text-[var(--text)]">Theme</div>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'dark', label: 'Dark' },
                { id: 'light', label: 'Light' },
                { id: 'system', label: 'Auto' },
              ] as Array<{ id: ThemePreference; label: string }>
            ).map(({ id, label }) => {
              const active = themePreference === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleThemePick(id)}
                  className="min-h-[46px] rounded-[14px] border border-[var(--accent)] text-[14px] font-semibold transition-colors"
                  style={
                    active
                      ? { backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }
                      : { backgroundColor: 'transparent', color: 'var(--text)' }
                  }
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        <label className="flex cursor-pointer items-center justify-between gap-3 rounded-[14px] border border-[var(--border)] bg-[var(--bg)] px-4 py-3">
          <div>
            <div className="text-[14px] font-semibold text-[var(--text)]">Show Hijri date</div>
            <div className="text-[12px] text-[var(--text-muted)]">Umm al-Qura calendar</div>
          </div>
          <input
            type="checkbox"
            checked={settings.show_hijri}
            onChange={async (e) => {
              await onUpdateSettings({ show_hijri: e.target.checked });
              showSaved();
            }}
            className="h-5 w-5 rounded accent-[var(--accent)]"
          />
        </label>
      </section>

      {/* Sadqah */}
      <section className="card p-4 space-y-3.5">
        <h2 className="font-display text-[20px] text-[var(--text)]">Sadqah rules</h2>

        <div>
          <label
            htmlFor="setting-rate"
            className="block text-[13px] font-semibold text-[var(--text)]"
          >
            Amount per missed Tahajjud night
          </label>
          <div className="mt-1.5 flex gap-2">
            <input
              id="setting-rate"
              type="number"
              min={0}
              step={1}
              value={rateDraft}
              onChange={(e) => setRateDraft(e.target.value)}
              className="field tabular-nums text-[15px]"
            />
            <button
              type="button"
              onClick={handleRateSave}
              className="min-w-[82px] rounded-[14px] font-semibold text-[14px]"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
            >
              Save
            </button>
          </div>
        </div>

        <label className="block">
          <span className="text-[13px] font-semibold text-[var(--text)]">Currency</span>
          <select
            value={settings.currency_code}
            onChange={(e) => handleCurrencyChange(e.target.value)}
            className="field mt-1.5 text-[15px]"
          >
            {CURRENCY_OPTIONS.map((c) => (
              <option key={c.code} value={c.code}>
                {c.label}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="text-[13px] font-semibold text-[var(--text)]">Counting start date</span>
          <input
            type="date"
            max={today}
            value={settings.start_date}
            onChange={async (e) => {
              if (!e.target.value) return;
              await onUpdateSettings({ start_date: e.target.value });
              showSaved();
            }}
            className="field mt-1.5 text-[15px]"
          />
        </label>
      </section>

      {/* Data & Account */}
      <section className="card p-4 space-y-2.5">
        <h2 className="font-display text-[20px] text-[var(--text)] mb-1">Data & account</h2>

        {demoMode ? (
          <p className="rounded-[12px] bg-[var(--accent-soft)] px-3.5 py-2.5 text-[13px] text-[var(--text)]">
            Interactive Preview Mode — data is stored locally in this browser.
          </p>
        ) : userEmail ? (
          <div className="text-[13px] text-[var(--text-muted)]">
            {displayName && (
              <div className="font-display text-[18px] text-[var(--text)]">{displayName}</div>
            )}
            <div>Signed in as <strong className="text-[var(--text)]">{userEmail}</strong></div>
          </div>
        ) : null}

        <button
          type="button"
          onClick={onExportJson}
          className="min-h-[48px] w-full rounded-[14px] border border-[var(--border)] bg-[var(--bg)] font-semibold text-[14px] text-[var(--text)] transition hover:border-[var(--accent)]"
        >
          Export backup (JSON)
        </button>

        {demoMode && (
          <button
            type="button"
            onClick={() => {
              if (window.confirm('Reset preview sample data back to defaults?')) {
                onResetDemo();
                showSaved('Reset');
              }
            }}
            className="min-h-[48px] w-full rounded-[14px] border border-[var(--border)] bg-[var(--bg)] font-semibold text-[14px] text-[var(--text)] transition hover:border-[var(--accent)]"
          >
            Reset sample data
          </button>
        )}

        <button
          type="button"
          onClick={onSignOut}
          className="min-h-[48px] w-full rounded-[14px] font-semibold text-[14px] transition"
          style={{ backgroundColor: 'var(--danger-soft)', color: 'var(--danger)' }}
        >
          {demoMode ? 'Exit preview' : 'Switch profile / Sign out'}
        </button>
      </section>
    </div>
  );
};

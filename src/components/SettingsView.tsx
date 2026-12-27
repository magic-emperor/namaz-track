import React, { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import type { ThemePreference, UserSettings } from '../types';
import { DatePickerField } from './DatePickerField';
import { ConfirmModal } from './ConfirmModal';

interface SettingsViewProps {
  today: string;
  userEmail?: string;
  displayName?: string | null;
  demoMode: boolean;
  settings: UserSettings;
  themePreference: ThemePreference;
  onBack: () => void;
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
  onBack,
  onChangeTheme,
  onUpdateSettings,
  onExportJson,
  onResetDemo,
  onSignOut,
}) => {
  const [rateDraft, setRateDraft] = useState<string>(String(settings.sadqah_rate));
  const [status, setStatus] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const showSaved = (msg = 'Saved') => {
    setStatus(msg);
    window.setTimeout(() => setStatus(null), 2200);
  };

  const handleRateSave = async () => {
    const parsed = Math.max(0, Math.floor(Number(rateDraft)));
    if (!Number.isFinite(parsed)) return;
    await onUpdateSettings({ sadqah_rate: parsed, currency_code: 'INR', currency_symbol: '₹' });
    setRateDraft(String(parsed));
    showSaved();
  };

  const handleThemePick = async (pref: ThemePreference) => {
    onChangeTheme(pref);
    await onUpdateSettings({ theme: pref });
    showSaved();
  };

  return (
    <div className="flex flex-col gap-3 px-5 pt-2 pb-6">
      <ConfirmModal
        open={confirmReset}
        title="Reset sample data?"
        description="Preview entries will return to the starting defaults."
        confirmLabel="Reset"
        onConfirm={() => {
          setConfirmReset(false);
          onResetDemo();
          showSaved('Reset');
        }}
        onCancel={() => setConfirmReset(false)}
      />

      <button
        type="button"
        onClick={onBack}
        className="inline-flex w-fit items-center gap-1.5 text-[13px] font-semibold text-[var(--text-muted)] hover:text-[var(--text)]"
      >
        <ArrowLeft className="h-4 w-4" />
        More
      </button>

      <div>
        <h1 className="font-display text-[26px] leading-tight text-[var(--text)]">Settings</h1>
        <span className="text-[13px] text-[var(--text-muted)]">
          {status || 'Preferences & account'}
        </span>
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
                  onClick={() => void handleThemePick(id)}
                  className="min-h-[44px] rounded-[14px] border border-[var(--accent)] text-[14px] font-semibold transition-colors"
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
            <div className="text-[12px] text-[var(--text-muted)]">Umm al-Qura Islamic calendar</div>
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

      {/* Sadqah (INR Only) */}
      <section className="card p-4 space-y-4">
        <h2 className="font-display text-[20px] text-[var(--text)]">Sadqah rules (INR ₹)</h2>

        <div>
          <label
            htmlFor="setting-rate"
            className="block text-[13px] font-semibold text-[var(--text)]"
          >
            Amount per missed Tahajjud night (₹)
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
              onClick={() => void handleRateSave()}
              className="btn-primary min-w-[82px] px-4 text-[14px]"
            >
              Save
            </button>
          </div>
          <p className="mt-1 text-[12px] text-[var(--text-muted)]">
            Tracked in Indian Rupees (₹ INR).
          </p>
        </div>

        <DatePickerField
          label="Counting start date"
          value={settings.start_date}
          max={today}
          onChange={async (iso) => {
            await onUpdateSettings({ start_date: iso });
            showSaved();
          }}
        />
      </section>

      {/* Data & Account */}
      <section className="card p-4 space-y-3">
        <h2 className="font-display text-[20px] text-[var(--text)]">Data &amp; account</h2>

        {demoMode ? (
          <p className="rounded-[12px] bg-[var(--accent-soft)] px-3.5 py-2.5 text-[13px] text-[var(--text)]">
            Interactive Preview Mode — data is stored locally in this browser.
          </p>
        ) : userEmail ? (
          <div className="text-[13px] text-[var(--text-muted)]">
            {displayName && (
              <div className="font-display text-[18px] text-[var(--text)]">{displayName}</div>
            )}
            <div>
              Signed in as <strong className="text-[var(--text)]">{userEmail}</strong>
            </div>
          </div>
        ) : null}

        <div>
          <button type="button" onClick={onExportJson} className="btn-outline w-full text-[14px]">
            Export backup (JSON)
          </button>
          <p className="mt-1.5 text-[12px] text-[var(--text-muted)]">
            Downloads a safe personal copy of all your prayers, reflections, Sadqah payments, and
            settings to your device so you never lose your history.
          </p>
        </div>

        {demoMode && (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="btn-outline w-full text-[14px]"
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

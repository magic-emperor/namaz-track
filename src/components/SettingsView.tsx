import React, { useEffect, useState } from 'react';
import { ArrowLeft, Camera, Check, Lock, Pencil, RefreshCw, Sparkles, Trash2, UserPlus } from 'lucide-react';
import type { ThemePreference, UserSettings } from '../types';
import type { SavedAccount } from '../lib/profiles';
import { getPresetAvatarDataUri, getPresetAvatarId, PRESET_AVATARS } from '../lib/avatars';
import { DatePickerField } from './DatePickerField';
import { ConfirmModal } from './ConfirmModal';
import { AppLockSettingsCard } from './AppLockSettingsCard';
import type { AppLockPrefs } from '../hooks/useAppLock';

interface SettingsViewProps {
  today: string;
  userEmail?: string;
  displayName?: string | null;
  myAvatarPath?: string | null;
  myAvatarUrl?: string | null;
  uploadingAvatar?: boolean;
  onUploadAvatar: (file: File) => Promise<string | null>;
  onSelectPresetAvatar: (presetId: string) => Promise<string | null>;
  onRemoveAvatar: () => Promise<void>;
  partnerName?: string | null;
  nameLocked: boolean;
  savedAccounts: SavedAccount[];
  demoMode: boolean;
  settings: UserSettings;
  themePreference: ThemePreference;
  onBack: () => void;
  onChangeTheme: (next: ThemePreference) => void;
  onUpdateDisplayName: (nextName: string) => Promise<string | null>;
  onUpdatePartnerName: (nextName: string) => Promise<string | null>;
  onSwitchAccount: (account: SavedAccount) => Promise<{ error: string | null; needsPassword?: boolean }>;
  onOpenAccountSwitcher: () => void;
  onUpdateSettings: (patch: Partial<UserSettings>) => Promise<string | null>;
  onExportJson: () => void;
  onResetDemo: () => void;
  onSignOut: () => void;
  otaVersion?: string;
  otaChecking?: boolean;
  otaDownloading?: boolean;
  otaHasError?: boolean;
  otaAvailable?: { version: string; build: number; notes?: string } | null;
  otaStatusMsg?: string | null;
  onCheckForUpdate?: () => void;
  onApplyUpdate?: () => void;
  appLockPrefs?: AppLockPrefs;
  appLockHasPin?: boolean;
  appLockSupportsBio?: boolean;
  onUpdateAppLockPrefs?: (patch: Partial<AppLockPrefs>) => void;
  onSetAppLockPin?: (pin: string) => Promise<void>;
  onLockNow?: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  today,
  userEmail,
  displayName,
  myAvatarPath,
  myAvatarUrl,
  uploadingAvatar = false,
  onUploadAvatar,
  onSelectPresetAvatar,
  onRemoveAvatar,
  partnerName,
  nameLocked,
  savedAccounts,
  demoMode,
  settings,
  themePreference,
  onBack,
  onChangeTheme,
  onUpdateDisplayName,
  onUpdatePartnerName,
  onSwitchAccount,
  onOpenAccountSwitcher,
  onUpdateSettings,
  onExportJson,
  onResetDemo,
  onSignOut,
  otaVersion = '1.4.3.8',
  otaChecking = false,
  otaDownloading = false,
  otaHasError = false,
  otaAvailable = null,
  otaStatusMsg = null,
  onCheckForUpdate,
  onApplyUpdate,
  appLockPrefs,
  appLockHasPin = false,
  appLockSupportsBio = false,
  onUpdateAppLockPrefs,
  onSetAppLockPin,
  onLockNow,
}) => {
  const [rateDraft, setRateDraft] = useState<string>(String(settings.sadqah_rate));
  const [nameDraft, setNameDraft] = useState<string>(displayName ?? '');
  const [partnerDraft, setPartnerDraft] = useState<string>(partnerName ?? '');
  const [savingPartner, setSavingPartner] = useState(false);
  const [partnerMsg, setPartnerMsg] = useState<{ text: string; isError?: boolean } | null>(null);

  useEffect(() => {
    setPartnerDraft(partnerName ?? '');
  }, [partnerName]);
  const [editingName, setEditingName] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);
  const [savingName, setSavingName] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [avatarPickerOpen, setAvatarPickerOpen] = useState(false);
  const activePresetId = getPresetAvatarId(myAvatarPath);

  const handleSaveName = async () => {
    setNameError(null);
    const clean = nameDraft.trim();
    if (!clean) {
      setNameError('Please enter your name.');
      return;
    }
    setSavingName(true);
    const err = await onUpdateDisplayName(clean);
    setSavingName(false);
    if (err) {
      setNameError(err);
      return;
    }
    setEditingName(false);
    showSaved('Display name saved');
  };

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

        {/* WhatsApp-style Display Picture (DP) OR Selectable Preset Avatar visible live to both users */}
        <div className="rounded-[14px] border border-[var(--border)] bg-[var(--bg)] p-3.5 space-y-3">
          <div className="flex items-center gap-3.5">
            <label className="relative flex h-16 w-16 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full border-2 border-[var(--gold)] bg-[var(--surface)]">
              {myAvatarUrl ? (
                <img
                  src={myAvatarUrl}
                  alt={displayName || 'Your DP'}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="font-display text-[22px] text-[var(--accent)]">
                  {(displayName || 'M')[0].toUpperCase()}
                </span>
              )}
              <span className="absolute bottom-0 right-0 flex h-6 w-6 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--accent-contrast)] shadow">
                <Camera className="h-3.5 w-3.5" />
              </span>
              <input
                type="file"
                accept="image/*"
                hidden
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (!f) return;
                  const err = await onUploadAvatar(f);
                  showSaved(err || 'Profile photo updated');
                }}
              />
            </label>
            <div className="min-w-0 flex-1">
              <div className="text-[14px] font-semibold text-[var(--text)]">
                Profile photo (DP) &amp; avatar
              </div>
              <div className="text-[11.5px] text-[var(--text-muted)]">
                {uploadingAvatar
                  ? 'Saving…'
                  : 'Upload your photo or pick an avatar — visible live in Chat & header.'}
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <label className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[11.5px] font-semibold text-[var(--text)] transition hover:border-[var(--accent)]">
                  <Camera className="h-3 w-3 text-[var(--accent)]" />
                  Upload photo
                  <input
                    type="file"
                    accept="image/*"
                    hidden
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      if (!f) return;
                      const err = await onUploadAvatar(f);
                      showSaved(err || 'Profile photo updated');
                    }}
                  />
                </label>
                <button
                  type="button"
                  onClick={() => setAvatarPickerOpen((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11.5px] font-semibold transition"
                  style={
                    avatarPickerOpen
                      ? {
                          backgroundColor: 'var(--accent)',
                          borderColor: 'var(--accent)',
                          color: 'var(--accent-contrast)',
                        }
                      : {
                          backgroundColor: 'var(--surface)',
                          borderColor: 'var(--border)',
                          color: 'var(--text)',
                        }
                  }
                >
                  <Sparkles className="h-3 w-3" />
                  {avatarPickerOpen ? 'Hide avatars' : 'Choose avatar'}
                </button>
                {myAvatarUrl && (
                  <button
                    type="button"
                    onClick={async () => {
                      await onRemoveAvatar();
                      showSaved('Profile picture removed');
                    }}
                    className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11.5px] font-semibold transition hover:bg-[var(--danger-soft)]"
                    style={{ color: 'var(--danger)' }}
                  >
                    <Trash2 className="h-3 w-3" />
                    Remove
                  </button>
                )}
              </div>
            </div>
          </div>

          {avatarPickerOpen && (
            <div className="border-t border-[var(--border)] pt-3">
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Pick an avatar
              </div>
              <div className="grid grid-cols-4 gap-2.5">
                {PRESET_AVATARS.map((av) => {
                  const selected = activePresetId === av.id;
                  const uri = getPresetAvatarDataUri(av.id);
                  return (
                    <button
                      key={av.id}
                      type="button"
                      disabled={uploadingAvatar}
                      onClick={async () => {
                        const err = await onSelectPresetAvatar(av.id);
                        showSaved(err || `Avatar set to ${av.label}`);
                      }}
                      className="group flex flex-col items-center gap-1 rounded-[12px] p-1.5 transition hover:bg-[var(--accent-soft)]/50"
                      aria-label={`Select ${av.label} avatar`}
                      aria-pressed={selected}
                    >
                      <span
                        className="relative flex h-12 w-12 items-center justify-center overflow-hidden rounded-full border-2 transition-transform group-hover:scale-105"
                        style={{
                          borderColor: selected ? 'var(--gold)' : 'var(--border)',
                        }}
                      >
                        {uri && (
                          <img
                            src={uri}
                            alt={av.label}
                            className="h-full w-full object-cover"
                          />
                        )}
                        {selected && (
                          <span className="absolute inset-0 flex items-center justify-center bg-black/35">
                            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--gold)] text-[#0F1612]">
                              <Check className="h-3 w-3 stroke-[3]" />
                            </span>
                          </span>
                        )}
                      </span>
                      <span
                        className="text-[10.5px] font-semibold leading-tight"
                        style={{ color: selected ? 'var(--gold)' : 'var(--text-muted)' }}
                      >
                        {av.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Display Name (editable once) */}
        <div className="rounded-[14px] border border-[var(--border)] bg-[var(--bg)] p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-[11.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Display name
              </div>
              <div className="font-display text-[20px] leading-tight text-[var(--text)]">
                {displayName || 'Member'}
              </div>
            </div>
            {nameLocked ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-muted)]">
                <Lock className="h-3 w-3" />
                Locked
              </span>
            ) : !editingName ? (
              <button
                type="button"
                onClick={() => {
                  setNameDraft(displayName ?? '');
                  setNameError(null);
                  setEditingName(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--accent)] px-3 py-1.5 text-[12px] font-semibold text-[var(--accent)] transition hover:bg-[var(--accent-soft)]"
              >
                <Pencil className="h-3 w-3" />
                Edit once
              </button>
            ) : null}
          </div>

          {!nameLocked && editingName && (
            <div className="space-y-2 pt-1">
              <input
                type="text"
                maxLength={24}
                value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value)}
                placeholder="Enter your name"
                className="field text-[14px]"
              />
              <p className="text-[11.5px] text-[var(--text-muted)]">
                You can change your display name only once. After saving, it will be locked.
              </p>
              {nameError && (
                <p className="text-[12px]" style={{ color: 'var(--danger)' }}>
                  {nameError}
                </p>
              )}
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={savingName}
                  onClick={() => void handleSaveName()}
                  className="btn-primary flex-1 min-h-[40px] text-[13px]"
                >
                  {savingName ? 'Saving…' : 'Save & lock name'}
                </button>
                <button
                  type="button"
                  onClick={() => setEditingName(false)}
                  className="btn-outline min-h-[40px] px-4 text-[13px]"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {!nameLocked && !editingName && (
            <p className="text-[11.5px] text-[var(--text-muted)]">
              1 edit remaining. Once changed, your name cannot be edited again.
            </p>
          )}
        </div>

        {demoMode ? (
          <p className="rounded-[12px] bg-[var(--accent-soft)] px-3.5 py-2.5 text-[13px] text-[var(--text)]">
            Interactive Preview Mode — data is stored locally in this browser.
          </p>
        ) : userEmail ? (
          <div className="text-[13px] text-[var(--text-muted)]">
            Signed in as <strong className="text-[var(--text)]">{userEmail}</strong>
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

        {/* Partner Nickname (editable anytime — e.g. Aien) */}
        <div className="rounded-[14px] border border-[var(--border)] bg-[var(--bg)] p-3.5 space-y-2">
          <label
            htmlFor="partner-nickname"
            className="block text-[11.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)]"
          >
            Partner name in your account
          </label>
          <div className="flex gap-2">
            <input
              id="partner-nickname"
              type="text"
              maxLength={24}
              value={partnerDraft}
              onChange={(e) => setPartnerDraft(e.target.value)}
              placeholder="e.g., Aien or Faizan"
              className="field flex-1 text-[14px]"
            />
            <button
              type="button"
              disabled={savingPartner}
              onClick={async () => {
                setPartnerMsg(null);
                setSavingPartner(true);
                const err = await onUpdatePartnerName(partnerDraft);
                setSavingPartner(false);
                if (err) {
                  setPartnerMsg({ text: err, isError: true });
                } else {
                  setPartnerMsg({
                    text: partnerDraft.trim()
                      ? `Saved as “${partnerDraft.trim()}”`
                      : 'Cleared partner nickname',
                  });
                  showSaved('Partner name saved');
                }
              }}
              className="btn-primary min-w-[78px] px-3.5 text-[13px]"
            >
              {savingPartner ? 'Saving…' : 'Save'}
            </button>
          </div>
          {partnerMsg && (
            <p
              className="text-[12px] font-semibold"
              style={{ color: partnerMsg.isError ? 'var(--danger)' : 'var(--accent)' }}
            >
              {partnerMsg.text}
            </p>
          )}
          <p className="text-[11.5px] text-[var(--text-muted)]">
            Only changes how their name appears in your Chat, online status, and notifications.
          </p>
        </div>

        {/* Quick Switch Accounts (Instagram-style, no password needed once logged in) */}
        {!demoMode && (
          <div
            id="settings-switch-account"
            className="rounded-[14px] border border-[var(--border)] bg-[var(--bg)] p-3.5 space-y-2"
          >
            <div className="text-[11.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Switch account
            </div>
            <div className="space-y-1.5">
              {savedAccounts.map((acc) => {
                const isCurrent = userEmail?.toLowerCase() === acc.email.toLowerCase();
                return (
                  <div
                    key={acc.email}
                    className="flex items-center justify-between gap-2 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] px-3 py-2"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-[14px] font-semibold text-[var(--text)]">
                        {acc.name}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)]">
                        {isCurrent
                          ? 'Active now'
                          : acc.refreshToken
                          ? 'Instant switch · no password'
                          : 'Password needed once'}
                      </div>
                    </div>
                    {isCurrent ? (
                      <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--accent)]">
                        Active
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await onSwitchAccount(acc);
                          if (res.needsPassword) {
                            onOpenAccountSwitcher();
                          } else if (res.error) {
                            showSaved(res.error);
                          }
                        }}
                        className="rounded-full border border-[var(--accent)] px-3 py-1 text-[12px] font-semibold text-[var(--accent)] hover:bg-[var(--accent-soft)]"
                      >
                        Switch
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
            <button
              type="button"
              onClick={onOpenAccountSwitcher}
              className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-[12px] border border-dashed border-[var(--accent)] text-[12.5px] font-semibold text-[var(--accent)] hover:bg-[var(--accent-soft)]/50"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Add or switch account
            </button>
          </div>
        )}

        {appLockPrefs && onUpdateAppLockPrefs && onSetAppLockPin && onLockNow && (
          <AppLockSettingsCard
            prefs={appLockPrefs}
            hasPin={appLockHasPin}
            supportsBiometric={appLockSupportsBio}
            onUpdatePrefs={onUpdateAppLockPrefs}
            onSetPin={onSetAppLockPin}
            onLockNow={onLockNow}
          />
        )}

        <button
          type="button"
          onClick={onSignOut}
          className="min-h-[48px] w-full rounded-[14px] font-semibold text-[14px] transition"
          style={{ backgroundColor: 'var(--danger-soft)', color: 'var(--danger)' }}
        >
          {demoMode ? 'Exit preview' : 'Sign out of this account'}
        </button>

        <div className="space-y-2.5 pt-1 text-center">
          <p className="text-[11.5px] text-[var(--text-muted)]">
            Journey · Version {otaVersion}
          </p>

          {otaAvailable ? (
            <div
              className="rounded-[16px] border px-3.5 py-3 text-left"
              style={{
                background: 'linear-gradient(145deg, rgba(24,38,30,0.92), rgba(15,24,19,0.95))',
                borderColor: otaHasError ? 'rgba(232,126,114,0.65)' : 'rgba(217,180,95,0.6)',
              }}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div
                    className="text-[11px] font-bold uppercase tracking-wider"
                    style={{ color: otaHasError ? '#E87E72' : '#D9B45F' }}
                  >
                    Update available · v{otaAvailable.version}
                  </div>
                  <p className="mt-0.5 text-[12px] leading-snug text-[#EEE9DB]">
                    {otaStatusMsg || otaAvailable.notes || 'Install latest fixes without losing any data.'}
                  </p>
                </div>
                {onApplyUpdate && (
                  <button
                    type="button"
                    disabled={otaDownloading}
                    onClick={onApplyUpdate}
                    className="shrink-0 rounded-full px-4 py-2 text-[12px] font-bold text-[#0F1612] transition disabled:opacity-60"
                    style={{ backgroundColor: '#D9B45F' }}
                  >
                    {otaDownloading ? 'Updating…' : otaHasError ? 'Retry update' : 'Update now'}
                  </button>
                )}
              </div>
            </div>
          ) : (
            <>
              {onCheckForUpdate && (
                <button
                  type="button"
                  disabled={otaChecking}
                  onClick={onCheckForUpdate}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--bg)] px-3.5 py-1.5 text-[11.5px] font-semibold text-[var(--accent)] transition hover:border-[var(--accent)] disabled:opacity-60"
                >
                  <RefreshCw className={`h-3 w-3 ${otaChecking ? 'animate-spin' : ''}`} />
                  {otaChecking ? 'Checking…' : 'Check for updates'}
                </button>
              )}
              {otaStatusMsg && (
                <p
                  className="text-[11.5px] font-semibold"
                  style={{ color: otaHasError ? 'var(--danger)' : 'var(--gold)' }}
                >
                  {otaStatusMsg}
                </p>
              )}
            </>
          )}
        </div>
      </section>
    </div>
  );
};

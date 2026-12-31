import React, { useState } from 'react';
import { Fingerprint, Lock, ShieldCheck } from 'lucide-react';
import type { AppLockMethod, AppLockPrefs, AppLockTimeoutSec } from '../hooks/useAppLock';

interface AppLockSettingsCardProps {
  prefs: AppLockPrefs;
  hasPin: boolean;
  supportsBiometric: boolean;
  onUpdatePrefs: (patch: Partial<AppLockPrefs>) => void;
  onSetPin: (pin: string) => Promise<void>;
  onLockNow: () => void;
}

const TIMEOUT_OPTIONS: Array<{ value: AppLockTimeoutSec; label: string }> = [
  { value: 0, label: 'Immediately' },
  { value: 60, label: 'After 1 min' },
  { value: 300, label: 'After 5 min' },
  { value: 900, label: 'After 15 min' },
  { value: -1, label: 'App restart only' },
];

export const AppLockSettingsCard: React.FC<AppLockSettingsCardProps> = ({
  prefs,
  hasPin,
  supportsBiometric,
  onUpdatePrefs,
  onSetPin,
  onLockNow,
}) => {
  const [editingPin, setEditingPin] = useState(false);
  const [pin1, setPin1] = useState('');
  const [pin2, setPin2] = useState('');
  const [msg, setMsg] = useState<{ text: string; err?: boolean } | null>(null);

  const handleToggle = () => {
    if (!prefs.enabled) {
      if (!hasPin && prefs.method !== 'biometric') {
        setEditingPin(true);
        setMsg({ text: 'Set a 4-digit PIN first to turn App Lock on.' });
        return;
      }
      onUpdatePrefs({ enabled: true });
      setMsg({ text: 'App Lock enabled ✓' });
    } else {
      onUpdatePrefs({ enabled: false });
      setMsg({ text: 'App Lock turned off.' });
    }
    window.setTimeout(() => setMsg(null), 2400);
  };

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4}$/.test(pin1)) {
      setMsg({ text: 'PIN must be exactly 4 digits.', err: true });
      return;
    }
    if (pin1 !== pin2) {
      setMsg({ text: 'PINs do not match.', err: true });
      return;
    }
    await onSetPin(pin1);
    onUpdatePrefs({ enabled: true });
    setPin1('');
    setPin2('');
    setEditingPin(false);
    setMsg({ text: 'PIN saved & App Lock enabled ✓' });
    window.setTimeout(() => setMsg(null), 2500);
  };

  const methodOptions: Array<{ id: AppLockMethod; label: string }> = supportsBiometric
    ? [
        { id: 'both', label: 'Fingerprint + PIN' },
        { id: 'biometric', label: 'Fingerprint only' },
        { id: 'pin', label: 'PIN only' },
      ]
    : [{ id: 'pin', label: '4-digit PIN' }];

  return (
    <div className="rounded-[14px] border border-[var(--border)] bg-[var(--bg)] p-3.5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-[var(--gold)]" />
          <div>
            <div className="text-[12px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Privacy &amp; App Lock
            </div>
            <p className="text-[11.5px] text-[var(--text-muted)]">
              Lock chats &amp; reflections with {supportsBiometric ? 'fingerprint or PIN' : 'a 4-digit PIN'}
            </p>
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={prefs.enabled}
          onClick={handleToggle}
          className="relative h-7 w-12 shrink-0 rounded-full transition-colors"
          style={{
            backgroundColor: prefs.enabled ? 'var(--accent)' : 'var(--border)',
          }}
        >
          <span
            className="absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-transform"
            style={{
              transform: prefs.enabled ? 'translateX(22px)' : 'translateX(4px)',
              left: 0,
            }}
          />
        </button>
      </div>

      {/* Method selector */}
      <div className="space-y-1.5">
        <div className="text-[11px] font-semibold text-[var(--text-muted)]">Unlock method</div>
        <div className="flex flex-wrap gap-1.5">
          {methodOptions.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                onUpdatePrefs({ method: m.id });
                if ((m.id === 'pin' || m.id === 'both') && !hasPin) {
                  setEditingPin(true);
                }
              }}
              className="inline-flex items-center gap-1 rounded-full border px-3 py-1 text-[11.5px] font-semibold transition"
              style={
                prefs.method === m.id
                  ? {
                      borderColor: 'var(--gold)',
                      backgroundColor: 'var(--gold-soft)',
                      color: 'var(--gold)',
                    }
                  : {
                      borderColor: 'var(--border)',
                      backgroundColor: 'var(--surface)',
                      color: 'var(--text-muted)',
                    }
              }
            >
              {m.id !== 'pin' && <Fingerprint className="h-3 w-3" />}
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {/* Auto-lock timer */}
      {prefs.enabled && (
        <div className="space-y-1.5">
          <div className="text-[11px] font-semibold text-[var(--text-muted)]">Auto-lock after</div>
          <div className="flex flex-wrap gap-1.5">
            {TIMEOUT_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => onUpdatePrefs({ timeoutSec: opt.value })}
                className="rounded-full border px-2.5 py-1 text-[11px] font-semibold transition"
                style={
                  prefs.timeoutSec === opt.value
                    ? {
                        borderColor: 'var(--accent)',
                        backgroundColor: 'var(--accent-soft)',
                        color: 'var(--accent)',
                      }
                    : {
                        borderColor: 'var(--border)',
                        backgroundColor: 'var(--surface)',
                        color: 'var(--text-muted)',
                      }
                }
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Set / change PIN */}
      {editingPin ? (
        <form onSubmit={handleSavePin} className="space-y-2 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-3">
          <div className="grid grid-cols-2 gap-2">
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={pin1}
              onChange={(e) => setPin1(e.target.value.replace(/\D/g, '').slice(0, 4))}
              placeholder="New 4-digit PIN"
              className="field text-center text-[15px] tracking-widest"
            />
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={pin2}
              onChange={(e) => setPin2(e.target.value.replace(/\D/g, '').slice(0, 4))}
              placeholder="Confirm PIN"
              className="field text-center text-[15px] tracking-widest"
            />
          </div>
          <div className="flex gap-2">
            <button type="submit" className="btn-primary flex-1 min-h-[38px] text-[12.5px]">
              Save PIN
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingPin(false);
                setPin1('');
                setPin2('');
              }}
              className="rounded-[12px] border border-[var(--border)] px-3.5 text-[12.5px] font-semibold text-[var(--text-muted)]"
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setEditingPin(true)}
            className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] px-3 text-[12px] font-semibold text-[var(--text)]"
          >
            <Lock className="h-3.5 w-3.5 text-[var(--accent)]" />
            {hasPin ? 'Change PIN' : 'Set 4-digit PIN'}
          </button>
          {prefs.enabled && (
            <button
              type="button"
              onClick={onLockNow}
              className="min-h-[36px] rounded-[12px] border border-[var(--gold)]/50 bg-[var(--gold-soft)] px-3 text-[12px] font-semibold text-[var(--gold)]"
            >
              Lock now
            </button>
          )}
        </div>
      )}

      {msg && (
        <p
          className="text-[11.5px] font-semibold"
          style={{ color: msg.err ? 'var(--danger)' : 'var(--gold)' }}
        >
          {msg.text}
        </p>
      )}
    </div>
  );
};

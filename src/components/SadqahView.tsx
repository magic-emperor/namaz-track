import React, { useState } from 'react';
import { ArrowLeft, Trash2 } from 'lucide-react';
import {
  type Payment,
  type SadqahSummary,
  type ThemePreference,
  type UserSettings,
} from '../types';
import { formatMoney } from '../lib/calculations';
import { formatDate } from '../lib/dates';
import { DatePickerField } from './DatePickerField';
import { ConfirmModal } from './ConfirmModal';

interface SadqahViewProps {
  today: string;
  userEmail?: string;
  displayName?: string | null;
  demoMode: boolean;
  sadqah: SadqahSummary;
  payments: Payment[];
  settings: UserSettings;
  themePreference: ThemePreference;
  onBack: () => void;
  onChangeTheme: (next: ThemePreference) => void;
  onUpdateSettings: (patch: Partial<UserSettings>) => Promise<string | null>;
  onAddPayment: (amount: number, paidOn: string, note?: string) => Promise<string | null>;
  onDeletePayment: (id: string) => Promise<string | null>;
  onExportJson: () => void;
  onResetDemo: () => void;
  onSignOut: () => void;
}

export const SadqahView: React.FC<SadqahViewProps> = ({
  today,
  userEmail,
  displayName,
  demoMode,
  sadqah,
  payments,
  settings,
  themePreference,
  onBack,
  onChangeTheme,
  onUpdateSettings,
  onAddPayment,
  onDeletePayment,
  onExportJson,
  onResetDemo,
  onSignOut,
}) => {
  const [showCustomPay, setShowCustomPay] = useState(false);
  const [showRateEditor, setShowRateEditor] = useState(false);
  const [showMoreSettings, setShowMoreSettings] = useState(false);
  const [amountInput, setAmountInput] = useState('');
  const [paidOn, setPaidOn] = useState(today);
  const [note, setNote] = useState('');
  const [rateDraft, setRateDraft] = useState(String(settings.sadqah_rate));
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    danger?: boolean;
    onConfirm: () => void;
  } | null>(null);

  const sym = settings.currency_symbol;
  const effectiveDue = settings.sadqah_enabled ? sadqah.due : 0;

  const handleQuickPayDue = () => {
    if (!effectiveDue) return;
    setConfirmState({
      title: `Mark ${formatMoney(effectiveDue, sym)} as paid?`,
      description: 'Confirm only after you have given this Sadqah.',
      confirmLabel: 'Yes, paid',
      danger: false,
      onConfirm: () => {
        setConfirmState(null);
        setError(null);
        setSubmitting(true);
        void onAddPayment(effectiveDue, today, 'Cleared pending balance').then((err) => {
          setSubmitting(false);
          if (err) setError(err);
          else setMessage(`Recorded ${formatMoney(effectiveDue, sym)}. May Allah accept it.`);
        });
      },
    });
  };

  const handleCustomSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const amt = Number(amountInput);
    if (!Number.isFinite(amt) || amt <= 0) {
      setError('Enter a valid amount greater than zero.');
      return;
    }
    setSubmitting(true);
    const err = await onAddPayment(Math.floor(amt), paidOn, note);
    setSubmitting(false);
    if (err) setError(err);
    else {
      setMessage(`Recorded ${formatMoney(Math.floor(amt), sym)}. May Allah accept it.`);
      setAmountInput('');
      setNote('');
      setPaidOn(today);
      setShowCustomPay(false);
    }
  };

  const cycleTheme = async () => {
    const order: ThemePreference[] = ['system', 'light', 'dark'];
    const next = order[(order.indexOf(themePreference) + 1) % order.length];
    onChangeTheme(next);
    await onUpdateSettings({ theme: next });
  };

  const themeLabel =
    themePreference === 'system' ? 'System' : themePreference === 'dark' ? 'Dark' : 'Light';

  return (
    <div className="flex flex-col gap-3 px-5 pt-2 pb-6">
      <ConfirmModal
        open={Boolean(confirmState)}
        title={confirmState?.title ?? ''}
        description={confirmState?.description}
        confirmLabel={confirmState?.confirmLabel}
        danger={confirmState?.danger}
        onConfirm={() => confirmState?.onConfirm()}
        onCancel={() => setConfirmState(null)}
      />

      <button
        type="button"
        onClick={onBack}
        className="inline-flex w-fit items-center gap-1.5 text-[13px] font-semibold text-[var(--text-muted)] hover:text-[var(--text)]"
      >
        <ArrowLeft className="h-4 w-4" />
        More
      </button>

      {/* Header matching PDF Pages 4 & 10 */}
      <div>
        <h1 className="font-display text-[26px] leading-tight text-[var(--text)]">Sadqah</h1>
        <span className="text-[13px] text-[var(--text-muted)]">Given at your own pace</span>
      </div>

      {/* Centered Pending Card matching PDF */}
      <section className="card px-5 py-6 text-center">
        <div className="text-[14px] text-[var(--text-muted)]">Pending</div>
        <div className="mt-1 font-display tabular-nums text-[56px] leading-none text-[var(--text)]">
          {formatMoney(effectiveDue, sym)}
        </div>
        <button
          type="button"
          disabled={!effectiveDue || submitting}
          onClick={handleQuickPayDue}
          className="btn-primary mt-5 w-full"
        >
          {effectiveDue > 0
            ? `Mark ${formatMoney(effectiveDue, sym)} as paid`
            : settings.sadqah_enabled
            ? 'All caught up — Alhamdulillah'
            : 'Sadqah tracking is paused'}
        </button>

        {sadqah.credit > 0 && (
          <p className="mt-3 text-[13px] text-[var(--accent)]">
            Extra credit: {formatMoney(sadqah.credit, sym)} toward later nights
          </p>
        )}
        {message && <p className="mt-3 text-[13px] font-semibold text-[var(--accent)]">{message}</p>}
        {error && (
          <p className="mt-3 text-[13px]" style={{ color: 'var(--danger)' }}>
            {error}
          </p>
        )}
      </section>

      {/* 2-col Summary matching PDF */}
      <section className="grid grid-cols-2 gap-3">
        <div className="card p-4">
          <div className="font-display tabular-nums text-[28px] leading-none text-[var(--text)]">
            {formatMoney(sadqah.given, sym)}
          </div>
          <div className="mt-1.5 text-[13px] text-[var(--text-muted)]">Total given</div>
        </div>
        <div className="card p-4">
          <div className="font-display tabular-nums text-[28px] leading-none text-[var(--text)]">
            {sadqah.missedNights}
          </div>
          <div className="mt-1.5 text-[13px] text-[var(--text-muted)]">Nights counted</div>
        </div>
      </section>

      {/* History Card matching PDF */}
      <section className="card p-4">
        <div className="flex items-center justify-between mb-2">
          <h2 className="font-display text-[20px] text-[var(--text)]">History</h2>
          <button
            type="button"
            onClick={() => setShowCustomPay((v) => !v)}
            className="text-[13px] font-semibold text-[var(--accent)]"
          >
            {showCustomPay ? 'Close' : '+ Add'}
          </button>
        </div>

        {showCustomPay && (
          <form
            onSubmit={handleCustomSubmit}
            className="mb-3 space-y-2.5 rounded-[14px] border border-[var(--border)] bg-[var(--bg)] p-3"
          >
            <div className="space-y-2.5">
              <input
                type="number"
                min={1}
                step={1}
                required
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                placeholder="Amount (₹)"
                className="field text-[14px] tabular-nums"
              />
              <DatePickerField value={paidOn} max={today} onChange={setPaidOn} />
            </div>
            <input
              type="text"
              maxLength={120}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Note (optional)"
              className="field text-[14px]"
            />
            <button type="submit" disabled={submitting} className="btn-primary w-full text-[14px]">
              Record payment
            </button>
          </form>
        )}

        {payments.length === 0 ? (
          <p className="py-2 text-[14px] text-[var(--text-muted)]">No payments recorded yet.</p>
        ) : (
          <ul className="divide-y divide-[var(--border)]">
            {payments.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-2 py-3">
                <div className="min-w-0">
                  <div className="text-[15px] text-[var(--text)]">
                    {formatDate(p.paid_on, { day: 'numeric', month: 'long' })}
                  </div>
                  {p.note && (
                    <div className="truncate text-[12px] text-[var(--text-muted)]">{p.note}</div>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-semibold tabular-nums text-[15px] text-[var(--text)]">
                    {formatMoney(p.amount, sym)}
                  </span>
                  <button
                    type="button"
                    aria-label="Delete payment"
                    onClick={() =>
                      setConfirmState({
                        title: 'Remove this payment?',
                        description: `${formatMoney(p.amount, sym)} from ${formatDate(p.paid_on, {
                          day: 'numeric',
                          month: 'long',
                        })} will be removed.`,
                        confirmLabel: 'Remove',
                        danger: true,
                        onConfirm: () => {
                          setConfirmState(null);
                          void onDeletePayment(p.id);
                        },
                      })
                    }
                    className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Your choices Card matching PDF */}
      <section className="card p-4 space-y-3">
        <h2 className="font-display text-[20px] text-[var(--text)]">Your choices</h2>

        <div className="flex items-center justify-between gap-3 py-1">
          <span className="text-[15px] text-[var(--text)]">Sadqah for a missed night</span>
          <button
            type="button"
            onClick={() => void onUpdateSettings({ sadqah_enabled: !settings.sadqah_enabled })}
            className="min-h-[40px] min-w-[68px] rounded-[12px] border border-[var(--accent)] px-3.5 text-[14px] font-semibold text-[var(--text)] transition"
            style={
              settings.sadqah_enabled
                ? { backgroundColor: 'var(--accent-soft)' }
                : { backgroundColor: 'transparent' }
            }
          >
            {settings.sadqah_enabled ? 'On' : 'Off'}
          </button>
        </div>

        <div className="flex items-center justify-between gap-3 py-1">
          <span className="text-[15px] text-[var(--text)]">Amount per missed night (₹)</span>
          <button
            type="button"
            onClick={() => {
              setRateDraft(String(settings.sadqah_rate));
              setShowRateEditor((v) => !v);
            }}
            className="min-h-[40px] min-w-[68px] rounded-[12px] border border-[var(--accent)] px-3.5 text-[14px] font-semibold tabular-nums text-[var(--text)]"
          >
            {formatMoney(settings.sadqah_rate, sym)}
          </button>
        </div>

        {showRateEditor && (
          <div className="space-y-2.5 rounded-[14px] border border-[var(--border)] bg-[var(--bg)] p-3">
            <div className="flex gap-2">
              <input
                type="number"
                min={0}
                step={1}
                value={rateDraft}
                onChange={(e) => setRateDraft(e.target.value)}
                className="field flex-1 text-[14px] tabular-nums"
                aria-label="Sadqah amount per night in rupees"
              />
              <button
                type="button"
                onClick={async () => {
                  const parsed = Math.max(0, Math.floor(Number(rateDraft)));
                  if (!Number.isFinite(parsed)) return;
                  await onUpdateSettings({
                    sadqah_rate: parsed,
                    currency_code: 'INR',
                    currency_symbol: '₹',
                  });
                  setShowRateEditor(false);
                }}
                className="btn-primary px-4 text-[14px]"
              >
                Save
              </button>
            </div>
            <p className="text-[12px] text-[var(--text-muted)]">
              Amount per missed Tahajjud night in Indian Rupees (₹ INR).
            </p>
          </div>
        )}

        <div className="flex items-center justify-between gap-3 py-1">
          <span className="text-[15px] text-[var(--text)]">Appearance</span>
          <button
            type="button"
            onClick={() => void cycleTheme()}
            className="min-h-[40px] min-w-[82px] rounded-[12px] border border-[var(--accent)] px-3.5 text-[14px] font-semibold text-[var(--text)]"
          >
            {themeLabel}
          </button>
        </div>

        <button
          type="button"
          onClick={() => setShowMoreSettings((v) => !v)}
          className="w-full pt-2 text-left text-[13px] font-semibold text-[var(--text-muted)] hover:text-[var(--text)]"
        >
          {showMoreSettings ? 'Hide account & backup' : 'Account, start date & backup →'}
        </button>

        {showMoreSettings && (
          <div className="space-y-3 border-t border-[var(--border)] pt-3">
            <label className="flex cursor-pointer items-center justify-between gap-3 text-[14px]">
              <span>Show Hijri date</span>
              <input
                type="checkbox"
                checked={settings.show_hijri}
                onChange={(e) => void onUpdateSettings({ show_hijri: e.target.checked })}
                className="h-5 w-5 rounded accent-[var(--accent)]"
              />
            </label>

            <DatePickerField
              label="Counting start date"
              value={settings.start_date}
              max={today}
              onChange={(iso) => void onUpdateSettings({ start_date: iso })}
            />

            {userEmail && !demoMode && (
              <div className="text-[13px] text-[var(--text-muted)]">
                {displayName ? `${displayName} · ` : ''}
                {userEmail}
              </div>
            )}

            <button type="button" onClick={onExportJson} className="btn-outline w-full text-[14px]">
              Export backup (JSON)
            </button>

            {demoMode && (
              <button
                type="button"
                onClick={() =>
                  setConfirmState({
                    title: 'Reset sample data?',
                    description: 'Preview data will return to defaults.',
                    confirmLabel: 'Reset',
                    danger: true,
                    onConfirm: () => {
                      setConfirmState(null);
                      onResetDemo();
                    },
                  })
                }
                className="btn-outline w-full text-[14px]"
              >
                Reset sample data
              </button>
            )}

            <button
              type="button"
              onClick={onSignOut}
              className="min-h-[46px] w-full rounded-[14px] font-semibold text-[14px]"
              style={{ backgroundColor: 'var(--danger-soft)', color: 'var(--danger)' }}
            >
              {demoMode ? 'Exit preview' : 'Switch profile / Sign out'}
            </button>
          </div>
        )}
      </section>

      <p className="py-1 text-center text-[13px] text-[var(--text-muted)]">
        Tonight is a new chance.
      </p>
    </div>
  );
};

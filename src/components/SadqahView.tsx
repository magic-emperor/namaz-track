import React, { useState } from 'react';
import { Trash2 } from 'lucide-react';
import type { Payment, SadqahSummary, UserSettings } from '../types';
import { formatMoney } from '../lib/calculations';
import { formatDate } from '../lib/dates';

interface SadqahViewProps {
  today: string;
  sadqah: SadqahSummary;
  payments: Payment[];
  settings: UserSettings;
  onAddPayment: (amount: number, paidOn: string, note?: string) => Promise<string | null>;
  onDeletePayment: (id: string) => Promise<string | null>;
  onSelectDayAndEdit: (day: string) => void;
}

export const SadqahView: React.FC<SadqahViewProps> = ({
  today,
  sadqah,
  payments,
  settings,
  onAddPayment,
  onDeletePayment,
  onSelectDayAndEdit,
}) => {
  const [amountInput, setAmountInput] = useState<string>('');
  const [paidOn, setPaidOn] = useState<string>(today);
  const [note, setNote] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const sym = settings.currency_symbol;

  const handleQuickPayDue = async () => {
    if (!sadqah.due) return;
    if (!window.confirm(`Have you given ${formatMoney(sadqah.due, sym)} as Sadqah?`)) return;
    setError(null);
    setSuccess(null);
    setSubmitting(true);
    const err = await onAddPayment(sadqah.due, today, 'Cleared pending balance');
    setSubmitting(false);
    if (err) setError(err);
    else setSuccess(`Recorded ${formatMoney(sadqah.due, sym)}. May Allah accept it.`);
  };

  const handleCustomSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    const amt = Number(amountInput);
    if (!Number.isFinite(amt) || amt <= 0) {
      setError('Enter a valid amount greater than zero.');
      return;
    }
    setSubmitting(true);
    const err = await onAddPayment(Math.floor(amt), paidOn, note);
    setSubmitting(false);
    if (err) {
      setError(err);
    } else {
      setSuccess(`Recorded ${formatMoney(Math.floor(amt), sym)}. May Allah accept it.`);
      setAmountInput('');
      setNote('');
      setPaidOn(today);
    }
  };

  const handleDelete = async (payment: Payment) => {
    if (
      !window.confirm(
        `Remove this ${formatMoney(payment.amount, sym)} payment from ${formatDate(payment.paid_on, {
          day: 'numeric',
          month: 'short',
        })}?`
      )
    ) {
      return;
    }
    const err = await onDeletePayment(payment.id);
    if (err) setError(err);
  };

  return (
    <div className="flex flex-col gap-4 px-5 pt-4 pb-6">
      <div>
        <h1 className="font-display text-[26px] leading-tight text-[var(--text)]">Sadqah</h1>
        <span className="text-[13px] text-[var(--text-muted)]">
          Calculated from {formatDate(settings.start_date, { day: 'numeric', month: 'short', year: 'numeric' })} · never double-charged
        </span>
      </div>

      {/* Balance Card */}
      <section className="card p-5">
        <span className="text-[13px] text-[var(--text-muted)]">Pending balance</span>
        <div
          className="font-display tabular-nums text-[44px] leading-tight mt-0.5"
          style={{ color: sadqah.due > 0 ? 'var(--accent)' : 'var(--text)' }}
        >
          {formatMoney(sadqah.due, sym)}
        </div>
        <p className="mt-1 text-[13px] text-[var(--text-muted)]">
          {sadqah.missedNights} missed {sadqah.missedNights === 1 ? 'night' : 'nights'} ×{' '}
          {formatMoney(sadqah.rate, sym)} = {formatMoney(sadqah.totalOwed, sym)} owed
        </p>

        {sadqah.credit > 0 && (
          <p className="mt-2.5 rounded-[12px] bg-[var(--accent-soft)] px-3 py-2 text-[13px] text-[var(--accent)]">
            Extra credit: {formatMoney(sadqah.credit, sym)} counted toward future nights
          </p>
        )}

        <button
          type="button"
          disabled={!sadqah.due || submitting}
          onClick={handleQuickPayDue}
          className="mt-4 min-h-[48px] w-full rounded-[14px] font-semibold text-[15px] transition disabled:opacity-45 disabled:cursor-not-allowed"
          style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
        >
          {sadqah.due > 0
            ? `Mark ${formatMoney(sadqah.due, sym)} as paid`
            : 'All caught up — Alhamdulillah'}
        </button>
      </section>

      {/* Summary Row */}
      <section className="grid grid-cols-3 gap-2 text-center">
        <div className="card p-3">
          <div className="font-display tabular-nums text-[22px] leading-none text-[var(--text)]">
            {sadqah.missedNights}
          </div>
          <div className="mt-1 text-[12px] text-[var(--text-muted)]">Missed</div>
        </div>
        <div className="card p-3">
          <div className="font-display tabular-nums text-[22px] leading-none text-[var(--accent)]">
            {formatMoney(sadqah.given, sym)}
          </div>
          <div className="mt-1 text-[12px] text-[var(--text-muted)]">Given</div>
        </div>
        <div className="card p-3">
          <div className="font-display tabular-nums text-[22px] leading-none text-[var(--text)]">
            {formatMoney(sadqah.rate, sym)}
          </div>
          <div className="mt-1 text-[12px] text-[var(--text-muted)]">Per night</div>
        </div>
      </section>

      {/* Record Custom Payment */}
      <section className="card p-4">
        <h2 className="font-display text-[20px] text-[var(--text)] mb-3">Record a payment</h2>
        <form onSubmit={handleCustomSubmit} className="space-y-3">
          <div className="grid grid-cols-2 gap-2.5">
            <label className="block">
              <span className="text-[13px] font-semibold text-[var(--text)]">
                Amount ({sym.trim()})
              </span>
              <input
                type="number"
                min={1}
                step={1}
                required
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                placeholder={String(sadqah.due || sadqah.rate)}
                className="field mt-1 tabular-nums text-[15px]"
              />
            </label>
            <label className="block">
              <span className="text-[13px] font-semibold text-[var(--text)]">Date given</span>
              <input
                type="date"
                max={today}
                required
                value={paidOn}
                onChange={(e) => setPaidOn(e.target.value)}
                className="field mt-1 text-[14px]"
              />
            </label>
          </div>

          <label className="block">
            <span className="text-[13px] font-semibold text-[var(--text)]">Note (optional)</span>
            <input
              type="text"
              maxLength={120}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Masjid box, charity…"
              className="field mt-1 text-[15px]"
            />
          </label>

          {error && (
            <p
              role="alert"
              className="rounded-[12px] px-3 py-2 text-[13px]"
              style={{ backgroundColor: 'var(--danger-soft)', color: 'var(--danger)' }}
            >
              {error}
            </p>
          )}
          {success && (
            <p className="rounded-[12px] bg-[var(--accent-soft)] px-3 py-2 text-[13px] text-[var(--accent)]">
              {success}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="min-h-[48px] w-full rounded-[14px] border border-[var(--accent)] bg-transparent font-semibold text-[14px] text-[var(--text)] transition hover:bg-[var(--accent-soft)] disabled:opacity-50"
          >
            Add payment
          </button>
        </form>
      </section>

      {/* Missed Nights */}
      {sadqah.missedDays.length > 0 && (
        <section className="card p-4">
          <h2 className="font-display text-[20px] text-[var(--text)]">
            Missed nights ({sadqah.missedDays.length})
          </h2>
          <p className="mt-0.5 mb-3 text-[12px] text-[var(--text-muted)]">
            Tap a date to mark Tahajjud prayed or excused.
          </p>
          <div className="flex flex-wrap gap-1.5">
            {[...sadqah.missedDays].reverse().slice(0, 20).map((day) => (
              <button
                key={day}
                type="button"
                onClick={() => onSelectDayAndEdit(day)}
                className="rounded-[10px] border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-[12px] font-semibold text-[var(--text)] transition hover:border-[var(--accent)]"
              >
                {formatDate(day, { day: 'numeric', month: 'short' })}
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Payment Log */}
      <section className="card p-4">
        <h2 className="font-display text-[20px] text-[var(--text)] mb-2">History</h2>
        {payments.length === 0 ? (
          <p className="py-3 text-[13px] text-[var(--text-muted)]">No payments recorded yet.</p>
        ) : (
          <ul className="divide-y divide-[var(--border)]">
            {payments.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <div className="flex items-baseline gap-2">
                    <span className="tabular-nums font-semibold text-[15px] text-[var(--text)]">
                      {formatMoney(p.amount, sym)}
                    </span>
                    <span className="text-[12px] text-[var(--text-muted)]">
                      {formatDate(p.paid_on, { day: 'numeric', month: 'short', year: 'numeric' })}
                    </span>
                  </div>
                  {p.note && (
                    <p className="truncate text-[13px] text-[var(--text-muted)] mt-0.5">{p.note}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => handleDelete(p)}
                  aria-label={`Delete payment of ${formatMoney(p.amount, sym)}`}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--text-muted)] transition hover:bg-[var(--danger-soft)] hover:text-[var(--danger)]"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};

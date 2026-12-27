import React, { useMemo, useState } from 'react';
import { ArrowLeft, Bookmark, Plus, Trash2 } from 'lucide-react';
import type { SavedQuote, SharedQuote } from '../types';
import {
  BEST_QURAN_VERSES,
  CURATED_QUOTES,
  getQuoteOfTheDay,
} from '../lib/deenContent';

interface QuotesViewProps {
  today: string;
  savedQuotes: SavedQuote[];
  sharedQuotes: SharedQuote[];
  onBack: () => void;
  onToggleSaveItem: (item: {
    ref_key?: string;
    kind: 'quote' | 'verse';
    arabic?: string;
    text: string;
    source: string;
  }) => Promise<string | null>;
  onDeleteSavedQuote: (id: string) => Promise<void>;
  onAddSharedQuote: (input: {
    text: string;
    source: string;
    theme: string;
    arabic?: string;
    kind?: 'quote' | 'verse';
  }) => Promise<string | null>;
}

export const QuotesView: React.FC<QuotesViewProps> = ({
  today,
  savedQuotes,
  sharedQuotes,
  onBack,
  onToggleSaveItem,
  onDeleteSavedQuote,
  onAddSharedQuote,
}) => {
  const [filter, setFilter] = useState<'all' | 'shared' | 'saved'>('all');
  const [showAdd, setShowAdd] = useState(false);
  const [quoteText, setQuoteText] = useState('');
  const [quoteSource, setQuoteSource] = useState('');
  const [quoteTheme, setQuoteTheme] = useState('Reminder');
  const [shareWithOther, setShareWithOther] = useState(true);

  const qod = useMemo(() => getQuoteOfTheDay(today), [today]);
  const savedKeys = useMemo(
    () => new Set(savedQuotes.map((s) => s.ref_key).filter(Boolean) as string[]),
    [savedQuotes]
  );

  const combinedLibrary = useMemo(
    () => [
      ...CURATED_QUOTES.map((q) => ({
        key: q.key,
        kind: 'quote' as const,
        text: q.text,
        source: q.source,
        theme: q.theme,
        arabic: undefined as string | undefined,
      })),
      ...BEST_QURAN_VERSES.map((v) => ({
        key: v.key,
        kind: 'verse' as const,
        arabic: v.arabic,
        text: v.translation,
        source: v.reference,
        theme: v.theme,
      })),
    ],
    []
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quoteText.trim()) return;
    if (shareWithOther) {
      await onAddSharedQuote({
        text: quoteText,
        source: quoteSource.trim() || 'Shared reminder',
        theme: quoteTheme.trim() || 'Reminder',
      });
      setFilter('shared');
    } else {
      await onToggleSaveItem({
        kind: 'quote',
        text: quoteText,
        source: quoteSource.trim() || 'Personal note',
      });
      setFilter('saved');
    }
    setQuoteText('');
    setQuoteSource('');
    setShowAdd(false);
  };

  return (
    <div className="flex flex-col gap-3 px-5 pt-2 pb-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[var(--text-muted)] hover:text-[var(--text)] w-fit"
      >
        <ArrowLeft className="h-4 w-4" />
        More
      </button>

      <div className="flex items-start justify-between gap-2">
        <div>
          <h1 className="font-display text-[26px] leading-tight text-[var(--text)]">
            Quotes &amp; Verses
          </h1>
          <span className="text-[13px] text-[var(--text-muted)]">
            {combinedLibrary.length} curated + shared reminders
          </span>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="btn-primary flex min-h-[40px] items-center gap-1 px-3 text-[13px]"
        >
          <Plus className="h-4 w-4" />
          Add
        </button>
      </div>

      {/* Quote of the day */}
      <section className="night-card p-5">
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <span className="text-[12px] font-semibold uppercase tracking-wider" style={{ color: 'var(--gold)' }}>
            Quote of the day · {qod.theme}
          </span>
          <button
            type="button"
            aria-label="Save quote of the day"
            onClick={() =>
              void onToggleSaveItem({
                ref_key: qod.key,
                kind: 'quote',
                text: qod.text,
                source: qod.source,
              })
            }
            className="flex h-8 w-8 items-center justify-center rounded-lg border"
            style={{
              borderColor: 'var(--night-border)',
              color: savedKeys.has(qod.key) ? 'var(--gold)' : 'var(--night-text)',
            }}
          >
            <Bookmark className="h-4 w-4" fill={savedKeys.has(qod.key) ? 'currentColor' : 'none'} />
          </button>
        </div>
        <p className="font-display text-[20px] leading-snug" style={{ color: 'var(--night-text)' }}>
          “{qod.text}”
        </p>
        <p className="mt-2 text-[13px]" style={{ color: 'var(--night-muted)' }}>
          {qod.source}
        </p>
      </section>

      {showAdd && (
        <form onSubmit={handleSubmit} className="card p-4 space-y-2.5">
          <h2 className="font-display text-[20px] text-[var(--text)]">Add a quote</h2>
          <textarea
            rows={3}
            required
            value={quoteText}
            onChange={(e) => setQuoteText(e.target.value)}
            placeholder="Write a Quranic reminder or quote…"
            className="field resize-none text-[14px]"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              value={quoteSource}
              onChange={(e) => setQuoteSource(e.target.value)}
              placeholder="Source (optional)"
              className="field text-[13px]"
            />
            <input
              value={quoteTheme}
              onChange={(e) => setQuoteTheme(e.target.value)}
              placeholder="Theme"
              className="field text-[13px]"
            />
          </div>
          <label className="flex items-center justify-between text-[13px] text-[var(--text-muted)]">
            <span>Share &amp; notify the other person</span>
            <input
              type="checkbox"
              checked={shareWithOther}
              onChange={(e) => setShareWithOther(e.target.checked)}
              className="h-4 w-4 rounded accent-[var(--accent)]"
            />
          </label>
          <button type="submit" className="btn-primary w-full">
            {shareWithOther ? 'Share quote' : 'Save privately'}
          </button>
        </form>
      )}

      {/* Filter */}
      <div className="grid grid-cols-3 gap-1.5">
        {(
          [
            { id: 'all', label: `All (${combinedLibrary.length})` },
            { id: 'shared', label: `Shared (${sharedQuotes.length})` },
            { id: 'saved', label: `Saved (${savedQuotes.length})` },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setFilter(t.id)}
            className="min-h-[38px] rounded-[12px] border text-[12.5px] font-semibold"
            style={
              filter === t.id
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
            {t.label}
          </button>
        ))}
      </div>

      {filter === 'all' && (
        <div className="space-y-2.5">
          {combinedLibrary.map((item) => {
            const saved = savedKeys.has(item.key);
            return (
              <article key={item.key} className="card p-4">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[12px] font-semibold text-[var(--gold)]">
                    {item.kind === 'verse' ? `Quran · ${item.theme}` : item.theme}
                  </span>
                  <button
                    type="button"
                    aria-label={saved ? 'Remove bookmark' : 'Save quote'}
                    onClick={() =>
                      void onToggleSaveItem({
                        ref_key: item.key,
                        kind: item.kind,
                        arabic: item.arabic,
                        text: item.text,
                        source: item.source,
                      })
                    }
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--text-muted)]"
                    style={saved ? { color: 'var(--gold)', borderColor: 'var(--gold)' } : undefined}
                  >
                    <Bookmark className="h-4 w-4" fill={saved ? 'currentColor' : 'none'} />
                  </button>
                </div>
                {item.arabic && (
                  <p dir="rtl" className="mt-2 text-right text-[19px] leading-loose text-[var(--text)]">
                    {item.arabic}
                  </p>
                )}
                <p className="mt-2 text-[14px] leading-relaxed text-[var(--text)]">“{item.text}”</p>
                <p className="mt-1.5 text-[12px] text-[var(--text-muted)]">{item.source}</p>
              </article>
            );
          })}
        </div>
      )}

      {filter === 'shared' && (
        <div className="space-y-2.5">
          {sharedQuotes.length === 0 ? (
            <div className="card p-6 text-center text-[13px] text-[var(--text-muted)]">
              No shared quotes yet. Tap <strong>+ Add</strong> to send a daily reminder!
            </div>
          ) : (
            sharedQuotes.map((sq) => (
              <article key={sq.id} className="card p-4">
                <div className="text-[12px] font-semibold text-[var(--gold)]">
                  From {sq.author_name} · {sq.theme}
                </div>
                {sq.arabic && (
                  <p dir="rtl" className="mt-2 text-right text-[19px] leading-loose text-[var(--text)]">
                    {sq.arabic}
                  </p>
                )}
                <p className="mt-2 text-[14px] leading-relaxed text-[var(--text)]">“{sq.text}”</p>
                <p className="mt-1.5 text-[12px] text-[var(--text-muted)]">{sq.source}</p>
              </article>
            ))
          )}
        </div>
      )}

      {filter === 'saved' && (
        <div className="space-y-2.5">
          {savedQuotes.length === 0 ? (
            <div className="card p-6 text-center text-[13px] text-[var(--text-muted)]">
              Bookmark any verse or quote to keep it here.
            </div>
          ) : (
            savedQuotes.map((s) => (
              <article key={s.id} className="card p-4">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[12px] font-semibold text-[var(--gold)]">
                    {s.kind === 'verse' ? 'Saved verse' : 'Saved quote'}
                  </span>
                  <button
                    type="button"
                    aria-label="Delete saved quote"
                    onClick={() => void onDeleteSavedQuote(s.id)}
                    className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                {s.arabic && (
                  <p dir="rtl" className="mt-2 text-right text-[19px] leading-loose text-[var(--text)]">
                    {s.arabic}
                  </p>
                )}
                <p className="mt-2 text-[14px] leading-relaxed text-[var(--text)]">“{s.text}”</p>
                <p className="mt-1.5 text-[12px] text-[var(--text-muted)]">{s.source}</p>
              </article>
            ))
          )}
        </div>
      )}
    </div>
  );
};

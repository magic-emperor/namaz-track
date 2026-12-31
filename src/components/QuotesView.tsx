import React, { useMemo, useState } from 'react';
import { ArrowLeft, Bookmark, Plus, Search, Trash2, X } from 'lucide-react';
import type { SavedQuote, SharedQuote } from '../types';
import { BEST_QURAN_VERSES, CURATED_QUOTES, getQuoteOfTheDay } from '../lib/deenContent';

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
  const [searchQuery, setSearchQuery] = useState('');
  const [themeFilter, setThemeFilter] = useState('All');
  const [showAdd, setShowAdd] = useState(false);
  const [entryKind, setEntryKind] = useState<'verse' | 'quote'>('verse');
  const [arabicText, setArabicText] = useState('');
  const [quoteText, setQuoteText] = useState('');
  const [quoteSource, setQuoteSource] = useState('');
  const [quoteTheme, setQuoteTheme] = useState('Hope');
  const [shareWithOther, setShareWithOther] = useState(true);

  const qod = useMemo(() => getQuoteOfTheDay(today), [today]);
  const savedKeys = useMemo(
    () => new Set(savedQuotes.map((s) => s.ref_key).filter(Boolean) as string[]),
    [savedQuotes]
  );

  const combinedLibrary = useMemo(
    () => [
      ...BEST_QURAN_VERSES.map((v) => ({
        key: v.key,
        kind: 'verse' as const,
        arabic: v.arabic,
        text: v.translation,
        source: v.reference,
        theme: v.theme,
      })),
      ...CURATED_QUOTES.map((q) => ({
        key: q.key,
        kind: 'quote' as const,
        text: q.text,
        source: q.source,
        theme: q.theme,
        arabic: undefined as string | undefined,
      })),
    ],
    []
  );

  const allThemes = useMemo(() => {
    const set = new Set<string>(['All']);
    for (const item of combinedLibrary) if (item.theme) set.add(item.theme);
    for (const sq of sharedQuotes) if (sq.theme) set.add(sq.theme);
    return Array.from(set);
  }, [combinedLibrary, sharedQuotes]);

  const filteredLibrary = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return combinedLibrary.filter((item) => {
      if (themeFilter !== 'All' && item.theme !== themeFilter) return false;
      if (!q) return true;
      return (
        item.text.toLowerCase().includes(q) ||
        item.source.toLowerCase().includes(q) ||
        item.theme.toLowerCase().includes(q) ||
        (item.arabic ?? '').includes(q)
      );
    });
  }, [combinedLibrary, searchQuery, themeFilter]);

  const filteredShared = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sharedQuotes.filter((sq) => {
      if (themeFilter !== 'All' && sq.theme !== themeFilter) return false;
      if (!q) return true;
      return (
        sq.text.toLowerCase().includes(q) ||
        sq.source.toLowerCase().includes(q) ||
        sq.theme.toLowerCase().includes(q) ||
        (sq.arabic ?? '').includes(q) ||
        sq.author_name.toLowerCase().includes(q)
      );
    });
  }, [searchQuery, sharedQuotes, themeFilter]);

  const filteredSaved = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return savedQuotes;
    return savedQuotes.filter(
      (s) =>
        s.text.toLowerCase().includes(q) ||
        s.source.toLowerCase().includes(q) ||
        (s.arabic ?? '').includes(q)
    );
  }, [savedQuotes, searchQuery]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quoteText.trim()) return;
    const defaultSource = entryKind === 'verse' ? 'Quran' : 'Islamic reminder';
    if (shareWithOther) {
      await onAddSharedQuote({
        kind: entryKind,
        arabic: entryKind === 'verse' ? arabicText : undefined,
        text: quoteText,
        source: quoteSource.trim() || defaultSource,
        theme: quoteTheme.trim() || 'Reminder',
      });
      setFilter('shared');
    } else {
      await onToggleSaveItem({
        kind: entryKind,
        arabic: entryKind === 'verse' ? arabicText.trim() || undefined : undefined,
        text: quoteText,
        source: quoteSource.trim() || defaultSource,
      });
      setFilter('saved');
    }
    setArabicText('');
    setQuoteText('');
    setQuoteSource('');
    setShowAdd(false);
  };

  return (
    <div className="flex flex-col gap-3 px-5 pt-2 pb-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex w-fit items-center gap-1.5 text-[13px] font-semibold text-[var(--text-muted)] hover:text-[var(--text)]"
      >
        <ArrowLeft className="h-4 w-4" />
        More
      </button>

      <div className="flex items-start justify-between gap-2">
        <div>
          <h1 className="font-display text-[26px] leading-tight text-[var(--text)]">
            Quran Quotes &amp; Reminders
          </h1>
          <span className="text-[13px] text-[var(--text-muted)]">
            {combinedLibrary.length} curated ayahs &amp; reminders
          </span>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="btn-primary flex min-h-[40px] shrink-0 items-center gap-1 px-3 text-[13px]"
        >
          <Plus className="h-4 w-4" />
          Add
        </button>
      </div>

      {/* Reminder of the day */}
      <section className="night-card p-5">
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <span
            className="text-[12px] font-semibold uppercase tracking-wider"
            style={{ color: 'var(--gold)' }}
          >
            Reminder of the day · {qod.theme}
          </span>
          <button
            type="button"
            aria-label="Bookmark reminder"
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
          <h2 className="font-display text-[20px] text-[var(--text)]">
            Add a favorite ayah or reminder
          </h2>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => setEntryKind('verse')}
              className="min-h-[38px] rounded-[12px] border text-[13px] font-semibold"
              style={
                entryKind === 'verse'
                  ? {
                      backgroundColor: 'var(--accent)',
                      borderColor: 'var(--accent)',
                      color: 'var(--accent-contrast)',
                    }
                  : {
                      backgroundColor: 'var(--bg)',
                      borderColor: 'var(--border)',
                      color: 'var(--text-muted)',
                    }
              }
            >
              Quran Verse / Ayah
            </button>
            <button
              type="button"
              onClick={() => setEntryKind('quote')}
              className="min-h-[38px] rounded-[12px] border text-[13px] font-semibold"
              style={
                entryKind === 'quote'
                  ? {
                      backgroundColor: 'var(--accent)',
                      borderColor: 'var(--accent)',
                      color: 'var(--accent-contrast)',
                    }
                  : {
                      backgroundColor: 'var(--bg)',
                      borderColor: 'var(--border)',
                      color: 'var(--text-muted)',
                    }
              }
            >
              Quote / Reminder
            </button>
          </div>

          {entryKind === 'verse' && (
            <textarea
              rows={2}
              dir="rtl"
              value={arabicText}
              onChange={(e) => setArabicText(e.target.value)}
              placeholder="Arabic ayah (optional)"
              className="field resize-none text-right text-[18px]"
            />
          )}

          <textarea
            rows={3}
            required
            value={quoteText}
            onChange={(e) => setQuoteText(e.target.value)}
            placeholder={
              entryKind === 'verse'
                ? 'English meaning / translation of the verse…'
                : 'Write a reminder or quote you want to keep…'
            }
            className="field resize-none text-[14px]"
          />

          <div className="grid grid-cols-2 gap-2">
            <input
              value={quoteSource}
              onChange={(e) => setQuoteSource(e.target.value)}
              placeholder={entryKind === 'verse' ? 'Surah & Ayah (e.g. 94:5)' : 'Source (optional)'}
              className="field text-[13px]"
            />
            <input
              value={quoteTheme}
              onChange={(e) => setQuoteTheme(e.target.value)}
              placeholder="Theme (e.g. Patience)"
              className="field text-[13px]"
            />
          </div>

          <label className="flex cursor-pointer items-center justify-between text-[13px] text-[var(--text-muted)]">
            <span>Share &amp; notify the other person</span>
            <input
              type="checkbox"
              checked={shareWithOther}
              onChange={(e) => setShareWithOther(e.target.checked)}
              className="h-4 w-4 rounded accent-[var(--accent)]"
            />
          </label>
          <button type="submit" className="btn-primary w-full">
            {shareWithOther ? 'Share to Quotes' : 'Bookmark privately'}
          </button>
        </form>
      )}

      {/* Filter Pills */}
      <div className="grid grid-cols-3 gap-1.5">
        {(
          [
            { id: 'all', label: `Library (${combinedLibrary.length})` },
            { id: 'shared', label: `Shared (${sharedQuotes.length})` },
            { id: 'saved', label: `Bookmarks (${savedQuotes.length})` },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setFilter(t.id)}
            className="min-h-[38px] rounded-[12px] border text-[12px] font-semibold"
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

      {/* Search & Theme Tag Filters */}
      <div className="space-y-2">
        <div className="flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-2">
          <Search className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search ayahs, quotes, surahs, or themes…"
            className="min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-[var(--text-muted)]"
          />
          {searchQuery && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setSearchQuery('')}
              className="text-[var(--text-muted)] hover:text-[var(--text)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        {filter !== 'saved' && (
          <div className="flex gap-1.5 overflow-x-auto pb-0.5">
            {allThemes.map((th) => (
              <button
                key={th}
                type="button"
                onClick={() => setThemeFilter(th)}
                className="shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition"
                style={
                  themeFilter === th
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
                {th}
              </button>
            ))}
          </div>
        )}
      </div>

      {filter === 'all' && (
        <div className="space-y-2.5">
          {filteredLibrary.length === 0 ? (
            <div className="card p-6 text-center text-[13px] text-[var(--text-muted)]">
              No quotes or verses match your search.
            </div>
          ) : (
            filteredLibrary.map((item) => {
            const saved = savedKeys.has(item.key);
            return (
              <article key={item.key} className="card p-4">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[12px] font-semibold text-[var(--gold)]">
                    {item.kind === 'verse' ? `Quran · ${item.theme}` : item.theme}
                  </span>
                  <button
                    type="button"
                    aria-label={saved ? 'Remove bookmark' : 'Bookmark'}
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
          })
          )}
        </div>
      )}

      {filter === 'shared' && (
        <div className="space-y-2.5">
          {filteredShared.length === 0 ? (
            <div className="card p-6 text-center text-[13px] text-[var(--text-muted)]">
              {searchQuery.trim() || themeFilter !== 'All'
                ? 'No shared quotes match your filter.'
                : 'No shared verses or reminders yet. Tap + Add to share a favorite ayah!'}
            </div>
          ) : (
            filteredShared.map((sq) => (
              <article key={sq.id} className="card p-4">
                <div className="text-[12px] font-semibold text-[var(--gold)]">
                  {sq.kind === 'verse' ? 'Quran Verse' : 'Reminder'} · from {sq.author_name} ·{' '}
                  {sq.theme}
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
          {filteredSaved.length === 0 ? (
            <div className="card p-6 text-center text-[13px] text-[var(--text-muted)]">
              {searchQuery.trim()
                ? 'No bookmarks match your search.'
                : 'Tap the bookmark icon on any Quran verse or reminder to keep it here.'}
            </div>
          ) : (
            filteredSaved.map((s) => (
              <article key={s.id} className="card p-4">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[12px] font-semibold text-[var(--gold)]">
                    {s.kind === 'verse' ? 'Bookmarked Quran Verse' : 'Bookmarked Reminder'}
                  </span>
                  <button
                    type="button"
                    aria-label="Remove bookmark"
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

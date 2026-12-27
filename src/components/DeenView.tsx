import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  CheckCircle2,
  MessageCircle,
  Plus,
  RefreshCw,
  Send,
  Trash2,
} from 'lucide-react';
import type {
  DeenSubTab,
  Discussion,
  DiscussionCategory,
  DiscussionMessage,
  QuranLog,
  SavedQuote,
} from '../types';
import {
  BEST_QURAN_VERSES,
  CURATED_QUOTES,
  POPULAR_SURAHS,
  getQuoteOfTheDay,
  getVerseOfTheDay,
} from '../lib/deenContent';
import { formatDate } from '../lib/dates';

interface DeenViewProps {
  today: string;
  currentAuthorName: string;
  currentUserId?: string;
  quranLogs: QuranLog[];
  savedQuotes: SavedQuote[];
  discussions: Discussion[];
  messages: DiscussionMessage[];
  onRefresh: () => void;
  onAddQuranLog: (input: {
    day: string;
    surah: string;
    ayah_range?: string;
    pages?: number;
    minutes?: number;
    note?: string;
  }) => Promise<string | null>;
  onDeleteQuranLog: (id: string) => Promise<void>;
  onToggleSaveItem: (item: {
    ref_key?: string;
    kind: 'quote' | 'verse';
    arabic?: string;
    text: string;
    source: string;
  }) => Promise<string | null>;
  onDeleteSavedQuote: (id: string) => Promise<void>;
  onCreateDiscussion: (input: {
    title: string;
    body: string;
    category: DiscussionCategory;
  }) => Promise<string | null>;
  onAddMessage: (discussionId: string, body: string) => Promise<string | null>;
  onToggleResolved: (discussion: Discussion) => Promise<void>;
}

const SUB_TABS: Array<{ id: DeenSubTab; label: string }> = [
  { id: 'quran', label: 'Quran' },
  { id: 'quotes', label: 'Quotes' },
  { id: 'discuss', label: 'Discuss' },
];

const CATEGORY_LABELS: Record<DiscussionCategory, string> = {
  question: 'Question',
  discussion: 'Discussion',
  reminder: 'Reminder',
};

function formatTimeShort(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
    }) + ' · ' + d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export const DeenView: React.FC<DeenViewProps> = ({
  today,
  currentAuthorName,
  currentUserId,
  quranLogs,
  savedQuotes,
  discussions,
  messages,
  onRefresh,
  onAddQuranLog,
  onDeleteQuranLog,
  onToggleSaveItem,
  onDeleteSavedQuote,
  onCreateDiscussion,
  onAddMessage,
  onToggleResolved,
}) => {
  const [subTab, setSubTab] = useState<DeenSubTab>('quran');

  // Quran form
  const [surah, setSurah] = useState('');
  const [ayahRange, setAyahRange] = useState('');
  const [pages, setPages] = useState('');
  const [minutes, setMinutes] = useState('');
  const [qNote, setQNote] = useState('');
  const [qError, setQError] = useState<string | null>(null);
  const [qSaved, setQSaved] = useState(false);

  // Quotes state
  const [quotesFilter, setQuotesFilter] = useState<'all' | 'saved'>('all');
  const [showCustomQuote, setShowCustomQuote] = useState(false);
  const [customQuoteText, setCustomQuoteText] = useState('');
  const [customQuoteSource, setCustomQuoteSource] = useState('');

  // Discussions state
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [showNewTopic, setShowNewTopic] = useState(false);
  const [topicCategory, setTopicCategory] = useState<DiscussionCategory>('question');
  const [topicTitle, setTopicTitle] = useState('');
  const [topicBody, setTopicBody] = useState('');
  const [replyText, setReplyText] = useState('');
  const [dError, setDError] = useState<string | null>(null);

  const verseOfDay = useMemo(() => getVerseOfTheDay(today), [today]);
  const quoteOfDay = useMemo(() => getQuoteOfTheDay(today), [today]);

  const savedRefKeys = useMemo(
    () => new Set(savedQuotes.map((s) => s.ref_key).filter(Boolean) as string[]),
    [savedQuotes]
  );

  const totalPages = useMemo(
    () => quranLogs.reduce((sum, l) => sum + (l.pages ?? 0), 0),
    [quranLogs]
  );
  const totalMinutes = useMemo(
    () => quranLogs.reduce((sum, l) => sum + (l.minutes ?? 0), 0),
    [quranLogs]
  );

  const activeThread = useMemo(
    () => discussions.find((d) => d.id === activeThreadId) ?? null,
    [activeThreadId, discussions]
  );

  const threadMessages = useMemo(
    () => messages.filter((m) => m.discussion_id === activeThreadId),
    [activeThreadId, messages]
  );

  const handleQuranSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setQError(null);
    const err = await onAddQuranLog({
      day: today,
      surah,
      ayah_range: ayahRange,
      pages: pages ? Number(pages) : undefined,
      minutes: minutes ? Number(minutes) : undefined,
      note: qNote,
    });
    if (err) {
      setQError(err);
      return;
    }
    setSurah('');
    setAyahRange('');
    setPages('');
    setMinutes('');
    setQNote('');
    setQSaved(true);
    window.setTimeout(() => setQSaved(false), 2200);
  };

  const handleCustomQuoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customQuoteText.trim()) return;
    await onToggleSaveItem({
      kind: 'quote',
      text: customQuoteText,
      source: customQuoteSource.trim() || 'Personal note',
    });
    setCustomQuoteText('');
    setCustomQuoteSource('');
    setShowCustomQuote(false);
    setQuotesFilter('saved');
  };

  const handleCreateTopic = async (e: React.FormEvent) => {
    e.preventDefault();
    setDError(null);
    const err = await onCreateDiscussion({
      title: topicTitle,
      body: topicBody,
      category: topicCategory,
    });
    if (err) {
      setDError(err);
      return;
    }
    setTopicTitle('');
    setTopicBody('');
    setShowNewTopic(false);
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeThreadId || !replyText.trim()) return;
    const text = replyText;
    setReplyText('');
    await onAddMessage(activeThreadId, text);
  };

  return (
    <div className="flex flex-col gap-3 px-5 pt-2 pb-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="font-display text-[26px] leading-tight text-[var(--text)]">Deen</h1>
          <span className="text-[13px] text-[var(--text-muted)]">
            Quran, reminders &amp; discussions
          </span>
        </div>
        {subTab === 'discuss' && (
          <button
            type="button"
            onClick={onRefresh}
            aria-label="Refresh discussions"
            className="mt-1 flex h-9 w-9 items-center justify-center rounded-[12px] border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:border-[var(--accent)] hover:text-[var(--text)]"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Sub-tab pill bar */}
      <div className="grid grid-cols-3 gap-1.5 rounded-[16px] border border-[var(--border)] bg-[var(--surface)] p-1">
        {SUB_TABS.map(({ id, label }) => {
          const active = subTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                setSubTab(id);
                setActiveThreadId(null);
              }}
              className="min-h-[42px] rounded-[12px] text-[14px] font-semibold transition-colors"
              style={
                active
                  ? { backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }
                  : { backgroundColor: 'transparent', color: 'var(--text-muted)' }
              }
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* ==================== QURAN ==================== */}
      {subTab === 'quran' && (
        <>
          {/* Verse of the day in signature Night Card */}
          <section className="night-card p-5">
            <div className="flex items-center justify-between gap-2 mb-3">
              <span className="text-[12px] font-semibold uppercase tracking-wider" style={{ color: 'var(--night-muted)' }}>
                Verse of the day · {verseOfDay.theme}
              </span>
              <button
                type="button"
                aria-label="Save verse"
                onClick={() =>
                  void onToggleSaveItem({
                    ref_key: verseOfDay.key,
                    kind: 'verse',
                    arabic: verseOfDay.arabic,
                    text: verseOfDay.translation,
                    source: verseOfDay.reference,
                  })
                }
                className="flex h-8 w-8 items-center justify-center rounded-lg border"
                style={{
                  borderColor: 'var(--night-border)',
                  color: savedRefKeys.has(verseOfDay.key) ? 'var(--gold)' : 'var(--night-text)',
                }}
              >
                <Bookmark
                  className="h-4 w-4"
                  fill={savedRefKeys.has(verseOfDay.key) ? 'currentColor' : 'none'}
                />
              </button>
            </div>
            <p
              dir="rtl"
              className="text-right text-[21px] leading-loose mb-3"
              style={{ color: 'var(--night-text)' }}
            >
              {verseOfDay.arabic}
            </p>
            <p className="text-[15px] leading-relaxed" style={{ color: 'var(--night-text)' }}>
              “{verseOfDay.translation}”
            </p>
            <p className="mt-2 text-[13px]" style={{ color: 'var(--night-muted)' }}>
              {verseOfDay.reference}
            </p>
          </section>

          {/* Reading stats */}
          <section className="grid grid-cols-2 gap-3">
            <div className="card p-4">
              <div className="font-display tabular-nums text-[28px] leading-none text-[var(--text)]">
                {totalPages}
              </div>
              <div className="mt-1.5 text-[13px] text-[var(--text-muted)]">Pages logged</div>
            </div>
            <div className="card p-4">
              <div className="font-display tabular-nums text-[28px] leading-none text-[var(--text)]">
                {totalMinutes}
              </div>
              <div className="mt-1.5 text-[13px] text-[var(--text-muted)]">Minutes read</div>
            </div>
          </section>

          {/* Log today's Quran reading */}
          <section className="card p-4">
            <h2 className="font-display text-[20px] text-[var(--text)] mb-3">
              What did you read today?
            </h2>
            <form onSubmit={handleQuranSubmit} className="space-y-2.5">
              <div>
                <input
                  list="popular-surahs"
                  value={surah}
                  onChange={(e) => setSurah(e.target.value)}
                  placeholder="Surah name (e.g., Al-Mulk, Ya-Sin…)"
                  required
                  className="field text-[15px]"
                />
                <datalist id="popular-surahs">
                  {POPULAR_SURAHS.map((s) => (
                    <option key={s} value={s} />
                  ))}
                </datalist>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <input
                  value={ayahRange}
                  onChange={(e) => setAyahRange(e.target.value)}
                  placeholder="Ayahs (1–15)"
                  className="field text-[13px]"
                />
                <input
                  type="number"
                  min={0}
                  value={pages}
                  onChange={(e) => setPages(e.target.value)}
                  placeholder="Pages"
                  className="field text-[13px] tabular-nums"
                />
                <input
                  type="number"
                  min={0}
                  value={minutes}
                  onChange={(e) => setMinutes(e.target.value)}
                  placeholder="Mins"
                  className="field text-[13px] tabular-nums"
                />
              </div>
              <textarea
                rows={2}
                value={qNote}
                onChange={(e) => setQNote(e.target.value)}
                placeholder="One takeaway or favorite ayah from today…"
                className="field resize-none text-[14px]"
              />
              {qError && (
                <p className="text-[13px]" style={{ color: 'var(--danger)' }}>
                  {qError}
                </p>
              )}
              {qSaved && (
                <p className="text-[13px] font-semibold text-[var(--accent)]">
                  Saved to your Quran log. MashaAllah.
                </p>
              )}
              <button type="submit" className="btn-primary w-full">
                Save reading
              </button>
            </form>
          </section>

          {/* Recent Quran Logs */}
          {quranLogs.length > 0 && (
            <section className="card p-4">
              <h2 className="font-display text-[20px] text-[var(--text)] mb-2">Reading log</h2>
              <ul className="divide-y divide-[var(--border)]">
                {quranLogs.slice(0, 10).map((log) => (
                  <li key={log.id} className="flex items-start justify-between gap-2 py-3">
                    <div className="min-w-0">
                      <div className="font-semibold text-[15px] text-[var(--text)]">
                        {log.surah}
                        {log.ayah_range ? ` · Ayah ${log.ayah_range}` : ''}
                      </div>
                      <div className="text-[12px] text-[var(--text-muted)]">
                        {formatDate(log.day, { day: 'numeric', month: 'short' })}
                        {log.pages ? ` · ${log.pages} pg` : ''}
                        {log.minutes ? ` · ${log.minutes} min` : ''}
                      </div>
                      {log.note && (
                        <p className="mt-1 text-[13px] text-[var(--text-muted)]">{log.note}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      aria-label="Delete log"
                      onClick={() => void onDeleteQuranLog(log.id)}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Best Verses Collection */}
          <section className="space-y-2.5">
            <h2 className="font-display text-[20px] text-[var(--text)] px-1">
              Best verses to reflect on
            </h2>
            {BEST_QURAN_VERSES.map((verse) => {
              const saved = savedRefKeys.has(verse.key);
              return (
                <article key={verse.key} className="card p-4">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[12px] font-semibold text-[var(--gold)]">
                      {verse.theme}
                    </span>
                    <button
                      type="button"
                      aria-label={saved ? 'Unsave verse' : 'Save verse'}
                      onClick={() =>
                        void onToggleSaveItem({
                          ref_key: verse.key,
                          kind: 'verse',
                          arabic: verse.arabic,
                          text: verse.translation,
                          source: verse.reference,
                        })
                      }
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--text-muted)] hover:border-[var(--accent)]"
                      style={saved ? { color: 'var(--gold)', borderColor: 'var(--gold)' } : undefined}
                    >
                      <Bookmark className="h-4 w-4" fill={saved ? 'currentColor' : 'none'} />
                    </button>
                  </div>
                  <p dir="rtl" className="mt-2 text-right text-[19px] leading-loose text-[var(--text)]">
                    {verse.arabic}
                  </p>
                  <p className="mt-2 text-[14px] leading-relaxed text-[var(--text)]">
                    “{verse.translation}”
                  </p>
                  <p className="mt-1.5 text-[12px] text-[var(--text-muted)]">{verse.reference}</p>
                </article>
              );
            })}
          </section>
        </>
      )}

      {/* ==================== QUOTES ==================== */}
      {subTab === 'quotes' && (
        <>
          {/* Quote of the Day */}
          <section className="night-card p-5">
            <div className="flex items-center justify-between gap-2 mb-3">
              <span className="text-[12px] font-semibold uppercase tracking-wider" style={{ color: 'var(--night-muted)' }}>
                Quote of the day · {quoteOfDay.theme}
              </span>
              <button
                type="button"
                aria-label="Save quote of the day"
                onClick={() =>
                  void onToggleSaveItem({
                    ref_key: quoteOfDay.key,
                    kind: 'quote',
                    text: quoteOfDay.text,
                    source: quoteOfDay.source,
                  })
                }
                className="flex h-8 w-8 items-center justify-center rounded-lg border"
                style={{
                  borderColor: 'var(--night-border)',
                  color: savedRefKeys.has(quoteOfDay.key) ? 'var(--gold)' : 'var(--night-text)',
                }}
              >
                <Bookmark
                  className="h-4 w-4"
                  fill={savedRefKeys.has(quoteOfDay.key) ? 'currentColor' : 'none'}
                />
              </button>
            </div>
            <p className="font-display text-[20px] leading-snug" style={{ color: 'var(--night-text)' }}>
              “{quoteOfDay.text}”
            </p>
            <p className="mt-2.5 text-[13px]" style={{ color: 'var(--night-muted)' }}>
              {quoteOfDay.source}
            </p>
          </section>

          {/* Filter + Add custom quote */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setQuotesFilter('all')}
                className="min-h-[38px] rounded-[12px] border px-3.5 text-[13px] font-semibold"
                style={
                  quotesFilter === 'all'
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
                All quotes
              </button>
              <button
                type="button"
                onClick={() => setQuotesFilter('saved')}
                className="min-h-[38px] rounded-[12px] border px-3.5 text-[13px] font-semibold"
                style={
                  quotesFilter === 'saved'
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
                Saved ({savedQuotes.length})
              </button>
            </div>
            <button
              type="button"
              onClick={() => setShowCustomQuote((v) => !v)}
              className="flex min-h-[38px] items-center gap-1 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] px-3 text-[13px] font-semibold text-[var(--accent)]"
            >
              <Plus className="h-4 w-4" />
              Add
            </button>
          </div>

          {showCustomQuote && (
            <form onSubmit={handleCustomQuoteSubmit} className="card p-4 space-y-2.5">
              <h2 className="font-display text-[20px] text-[var(--text)]">Save your own quote</h2>
              <textarea
                rows={3}
                required
                value={customQuoteText}
                onChange={(e) => setCustomQuoteText(e.target.value)}
                placeholder="Write a quote, reminder, or ayah you want to keep…"
                className="field resize-none text-[14px]"
              />
              <input
                value={customQuoteSource}
                onChange={(e) => setCustomQuoteSource(e.target.value)}
                placeholder="Source (optional)"
                className="field text-[14px]"
              />
              <button type="submit" className="btn-primary w-full">
                Save quote
              </button>
            </form>
          )}

          {quotesFilter === 'all' ? (
            <div className="space-y-2.5">
              {CURATED_QUOTES.map((q) => {
                const saved = savedRefKeys.has(q.key);
                return (
                  <article key={q.key} className="card p-4">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-[12px] font-semibold text-[var(--gold)]">{q.theme}</span>
                      <button
                        type="button"
                        aria-label={saved ? 'Remove saved quote' : 'Save quote'}
                        onClick={() =>
                          void onToggleSaveItem({
                            ref_key: q.key,
                            kind: 'quote',
                            text: q.text,
                            source: q.source,
                          })
                        }
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--text-muted)] hover:border-[var(--accent)]"
                        style={
                          saved ? { color: 'var(--gold)', borderColor: 'var(--gold)' } : undefined
                        }
                      >
                        <Bookmark className="h-4 w-4" fill={saved ? 'currentColor' : 'none'} />
                      </button>
                    </div>
                    <p className="mt-2 text-[15px] leading-relaxed text-[var(--text)]">“{q.text}”</p>
                    <p className="mt-1.5 text-[12px] text-[var(--text-muted)]">{q.source}</p>
                  </article>
                );
              })}
            </div>
          ) : savedQuotes.length === 0 ? (
            <div className="card p-6 text-center text-[14px] text-[var(--text-muted)]">
              No saved quotes or verses yet. Tap the bookmark icon on any quote or verse to save it
              here.
            </div>
          ) : (
            <div className="space-y-2.5">
              {savedQuotes.map((s) => (
                <article key={s.id} className="card p-4">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[12px] font-semibold uppercase tracking-wide text-[var(--gold)]">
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
                  <p className="mt-2 text-[15px] leading-relaxed text-[var(--text)]">“{s.text}”</p>
                  <p className="mt-1.5 text-[12px] text-[var(--text-muted)]">{s.source}</p>
                </article>
              ))}
            </div>
          )}
        </>
      )}

      {/* ==================== DISCUSS / Q&A CHAT ==================== */}
      {subTab === 'discuss' && (
        <>
          {activeThread ? (
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setActiveThreadId(null)}
                  className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[var(--text-muted)] hover:text-[var(--text)]"
                >
                  <ArrowLeft className="h-4 w-4" />
                  All discussions
                </button>
                {activeThread.category === 'question' &&
                  (!activeThread.author_id || activeThread.author_id === currentUserId) && (
                    <button
                      type="button"
                      onClick={() => void onToggleResolved(activeThread)}
                      className="inline-flex items-center gap-1 rounded-[10px] border border-[var(--accent)] px-2.5 py-1 text-[12px] font-semibold text-[var(--accent)]"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {activeThread.is_resolved ? 'Answered' : 'Mark answered'}
                    </button>
                  )}
              </div>

              <section className="card p-4">
                <div className="flex items-center gap-2 text-[12px] text-[var(--text-muted)]">
                  <span className="font-semibold text-[var(--gold)]">
                    {CATEGORY_LABELS[activeThread.category]}
                  </span>
                  <span>·</span>
                  <span>{activeThread.author_name}</span>
                  <span>·</span>
                  <span>{formatTimeShort(activeThread.created_at)}</span>
                </div>
                <h2 className="mt-1.5 font-display text-[22px] leading-snug text-[var(--text)]">
                  {activeThread.title}
                </h2>
                {activeThread.body && (
                  <p className="mt-2 text-[14px] leading-relaxed text-[var(--text-muted)]">
                    {activeThread.body}
                  </p>
                )}
              </section>

              {/* Replies / Chat Bubbles */}
              <div className="space-y-2.5">
                {threadMessages.length === 0 ? (
                  <p className="py-4 text-center text-[13px] text-[var(--text-muted)]">
                    No replies yet — share your thoughts or answer whenever you’re free.
                  </p>
                ) : (
                  threadMessages.map((msg) => {
                    const isMine =
                      (currentUserId && msg.author_id === currentUserId) ||
                      (!msg.author_id && msg.author_name === currentAuthorName);
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                      >
                        <div
                          className="max-w-[85%] rounded-[18px] px-4 py-3 text-[14px] leading-relaxed"
                          style={
                            isMine
                              ? {
                                  backgroundColor: 'var(--accent)',
                                  color: 'var(--accent-contrast)',
                                }
                              : {
                                  backgroundColor: 'var(--surface)',
                                  border: '1px solid var(--border)',
                                  color: 'var(--text)',
                                }
                          }
                        >
                          <div className="mb-0.5 text-[11px] font-semibold opacity-80">
                            {msg.author_name}
                          </div>
                          <div>{msg.body}</div>
                        </div>
                        <span className="mt-1 px-1 text-[11px] text-[var(--text-muted)]">
                          {formatTimeShort(msg.created_at)}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Reply Input */}
              <form onSubmit={handleSendReply} className="flex gap-2 pt-1">
                <input
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Write a reply…"
                  className="field flex-1 text-[14px]"
                />
                <button
                  type="submit"
                  aria-label="Send reply"
                  disabled={!replyText.trim()}
                  className="btn-primary flex w-12 shrink-0 items-center justify-center"
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </div>
          ) : (
            <>
              <div className="card p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-display text-[20px] text-[var(--text)]">
                      Deen Q&amp;A &amp; chat
                    </h2>
                    <p className="mt-0.5 text-[13px] text-[var(--text-muted)]">
                      Ask questions about Islam, reply to each other, or share reminders.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowNewTopic((v) => !v)}
                    className="btn-primary shrink-0 px-3.5 text-[13px] min-h-[40px]"
                  >
                    {showNewTopic ? 'Close' : '+ New'}
                  </button>
                </div>

                {showNewTopic && (
                  <form
                    onSubmit={handleCreateTopic}
                    className="mt-3.5 space-y-2.5 border-t border-[var(--border)] pt-3.5"
                  >
                    <div className="grid grid-cols-3 gap-1.5">
                      {(['question', 'discussion', 'reminder'] as DiscussionCategory[]).map(
                        (cat) => (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => setTopicCategory(cat)}
                            className="min-h-[38px] rounded-[12px] border text-[12.5px] font-semibold"
                            style={
                              topicCategory === cat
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
                            {CATEGORY_LABELS[cat]}
                          </button>
                        )
                      )}
                    </div>
                    <input
                      value={topicTitle}
                      onChange={(e) => setTopicTitle(e.target.value)}
                      required
                      placeholder="Question or topic title…"
                      className="field text-[14px]"
                    />
                    <textarea
                      rows={3}
                      value={topicBody}
                      onChange={(e) => setTopicBody(e.target.value)}
                      placeholder="Add details or context (optional)…"
                      className="field resize-none text-[14px]"
                    />
                    {dError && (
                      <p className="text-[13px]" style={{ color: 'var(--danger)' }}>
                        {dError}
                      </p>
                    )}
                    <button type="submit" className="btn-primary w-full">
                      Post to channel
                    </button>
                  </form>
                )}
              </div>

              {discussions.length === 0 ? (
                <div className="card p-6 text-center text-[14px] text-[var(--text-muted)]">
                  No discussions yet. Tap <strong>+ New</strong> to ask a question or start a
                  conversation.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {discussions.map((d) => {
                    const replyCount = messages.filter((m) => m.discussion_id === d.id).length;
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => setActiveThreadId(d.id)}
                        className="card block w-full p-4 text-left transition hover:border-[var(--accent)]"
                      >
                        <div className="flex items-center justify-between gap-2 text-[12px]">
                          <div className="flex items-center gap-2 text-[var(--text-muted)]">
                            <span className="font-semibold text-[var(--gold)]">
                              {CATEGORY_LABELS[d.category]}
                            </span>
                            <span>·</span>
                            <span>{d.author_name}</span>
                          </div>
                          {d.is_resolved && (
                            <span className="inline-flex items-center gap-1 font-semibold text-[var(--accent)]">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Answered
                            </span>
                          )}
                        </div>
                        <div className="mt-1.5 font-display text-[19px] leading-snug text-[var(--text)]">
                          {d.title}
                        </div>
                        {d.body && (
                          <p className="mt-1 line-clamp-2 text-[13px] text-[var(--text-muted)]">
                            {d.body}
                          </p>
                        )}
                        <div className="mt-2.5 flex items-center justify-between text-[12px] text-[var(--text-muted)]">
                          <span className="inline-flex items-center gap-1">
                            <MessageCircle className="h-3.5 w-3.5" />
                            {replyCount} {replyCount === 1 ? 'reply' : 'replies'}
                          </span>
                          <span>{formatTimeShort(d.created_at)}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
};

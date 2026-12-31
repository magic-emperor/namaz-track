import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Copy,
  Check,
  Download,
  Film,
  Image as ImageIcon,
  Loader2,
  Maximize2,
  Pin,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Type,
  X,
} from 'lucide-react';
import type { DuaItem, DuaKind } from '../types';
import { ConfirmModal } from './ConfirmModal';

interface DuasViewProps {
  currentUserId?: string;
  currentSenderName: string;
  duas: DuaItem[];
  mediaUrls: Record<string, string>;
  uploading: boolean;
  onBack: () => void;
  onAddTextDua: (input: {
    title?: string;
    arabic?: string;
    body: string;
    category: string;
  }) => Promise<string | null>;
  onAddMediaDuas: (
    files: File[],
    kind: 'photo' | 'video',
    meta: { title?: string; body?: string; category: string }
  ) => Promise<string | null>;
  onTogglePin: (item: DuaItem) => Promise<void>;
  onSayAmeen: (item: DuaItem) => Promise<void>;
  onDeleteDua: (item: DuaItem) => Promise<void>;
}

const CATEGORIES = [
  'General',
  'For Ease',
  'Healing',
  'Family',
  'Guidance',
  'Morning/Evening',
  'Gratitude',
] as const;

const SUNNAH_DUAS: Array<{ title: string; arabic: string; body: string; category: string }> = [
  {
    title: 'For Ease in Difficulty',
    arabic: 'اللَّهُمَّ لَا سَهْلَ إِلَّا مَا جَعَلْتَهُ سَهْلًا وَأَنْتَ تَجْعَلُ الْحَزْنَ إِذَا شِئْتَ سَهْلًا',
    body: 'O Allah, there is no ease except in what You make easy, and You make the difficulty easy whenever You will.',
    category: 'For Ease',
  },
  {
    title: 'Expand My Chest',
    arabic: 'رَبِّ اشْرَحْ لِي صَدْرِي وَيَسِّرْ لِي أَمْرِي',
    body: 'My Lord, expand for me my chest and ease for me my task.',
    category: 'For Ease',
  },
  {
    title: 'Relief from Anxiety & Grief',
    arabic: 'لَّا إِلَٰهَ إِلَّا أَنتَ سُبْحَانَكَ إِنِّي كُنتُ مِنَ الظَّالِمِينَ',
    body: 'There is no deity except You; exalted are You. Indeed, I have been of the wrongdoers.',
    category: 'Guidance',
  },
  {
    title: 'Good in Both Worlds',
    arabic: 'رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ',
    body: 'Our Lord, grant us good in this world and good in the Hereafter, and protect us from the punishment of the Fire.',
    category: 'General',
  },
  {
    title: 'Healing & Well-being',
    arabic: 'اللَّهُمَّ رَبَّ النَّاسِ أَذْهِبِ الْبَاسَ، اشْفِهِ وَأَنْتَ الشَّافِي، لَا شِفَاءَ إِلَّا شِفَاؤُكَ',
    body: 'O Allah, Lord of mankind, remove the harm and heal; You are the Healer, there is no healing except Your healing.',
    category: 'Healing',
  },
  {
    title: 'Steadfast Heart',
    arabic: 'يَا مُقَلِّبَ الْقُلُوبِ ثَبِّتْ قَلْبِي عَلَى دِينِكَ',
    body: 'O Turner of hearts, keep my heart firm upon Your religion.',
    category: 'Guidance',
  },
];

export const DuasView: React.FC<DuasViewProps> = ({
  currentUserId,
  currentSenderName,
  duas,
  mediaUrls,
  uploading,
  onBack,
  onAddTextDua,
  onAddMediaDuas,
  onTogglePin,
  onSayAmeen,
  onDeleteDua,
}) => {
  const [filter, setFilter] = useState<'all' | DuaKind>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [tagFilter, setTagFilter] = useState<string>('All');
  const [showComposer, setShowComposer] = useState(false);
  const [composeKind, setComposeKind] = useState<DuaKind>('text');
  const [showSunnahPicker, setShowSunnahPicker] = useState(false);

  const [title, setTitle] = useState('');
  const [arabic, setArabic] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState<string>('General');
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DuaItem | null>(null);

  // Fullscreen image carousel / lightbox
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const swipeStartXRef = useRef<number | null>(null);

  const photoItems = useMemo(
    () => duas.filter((d) => d.kind === 'photo' && d.media_path && mediaUrls[d.media_path]),
    [duas, mediaUrls]
  );

  const counts = useMemo(
    () => ({
      all: duas.length,
      text: duas.filter((d) => d.kind === 'text').length,
      photo: duas.filter((d) => d.kind === 'photo').length,
      video: duas.filter((d) => d.kind === 'video').length,
    }),
    [duas]
  );

  const visibleDuas = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return duas.filter((d) => {
      if (filter !== 'all' && d.kind !== filter) return false;
      if (tagFilter !== 'All' && d.category !== tagFilter) return false;
      if (!q) return true;
      return (
        (d.title ?? '').toLowerCase().includes(q) ||
        (d.body ?? '').toLowerCase().includes(q) ||
        (d.arabic ?? '').includes(q) ||
        (d.category ?? '').toLowerCase().includes(q) ||
        (d.author_name ?? '').toLowerCase().includes(q)
      );
    });
  }, [duas, filter, searchQuery, tagFilter]);

  const openPhotoLightbox = (itemId: string) => {
    const idx = photoItems.findIndex((p) => p.id === itemId);
    if (idx >= 0) setLightboxIdx(idx);
  };

  const stepLightbox = (delta: number) => {
    if (photoItems.length === 0 || lightboxIdx === null) return;
    setLightboxIdx((lightboxIdx + delta + photoItems.length) % photoItems.length);
  };

  const resetComposer = () => {
    setTitle('');
    setArabic('');
    setBody('');
    setCategory('General');
    setSelectedFiles([]);
    setFormError(null);
    setShowSunnahPicker(false);
    setShowComposer(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      let err: string | null = null;
      if (composeKind === 'text') {
        err = await onAddTextDua({ title, arabic, body, category });
      } else {
        err = await onAddMediaDuas(selectedFiles, composeKind, { title, body, category });
      }
      if (err) {
        setFormError(err);
        return;
      }
      resetComposer();
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopy = async (item: DuaItem) => {
    const content = [item.title, item.arabic, item.body].filter(Boolean).join('\n\n');
    try {
      await navigator.clipboard.writeText(content);
      setCopiedId(item.id);
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Ignore
    }
  };

  const activePhoto = lightboxIdx !== null ? photoItems[lightboxIdx] : null;
  const activePhotoUrl =
    activePhoto?.media_path ? mediaUrls[activePhoto.media_path] : undefined;

  return (
    <div className="flex flex-col gap-3 px-5 pt-2 pb-6">
      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete this Dua?"
        description={
          deleteTarget?.media_path
            ? 'This Dua and its photo/video will be removed for both of you.'
            : 'This will remove the Dua for both of you.'
        }
        confirmLabel="Delete"
        danger
        onConfirm={() => {
          const target = deleteTarget;
          setDeleteTarget(null);
          if (target) void onDeleteDua(target);
        }}
        onCancel={() => setDeleteTarget(null)}
      />

      {/* Fullscreen Swipeable Image Lightbox */}
      {activePhoto && activePhotoUrl && lightboxIdx !== null && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex flex-col justify-between bg-black/95 p-4 text-white"
          onTouchStart={(e) => {
            swipeStartXRef.current = e.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            if (swipeStartXRef.current === null) return;
            const endX = e.changedTouches[0]?.clientX ?? swipeStartXRef.current;
            const dx = endX - swipeStartXRef.current;
            swipeStartXRef.current = null;
            if (Math.abs(dx) > 45) {
              stepLightbox(dx < 0 ? 1 : -1);
            }
          }}
        >
          {/* Top Bar */}
          <div className="mx-auto flex w-full max-w-[430px] items-center justify-between gap-2">
            <span className="rounded-full bg-white/15 px-3 py-1 text-[12px] font-semibold tabular-nums">
              {lightboxIdx + 1} / {photoItems.length}
            </span>
            <div className="flex items-center gap-2">
              <a
                href={activePhotoUrl}
                download={activePhoto.title || 'dua-photo'}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-[12.5px] font-semibold hover:bg-white/25"
              >
                <Download className="h-3.5 w-3.5" />
                Save
              </a>
              <button
                type="button"
                aria-label="Close fullscreen image"
                onClick={() => setLightboxIdx(null)}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 hover:bg-white/25"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Image + Prev/Next arrows */}
          <div className="relative flex flex-1 items-center justify-center py-4">
            {photoItems.length > 1 && (
              <button
                type="button"
                aria-label="Previous image"
                onClick={() => stepLightbox(-1)}
                className="absolute left-0 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-black/55 text-white hover:bg-black/80"
              >
                <ChevronLeft className="h-6 w-6" />
              </button>
            )}
            <img
              src={activePhotoUrl}
              alt={activePhoto.title || activePhoto.body || 'Shared Dua photo'}
              className="max-h-[68dvh] max-w-full rounded-[14px] object-contain"
            />
            {photoItems.length > 1 && (
              <button
                type="button"
                aria-label="Next image"
                onClick={() => stepLightbox(1)}
                className="absolute right-0 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-black/55 text-white hover:bg-black/80"
              >
                <ChevronRight className="h-6 w-6" />
              </button>
            )}
          </div>

          {/* Caption + Ameen */}
          <div className="mx-auto flex w-full max-w-[430px] items-end justify-between gap-3 rounded-[16px] bg-white/10 p-3 backdrop-blur-sm">
            <div className="min-w-0">
              {activePhoto.title && (
                <div className="truncate font-display text-[17px] text-[#f4e6be]">
                  {activePhoto.title}
                </div>
              )}
              {activePhoto.body && (
                <p className="mt-0.5 line-clamp-2 text-[12.5px] text-white/85">{activePhoto.body}</p>
              )}
              <div className="mt-1 text-[11px] text-white/65">
                {activePhoto.author_name} · {activePhoto.category}
              </div>
            </div>
            <button
              type="button"
              onClick={() => void onSayAmeen(activePhoto)}
              className="shrink-0 rounded-full bg-[#D9B45F] px-3.5 py-2 text-[12.5px] font-bold text-[#0F1612]"
            >
              Ameen · {activePhoto.ameen_count}
            </button>
          </div>
        </div>
      )}

      {/* Back */}
      <button
        type="button"
        onClick={onBack}
        className="inline-flex w-fit items-center gap-1.5 text-[13px] font-semibold text-[var(--text-muted)] hover:text-[var(--text)]"
      >
        <ArrowLeft className="h-4 w-4" />
        More
      </button>

      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <h1 className="font-display text-[26px] leading-tight text-[var(--text)]">Dua&apos;s</h1>
          <span className="text-[13px] text-[var(--text-muted)]">
            Shared text, photos &amp; videos · tap any photo for fullscreen swipe
          </span>
        </div>
        <button
          type="button"
          onClick={() => setShowComposer((v) => !v)}
          className="btn-primary inline-flex min-h-[38px] shrink-0 items-center gap-1.5 px-3.5 text-[13px]"
        >
          {showComposer ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          {showComposer ? 'Close' : 'Add Dua'}
        </button>
      </div>

      {/* Add Dua Composer */}
      {showComposer && (
        <form onSubmit={handleSubmit} className="card space-y-3 p-4">
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                { id: 'text', label: 'Text', icon: Type },
                { id: 'photo', label: 'Images', icon: ImageIcon },
                { id: 'video', label: 'Video', icon: Film },
              ] as const
            ).map(({ id, label, icon: Icon }) => {
              const active = composeKind === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setComposeKind(id);
                    setSelectedFiles([]);
                    setFormError(null);
                  }}
                  className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-[12px] border text-[13px] font-semibold"
                  style={
                    active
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
                  <Icon className="h-4 w-4" />
                  {label}
                </button>
              );
            })}
          </div>

          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title (optional, e.g., For ease & peace)"
            className="field text-[14px]"
          />

          {/* Category pills */}
          <div className="flex flex-wrap gap-1.5">
            {CATEGORIES.map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className="rounded-full border px-2.5 py-1 text-[11.5px] font-semibold"
                  style={
                    active
                      ? {
                          borderColor: 'var(--gold)',
                          backgroundColor: 'var(--gold-soft)',
                          color: 'var(--gold)',
                        }
                      : {
                          borderColor: 'var(--border)',
                          backgroundColor: 'var(--bg)',
                          color: 'var(--text-muted)',
                        }
                  }
                >
                  {cat}
                </button>
              );
            })}
          </div>

          {composeKind === 'text' ? (
            <>
              <button
                type="button"
                onClick={() => setShowSunnahPicker((v) => !v)}
                className="inline-flex w-fit items-center gap-1.5 text-[12px] font-semibold text-[var(--gold)]"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {showSunnahPicker ? 'Hide Sunnah Duas' : 'Pick from beloved Sunnah Duas'}
              </button>

              {showSunnahPicker && (
                <div className="max-h-[190px] space-y-1.5 overflow-y-auto rounded-[12px] border border-[var(--border)] bg-[var(--bg)] p-2">
                  {SUNNAH_DUAS.map((s) => (
                    <button
                      key={s.title}
                      type="button"
                      onClick={() => {
                        setTitle(s.title);
                        setArabic(s.arabic);
                        setBody(s.body);
                        setCategory(s.category);
                        setShowSunnahPicker(false);
                      }}
                      className="w-full rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-left hover:border-[var(--accent)]"
                    >
                      <div className="text-[12.5px] font-semibold text-[var(--text)]">{s.title}</div>
                      <div className="line-clamp-1 text-[11.5px] text-[var(--text-muted)]">
                        {s.body}
                      </div>
                    </button>
                  ))}
                </div>
              )}

              <textarea
                rows={2}
                dir="rtl"
                value={arabic}
                onChange={(e) => setArabic(e.target.value)}
                placeholder="Arabic text (optional)"
                className="field text-[17px]"
                style={{ fontFamily: 'Amiri, Georgia, serif' }}
              />
              <textarea
                rows={3}
                required
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Write the Dua or its translation here…"
                className="field text-[14px]"
              />
            </>
          ) : (
            <>
              <label className="flex cursor-pointer flex-col items-center justify-center rounded-[14px] border border-dashed border-[var(--accent)] bg-[var(--bg)] px-4 py-5 text-center transition hover:bg-[var(--accent-soft)]/50">
                {composeKind === 'photo' ? (
                  <ImageIcon className="mb-1.5 h-6 w-6 text-[var(--accent)]" />
                ) : (
                  <Film className="mb-1.5 h-6 w-6 text-[var(--accent)]" />
                )}
                <span className="text-[13px] font-semibold text-[var(--text)]">
                  {selectedFiles.length > 0
                    ? `${selectedFiles.length} ${selectedFiles.length === 1 ? 'file' : 'files'} selected`
                    : composeKind === 'photo'
                    ? 'Tap to pick photo(s) (max 5 MB each)'
                    : 'Tap to pick a video (max 50 MB)'}
                </span>
                <span className="mt-0.5 text-[11.5px] text-[var(--text-muted)]">
                  {composeKind === 'photo'
                    ? 'Select multiple images to slide through them fullscreen'
                    : 'Plays inline with fullscreen & Save button'}
                </span>
                <input
                  type="file"
                  accept={composeKind === 'photo' ? 'image/*' : 'video/*'}
                  multiple={composeKind === 'photo'}
                  onChange={(e) => {
                    const list = Array.from(e.target.files ?? []);
                    setSelectedFiles(list);
                  }}
                  className="hidden"
                />
              </label>

              <textarea
                rows={2}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Caption or note (optional)"
                className="field text-[14px]"
              />
            </>
          )}

          {formError && (
            <p
              className="rounded-[12px] px-3 py-2 text-[12.5px]"
              style={{ backgroundColor: 'var(--danger-soft)', color: 'var(--danger)' }}
            >
              {formError}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting || uploading}
            className="btn-primary flex w-full items-center justify-center gap-2"
          >
            {submitting || uploading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Posting…
              </>
            ) : (
              'Share Dua'
            )}
          </button>
        </form>
      )}

      {/* Filter Tabs: All · Text · Images · Videos */}
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            { id: 'all', label: `All (${counts.all})` },
            { id: 'text', label: `Text (${counts.text})` },
            { id: 'photo', label: `Images (${counts.photo})` },
            { id: 'video', label: `Videos (${counts.video})` },
          ] as const
        ).map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className="min-h-[36px] rounded-[12px] border px-3 text-[12.5px] font-semibold tabular-nums"
              style={
                active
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
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Search & Tag Filters */}
      <div className="space-y-2">
        <div className="flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-2">
          <Search className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search Duas by keyword, Arabic, or person…"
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
        <div className="flex gap-1.5 overflow-x-auto pb-0.5">
          {(['All', ...CATEGORIES] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setTagFilter(cat)}
              className="shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition"
              style={
                tagFilter === cat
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
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Dua Feed */}
      {visibleDuas.length === 0 ? (
        <div className="card p-6 text-center text-[13.5px] text-[var(--text-muted)]">
          {searchQuery.trim() || tagFilter !== 'All'
            ? 'No Duas match your search/tag filter.'
            : `No ${filter === 'all' ? 'Duas' : filter === 'photo' ? 'Dua images' : filter === 'video' ? 'Dua videos' : 'text Duas'} yet. Tap + Add Dua above to share one!`}
        </div>
      ) : filter === 'photo' ? (
        <div className="grid grid-cols-2 gap-2.5">
          {visibleDuas.map((item) => {
            const url = item.media_path ? mediaUrls[item.media_path] : undefined;
            const isMine =
              (currentUserId && item.author_id === currentUserId) ||
              (!item.author_id && item.author_name === currentSenderName);
            return (
              <div key={item.id} className="card overflow-hidden">
                <button
                  type="button"
                  onClick={() => openPhotoLightbox(item.id)}
                  className="relative block aspect-square w-full bg-[var(--bg)]"
                >
                  {url ? (
                    <img
                      src={url}
                      alt={item.title || 'Dua image'}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-[var(--text-muted)]">
                      <Loader2 className="h-5 w-5 animate-spin" />
                    </div>
                  )}
                  <span className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/50 text-white">
                    <Maximize2 className="h-3.5 w-3.5" />
                  </span>
                </button>
                <div className="p-2.5">
                  <div className="truncate text-[12.5px] font-semibold text-[var(--text)]">
                    {item.title || item.body || 'Dua photo'}
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-1 text-[11px] text-[var(--text-muted)]">
                    <span>{item.author_name}</span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => void onSayAmeen(item)}
                        className="rounded-full bg-[var(--gold-soft)] px-2 py-0.5 font-semibold text-[var(--gold)]"
                      >
                        🤲 {item.ameen_count}
                      </button>
                      {isMine && (
                        <button
                          type="button"
                          aria-label="Delete Dua"
                          onClick={() => setDeleteTarget(item)}
                          className="p-1 text-[var(--text-muted)] hover:text-[var(--danger)]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="space-y-3">
          {visibleDuas.map((item) => {
            const url = item.media_path ? mediaUrls[item.media_path] : undefined;
            const isMine =
              (currentUserId && item.author_id === currentUserId) ||
              (!item.author_id && item.author_name === currentSenderName);

            return (
              <article
                key={item.id}
                className="card overflow-hidden p-4 space-y-2.5"
                style={item.is_pinned ? { borderColor: 'var(--gold)' } : undefined}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {item.is_pinned && (
                        <span className="rounded-full bg-[var(--gold-soft)] px-2 py-0.5 text-[10.5px] font-bold text-[var(--gold)]">
                          Pinned
                        </span>
                      )}
                      <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10.5px] font-semibold text-[var(--accent)]">
                        {item.category}
                      </span>
                      <span className="text-[11px] text-[var(--text-muted)]">
                        by {item.author_name}
                      </span>
                    </div>
                    {item.title && (
                      <h2 className="mt-1 font-display text-[19px] leading-snug text-[var(--text)]">
                        {item.title}
                      </h2>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-0.5">
                    <button
                      type="button"
                      aria-label={item.is_pinned ? 'Unpin Dua' : 'Pin Dua'}
                      onClick={() => void onTogglePin(item)}
                      className="rounded-lg p-1.5 transition hover:bg-[var(--accent-soft)]"
                      style={{ color: item.is_pinned ? 'var(--gold)' : 'var(--text-muted)' }}
                    >
                      <Pin className="h-4 w-4" />
                    </button>
                    {isMine && (
                      <button
                        type="button"
                        aria-label="Delete Dua"
                        onClick={() => setDeleteTarget(item)}
                        className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>

                {item.kind === 'photo' && (
                  <button
                    type="button"
                    onClick={() => openPhotoLightbox(item.id)}
                    className="relative block w-full overflow-hidden rounded-[14px] bg-[var(--bg)]"
                  >
                    {url ? (
                      <img
                        src={url}
                        alt={item.title || 'Shared Dua photo'}
                        className="max-h-[340px] w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-44 items-center justify-center text-[var(--text-muted)]">
                        <Loader2 className="h-5 w-5 animate-spin" />
                      </div>
                    )}
                    <span className="absolute right-2.5 bottom-2.5 inline-flex items-center gap-1 rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-semibold text-white">
                      <Maximize2 className="h-3 w-3" />
                      Fullscreen
                    </span>
                  </button>
                )}

                {item.kind === 'video' && (
                  <div className="overflow-hidden rounded-[14px] bg-black">
                    {url ? (
                      <>
                        <video src={url} controls playsInline className="max-h-[320px] w-full" />
                        <div className="flex justify-end bg-[var(--bg)] px-3 py-1.5">
                          <a
                            href={url}
                            download={item.title || 'dua-video'}
                            className="inline-flex items-center gap-1 text-[12px] font-semibold text-[var(--accent)]"
                          >
                            <Download className="h-3.5 w-3.5" />
                            Save video
                          </a>
                        </div>
                      </>
                    ) : (
                      <div className="flex h-40 items-center justify-center text-white/70">
                        <Loader2 className="h-5 w-5 animate-spin" />
                      </div>
                    )}
                  </div>
                )}

                {item.arabic && (
                  <p
                    dir="rtl"
                    className="text-right text-[20px] leading-loose text-[var(--text)]"
                    style={{ fontFamily: 'Amiri, Georgia, serif' }}
                  >
                    {item.arabic}
                  </p>
                )}

                {item.body && (
                  <p className="whitespace-pre-wrap text-[14px] leading-relaxed text-[var(--text)]">
                    {item.body}
                  </p>
                )}

                <div className="flex items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => void onSayAmeen(item)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--gold)] bg-[var(--gold-soft)] px-3.5 py-1.5 text-[12.5px] font-semibold text-[var(--gold)] transition hover:opacity-90"
                  >
                    <span>🤲</span>
                    <span>Ameen</span>
                    <span className="tabular-nums">· {item.ameen_count}</span>
                  </button>

                  {item.kind === 'text' && (
                    <button
                      type="button"
                      onClick={() => void handleCopy(item)}
                      className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] px-3 py-1.5 text-[12px] font-semibold text-[var(--text-muted)] hover:text-[var(--text)]"
                    >
                      {copiedId === item.id ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-[var(--accent)]" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          Copy
                        </>
                      )}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Headphones,
  Loader2,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Search,
  SkipBack,
  SkipForward,
  Trash2,
  X,
} from 'lucide-react';
import type { QuranLog, QuranProgress, SavedQuote } from '../types';
import { BEST_QURAN_VERSES, POPULAR_SURAHS } from '../lib/deenContent';
import { formatDate } from '../lib/dates';
import type { AudioAyah, AudioMode } from '../hooks/useQuranAudio';

interface SurahMeta {
  number: number;
  name: string;
  englishName: string;
  englishNameTranslation: string;
  numberOfAyahs: number;
  revelationType: string;
}

interface PageAyah {
  number: number;
  numberInSurah: number;
  juz: number;
  surahNumber: number;
  surahNameArabic: string;
  surahNameEnglish: string;
  arabic: string;
  english: string;
  urdu: string;
  hindi: string;
}

type ReadLang = 'arabic' | 'english' | 'both' | 'urdu' | 'hindi';

interface QuranAudioController {
  surahNum: number;
  surahName: string;
  surahArabic: string;
  reciter: string;
  audioMode: AudioMode;
  ayahs: AudioAyah[];
  currentAyah: AudioAyah | null;
  playingIdx: number;
  playingLang: 'arabic' | 'english' | 'urdu';
  isPlaying: boolean;
  loading: boolean;
  error: string | null;
  loadSurah: (
    num: number,
    reciterId: string,
    nameEn?: string,
    nameAr?: string,
    initialAyah?: number,
    initialMode?: AudioMode
  ) => Promise<void>;
  playSegment: (idx: number, lang: 'arabic' | 'english' | 'urdu') => void;
  togglePlay: () => void;
  switchMode: (mode: AudioMode) => void;
  stepAyah: (delta: number) => void;
}

interface QuranViewProps {
  today: string;
  progress: QuranProgress;
  quranLogs: QuranLog[];
  savedQuotes: SavedQuote[];
  audio: QuranAudioController;
  onUpdateProgress: (patch: Partial<QuranProgress>) => void;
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
}

const ARABIC_RECITERS = [
  { id: 'ar.alafasy', label: 'Alafasy' },
  { id: 'ar.husary', label: 'Husary' },
  { id: 'ar.abdurrahmaansudais', label: 'Sudais' },
];

const AUDIO_MODES: Array<{ id: AudioMode; label: string }> = [
  { id: 'arabic', label: 'Arabic' },
  { id: 'english', label: 'English' },
  { id: 'ar-en', label: 'Arabic + EN' },
  { id: 'urdu', label: 'Urdu' },
  { id: 'ar-ur', label: 'Arabic + UR' },
];

const BISMILLAH_AR = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ';
const TOTAL_MUSHAF_PAGES = 604;

function toArabicDigits(n: number): string {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
}

function stripLeadingBismillah(text: string, surahNumber: number, ayahNumber: number): string {
  if (surahNumber === 1 || surahNumber === 9 || ayahNumber !== 1) return text;
  return text.replace(/^بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ\s*/, '').trim();
}

async function fetchPageEdition(pageNum: number, edition: string) {
  const res = await fetch(`https://api.alquran.cloud/v1/page/${pageNum}/${edition}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = (await res.json()) as {
    data?: {
      ayahs?: Array<{
        number: number;
        numberInSurah: number;
        juz: number;
        text: string;
        surah: { number: number; name: string; englishName: string };
      }>;
    };
  };
  return json.data?.ayahs ?? [];
}

export const QuranView: React.FC<QuranViewProps> = ({
  today,
  progress,
  quranLogs,
  savedQuotes,
  audio,
  onUpdateProgress,
  onAddQuranLog,
  onDeleteQuranLog,
  onToggleSaveItem,
}) => {
  const [tab, setTab] = useState<'read' | 'listen' | 'notes'>('read');
  const [surahs, setSurahs] = useState<SurahMeta[]>([]);

  // ================= READ MODE (604 Mushaf Pages — synced separately from Listen!) =================
  const [pageNum, setPageNum] = useState<number>(() => {
    const saved = progress.last_page ?? 1;
    return saved >= 1 && saved <= TOTAL_MUSHAF_PAGES ? saved : 1;
  });
  const [readLang, setReadLang] = useState<ReadLang>(() => progress.read_lang ?? 'arabic');

  // Keep local state in sync when account switches or cloud progress arrives
  useEffect(() => {
    if (progress.last_page && progress.last_page >= 1 && progress.last_page <= TOTAL_MUSHAF_PAGES) {
      setPageNum(progress.last_page);
    }
    if (progress.read_lang) {
      setReadLang(progress.read_lang);
    }
  }, [progress.last_page, progress.read_lang]);

  const changeReadLang = (next: ReadLang) => {
    setReadLang(next);
    onUpdateProgress({ read_lang: next });
  };
  const [pageAyahs, setPageAyahs] = useState<PageAyah[]>([]);
  const [loadingPage, setLoadingPage] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);
  const [pageJumpInput, setPageJumpInput] = useState('');
  const [showSurahJump, setShowSurahJump] = useState(false);
  const [surahSearch, setSurahSearch] = useState('');
  const [turnAnim, setTurnAnim] = useState<'rtl' | 'ltr' | null>(null);
  const [fontScale, setFontScale] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const pageCacheRef = useRef<Map<number, PageAyah[]>>(new Map());
  const touchStartXRef = useRef<number>(0);
  const touchStartYRef = useRef<number>(0);

  // ================= NOTES TAB =================
  const [surahInput, setSurahInput] = useState('');
  const [showSurahDropdown, setShowSurahDropdown] = useState(false);
  const [ayahRange, setAyahRange] = useState('');
  const [pagesRead, setPagesRead] = useState('');
  const [minutesRead, setMinutesRead] = useState('');
  const [qNote, setQNote] = useState('');
  const [qSaved, setQSaved] = useState(false);
  const [notesSection, setNotesSection] = useState<'log' | 'saved'>('log');

  const savedRefKeys = useMemo(
    () => new Set(savedQuotes.map((s) => s.ref_key).filter(Boolean) as string[]),
    [savedQuotes]
  );

  useEffect(() => {
    fetch('https://api.alquran.cloud/v1/surah')
      .then((r) => r.json())
      .then((j: { data?: SurahMeta[] }) => {
        if (j.data) setSurahs(j.data);
      })
      .catch(() => {});
  }, []);

  // Fixed fetch: Al-Quran Cloud `/page/{num}/{edition}` supports ONE edition per call
  const loadMushafPage = useCallback(async (num: number, persist = false) => {
    const clamped = Math.max(1, Math.min(TOTAL_MUSHAF_PAGES, num));
    setPageNum(clamped);
    if (persist) {
      onUpdateProgress({ last_page: clamped });
    }

    const cached = pageCacheRef.current.get(clamped);
    if (cached) {
      setPageAyahs(cached);
      setPageError(null);
      return;
    }

    setLoadingPage(true);
    setPageError(null);
    try {
      const [arRes, enRes, urRes, hiRes] = await Promise.allSettled([
        fetchPageEdition(clamped, 'quran-uthmani'),
        fetchPageEdition(clamped, 'en.hilali'),
        fetchPageEdition(clamped, 'ur.jalandhry'),
        fetchPageEdition(clamped, 'hi.hindi'),
      ]);

      const arList = arRes.status === 'fulfilled' ? arRes.value : [];
      if (arList.length === 0) {
        throw new Error('Could not load this Quran page. Please check your internet connection.');
      }

      const enList = enRes.status === 'fulfilled' ? enRes.value : [];
      const urList = urRes.status === 'fulfilled' ? urRes.value : [];
      const hiList = hiRes.status === 'fulfilled' ? hiRes.value : [];

      const enByNum = new Map(enList.map((a) => [a.number, a.text]));
      const urByNum = new Map(urList.map((a) => [a.number, a.text]));
      const hiByNum = new Map(hiList.map((a) => [a.number, a.text]));

      const merged: PageAyah[] = arList.map((ar) => ({
        number: ar.number,
        numberInSurah: ar.numberInSurah,
        juz: ar.juz,
        surahNumber: ar.surah.number,
        surahNameArabic: ar.surah.name,
        surahNameEnglish: ar.surah.englishName,
        arabic: ar.text,
        english: enByNum.get(ar.number) ?? '',
        urdu: urByNum.get(ar.number) ?? '',
        hindi: hiByNum.get(ar.number) ?? '',
      }));

      pageCacheRef.current.set(clamped, merged);
      setPageAyahs(merged);
    } catch (e) {
      setPageError(e instanceof Error ? e.message : 'Unable to load Quran page.');
    } finally {
      setLoadingPage(false);
    }
  }, [onUpdateProgress]);

  useEffect(() => {
    if (tab === 'read') void loadMushafPage(pageNum);
  }, [loadMushafPage, pageNum, tab]);

  useEffect(() => {
    if (tab === 'listen' && audio.ayahs.length === 0) {
      const meta = surahs.find((s) => s.number === (progress.last_surah || 1));
      void audio.loadSurah(
        progress.last_surah || 1,
        progress.reciter || 'ar.alafasy',
        meta?.englishName,
        meta?.name,
        progress.last_ayah || 1,
        progress.audio_mode || 'ar-en'
      );
    }
  }, [audio, progress.audio_mode, progress.last_ayah, progress.last_surah, progress.reciter, surahs, tab]);

  const isRtlReading = readLang === 'arabic' || readLang === 'urdu';

  const goToPage = (target: number, direction: 'next' | 'prev') => {
    const clamped = Math.max(1, Math.min(TOTAL_MUSHAF_PAGES, target));
    if (clamped === pageNum) return;
    setTurnAnim(
      isRtlReading
        ? direction === 'next'
          ? 'rtl'
          : 'ltr'
        : direction === 'next'
        ? 'ltr'
        : 'rtl'
    );
    window.setTimeout(() => setTurnAnim(null), 260);
    setPageNum(clamped);
    onUpdateProgress({ last_page: clamped });
    if (!isFullscreen) window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePageTouchStart = (e: React.TouchEvent) => {
    touchStartXRef.current = e.touches[0].clientX;
    touchStartYRef.current = e.touches[0].clientY;
  };

  const handlePageTouchEnd = (e: React.TouchEvent) => {
    const dx = e.changedTouches[0].clientX - touchStartXRef.current;
    const dy = Math.abs(e.changedTouches[0].clientY - touchStartYRef.current);
    if (dy > 60 || Math.abs(dx) < 55) return;

    if (isRtlReading) {
      if (dx > 0) goToPage(pageNum + 1, 'next');
      else goToPage(pageNum - 1, 'prev');
    } else {
      if (dx < 0) goToPage(pageNum + 1, 'next');
      else goToPage(pageNum - 1, 'prev');
    }
  };

  const jumpToSurah = async (surahNumber: number) => {
    setShowSurahJump(false);
    try {
      const res = await fetch(`https://api.alquran.cloud/v1/ayah/${surahNumber}:1/quran-uthmani`);
      const json = (await res.json()) as { data?: { page?: number } };
      if (json.data?.page) {
        goToPage(json.data.page, json.data.page >= pageNum ? 'next' : 'prev');
      }
    } catch {
      // Ignore
    }
  };

  const pageGroups = useMemo(() => {
    const groups: Array<{
      surahNumber: number;
      surahNameArabic: string;
      surahNameEnglish: string;
      startsWithAyah1: boolean;
      ayahs: PageAyah[];
    }> = [];
    for (const a of pageAyahs) {
      const last = groups[groups.length - 1];
      if (!last || last.surahNumber !== a.surahNumber) {
        groups.push({
          surahNumber: a.surahNumber,
          surahNameArabic: a.surahNameArabic,
          surahNameEnglish: a.surahNameEnglish,
          startsWithAyah1: a.numberInSurah === 1,
          ayahs: [a],
        });
      } else {
        last.ayahs.push(a);
      }
    }
    return groups;
  }, [pageAyahs]);

  const pageHeader = pageAyahs[0];
  const filteredSurahs = useMemo(() => {
    const q = surahSearch.trim().toLowerCase();
    if (!q) return surahs;
    return surahs.filter(
      (s) =>
        s.englishName.toLowerCase().includes(q) ||
        s.englishNameTranslation.toLowerCase().includes(q) ||
        String(s.number) === q
    );
  }, [surahSearch, surahs]);

  const totalLoggedPages = quranLogs.reduce((s, l) => s + (l.pages ?? 0), 0);
  const totalLoggedMins = quranLogs.reduce((s, l) => s + (l.minutes ?? 0), 0);

  const mushafContent = (
    <div
      onTouchStart={handlePageTouchStart}
      onTouchEnd={handlePageTouchEnd}
      className={`mushaf-frame ${
        turnAnim === 'rtl' ? 'page-turn-rtl' : turnAnim === 'ltr' ? 'page-turn-ltr' : ''
      }`}
    >
      <div className={`mushaf-inner ${isFullscreen ? 'min-h-[calc(100dvh-110px)]' : 'min-h-[460px]'}`}>
        {loadingPage ? (
          <div className="flex flex-col items-center justify-center py-28 opacity-70">
            <Loader2 className="mb-2 h-6 w-6 animate-spin" />
            <span className="text-[13px]">Loading page {pageNum}…</span>
          </div>
        ) : pageError ? (
          <div className="space-y-3 py-20 text-center text-[13px]">
            <p style={{ color: 'var(--danger)' }}>{pageError}</p>
            <button
              type="button"
              onClick={() => void loadMushafPage(pageNum)}
              className="btn-outline px-4 text-[13px]"
            >
              Try again
            </button>
          </div>
        ) : (
          <>
            <div className="mb-3 flex items-center justify-between border-b border-[#9ab8a6]/60 pb-2 text-[12px] font-semibold">
              <span>
                {readLang === 'arabic' || readLang === 'urdu'
                  ? pageHeader?.surahNameArabic
                  : pageHeader?.surahNameEnglish}
              </span>
              <span className="tabular-nums opacity-75">
                {readLang === 'english' ? `Page ${pageNum}` : `صفحة ${toArabicDigits(pageNum)}`}
              </span>
              <span>
                {readLang === 'english'
                  ? `Juz ${pageHeader?.juz ?? ''}`
                  : `الجزء ${toArabicDigits(pageHeader?.juz ?? 1)}`}
              </span>
            </div>

            <div className="space-y-4">
              {pageGroups.map((group) => (
                <div key={`${pageNum}-${group.surahNumber}`}>
                  {group.startsWithAyah1 && (
                    <div className="mb-3 text-center">
                      <div className="rounded-[10px] border border-[#2e6b52]/50 bg-[#2e6b52]/10 px-3 py-1.5">
                        <span className="font-arabic text-[20px] font-bold">
                          {readLang === 'english'
                            ? group.surahNameEnglish
                            : group.surahNameArabic}
                        </span>
                      </div>
                      {group.surahNumber !== 1 && group.surahNumber !== 9 && (
                        <div dir="rtl" className="font-arabic mt-2.5 text-[22px] leading-relaxed">
                          {readLang === 'english'
                            ? 'In the Name of Allah, the Most Gracious, the Most Merciful.'
                            : BISMILLAH_AR}
                        </div>
                      )}
                    </div>
                  )}

                  {readLang === 'arabic' && (
                    <p
                      dir="rtl"
                      className="font-arabic text-justify leading-[2.3]"
                      style={{ fontSize: `${Math.round(23 * fontScale)}px` }}
                    >
                      {group.ayahs.map((a) => (
                        <span key={a.number}>
                          {stripLeadingBismillah(a.arabic, a.surahNumber, a.numberInSurah)}{' '}
                          <span className="mx-1 inline-block text-[0.78em] text-[#2e6b52] dark:text-[#d9b45f]">
                            ﴿{toArabicDigits(a.numberInSurah)}﴾
                          </span>{' '}
                        </span>
                      ))}
                    </p>
                  )}

                  {readLang === 'english' && (
                    <div
                      className="space-y-2.5 text-left leading-[1.75]"
                      style={{ fontSize: `${Math.round(15 * fontScale)}px` }}
                    >
                      {group.ayahs.map((a) => (
                        <p key={a.number}>
                          <strong className="mr-1.5 tabular-nums text-[#2e6b52] dark:text-[#d9b45f]">
                            {a.numberInSurah}.
                          </strong>
                          {a.english || 'Translation unavailable for this ayah.'}
                        </p>
                      ))}
                    </div>
                  )}

                  {readLang === 'both' && (
                    <div className="divide-y divide-[#9ab8a6]/45">
                      {group.ayahs.map((a) => (
                        <div key={a.number} className="py-3 first:pt-1">
                          <p
                            dir="rtl"
                            className="font-arabic text-right leading-[2.15]"
                            style={{ fontSize: `${Math.round(22 * fontScale)}px` }}
                          >
                            {stripLeadingBismillah(a.arabic, a.surahNumber, a.numberInSurah)}{' '}
                            <span className="text-[0.75em] text-[#2e6b52] dark:text-[#d9b45f]">
                              ﴿{toArabicDigits(a.numberInSurah)}﴾
                            </span>
                          </p>
                          <p
                            className="mt-1.5 text-left leading-[1.65] opacity-90"
                            style={{ fontSize: `${Math.round(14 * fontScale)}px` }}
                          >
                            <strong className="mr-1 tabular-nums text-[#2e6b52] dark:text-[#d9b45f]">
                              {a.numberInSurah}.
                            </strong>
                            {a.english}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}

                  {readLang === 'urdu' && (
                    <div
                      dir="rtl"
                      className="space-y-3 text-right leading-[2.1]"
                      style={{ fontSize: `${Math.round(17 * fontScale)}px` }}
                    >
                      {group.ayahs.map((a) => (
                        <p key={a.number}>
                          {a.urdu}{' '}
                          <span className="text-[0.8em] text-[#2e6b52] dark:text-[#d9b45f]">
                            ({toArabicDigits(a.numberInSurah)})
                          </span>
                        </p>
                      ))}
                    </div>
                  )}

                  {readLang === 'hindi' && (
                    <div
                      className="space-y-2.5 text-left leading-[1.85]"
                      style={{ fontSize: `${Math.round(15 * fontScale)}px` }}
                    >
                      {group.ayahs.map((a) => (
                        <p key={a.number}>
                          <strong className="mr-1.5 tabular-nums text-[#2e6b52] dark:text-[#d9b45f]">
                            {a.numberInSurah}.
                          </strong>
                          {a.hindi}
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="mt-4 flex justify-center border-t border-[#9ab8a6]/50 pt-2.5">
              <span className="rounded-full border border-[#2e6b52]/50 px-4 py-0.5 text-[12px] font-semibold tabular-nums">
                {pageNum} / {TOTAL_MUSHAF_PAGES}
              </span>
            </div>
          </>
        )}
      </div>
    </div>
  );

  // Fullscreen distraction-free Mushaf reader overlay
  if (isFullscreen && tab === 'read') {
    return (
      <div className="fixed inset-0 z-50 overflow-y-auto bg-[var(--bg)] px-3 py-3">
        <div className="mx-auto max-w-[560px] space-y-2.5 pb-6">
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="flex flex-wrap gap-1">
              {(
                [
                  { id: 'arabic', label: 'AR' },
                  { id: 'english', label: 'EN' },
                  { id: 'both', label: 'AR+EN' },
                  { id: 'urdu', label: 'اردو' },
                  { id: 'hindi', label: 'HI' },
                ] as Array<{ id: ReadLang; label: string }>
              ).map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => changeReadLang(l.id)}
                  className="rounded-full border px-2.5 py-1 text-[11.5px] font-semibold"
                  style={
                    readLang === l.id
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
                  {l.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setIsFullscreen(false)}
              aria-label="Exit fullscreen"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text)]"
            >
              <Minimize2 className="h-4 w-4" />
            </button>
          </div>

          {mushafContent}

          <div className="flex gap-2">
            <button
              type="button"
              disabled={isRtlReading ? pageNum >= TOTAL_MUSHAF_PAGES : pageNum <= 1}
              onClick={() =>
                isRtlReading
                  ? goToPage(pageNum + 1, 'next')
                  : goToPage(pageNum - 1, 'prev')
              }
              className="btn-outline flex flex-1 items-center justify-center gap-1 text-[13px] disabled:opacity-35"
            >
              <ChevronLeft className="h-4 w-4" />
              {isRtlReading ? 'Next page' : 'Prev page'}
            </button>
            <button
              type="button"
              disabled={isRtlReading ? pageNum <= 1 : pageNum >= TOTAL_MUSHAF_PAGES}
              onClick={() =>
                isRtlReading
                  ? goToPage(pageNum - 1, 'prev')
                  : goToPage(pageNum + 1, 'next')
              }
              className="btn-outline flex flex-1 items-center justify-center gap-1 text-[13px] disabled:opacity-35"
            >
              {isRtlReading ? 'Prev page' : 'Next page'}
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 px-5 pt-2 pb-6">
      <div>
        <h1 className="font-display text-[26px] leading-tight text-[var(--text)]">Quran</h1>
        <span className="text-[13px] text-[var(--text-muted)]">
          Complete 604-page Mushaf · Noble Qur’an (Hilali &amp; Khan)
        </span>
      </div>

      {/* Mode Switcher */}
      <div className="grid grid-cols-3 gap-1.5 rounded-[16px] border border-[var(--border)] bg-[var(--surface)] p-1">
        {(
          [
            { id: 'read', label: 'Read Page', icon: BookOpen },
            { id: 'listen', label: 'Listen', icon: Headphones },
            { id: 'notes', label: 'My Notes', icon: Bookmark },
          ] as const
        ).map(({ id, label, icon: Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-[12px] text-[13px] font-semibold transition-colors"
              style={
                active
                  ? { backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }
                  : { backgroundColor: 'transparent', color: 'var(--text-muted)' }
              }
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          );
        })}
      </div>

      {/* ==================== TAB 1: MUSHAF READ PAGE ==================== */}
      {tab === 'read' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'arabic', label: 'Arabic' },
                  { id: 'english', label: 'English' },
                  { id: 'both', label: 'AR + EN' },
                  { id: 'urdu', label: 'اردو' },
                  { id: 'hindi', label: 'Hindi' },
                ] as Array<{ id: ReadLang; label: string }>
              ).map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => changeReadLang(l.id)}
                  className="min-h-[34px] rounded-full border px-3 text-[12px] font-semibold transition"
                  style={
                    readLang === l.id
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
                  {l.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setIsFullscreen(true)}
              aria-label="Fullscreen reading mode"
              title="Fullscreen"
              className="flex h-9 w-9 items-center justify-center rounded-[11px] border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:border-[var(--accent)]"
            >
              <Maximize2 className="h-4 w-4" />
            </button>
          </div>

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShowSurahJump((v) => !v)}
              className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-[12.5px] font-semibold text-[var(--text)] hover:border-[var(--accent)]"
            >
              {showSurahJump ? 'Close list' : 'Jump to Surah'}
            </button>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const n = Number(pageJumpInput);
                if (n >= 1 && n <= TOTAL_MUSHAF_PAGES) {
                  goToPage(n, n >= pageNum ? 'next' : 'prev');
                  setPageJumpInput('');
                }
              }}
              className="flex items-center gap-1"
            >
              <input
                type="number"
                min={1}
                max={604}
                value={pageJumpInput}
                onChange={(e) => setPageJumpInput(e.target.value)}
                placeholder={`Pg ${pageNum}`}
                className="w-[70px] rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-2 py-1.5 text-center text-[12px] tabular-nums focus:border-[var(--accent)] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setFontScale((s) => Math.max(0.85, s - 0.1))}
                className="rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-2 py-1.5 text-[11px] font-semibold"
              >
                A-
              </button>
              <button
                type="button"
                onClick={() => setFontScale((s) => Math.min(1.35, s + 0.1))}
                className="rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-2 py-1.5 text-[11px] font-semibold"
              >
                A+
              </button>
            </form>
          </div>

          {showSurahJump && (
            <div className="card max-h-[300px] space-y-2 overflow-y-auto p-3">
              <div className="flex items-center gap-2 rounded-[12px] border border-[var(--border)] bg-[var(--bg)] px-3">
                <input
                  value={surahSearch}
                  onChange={(e) => setSurahSearch(e.target.value)}
                  placeholder="Search Surah…"
                  className="min-h-[38px] flex-1 bg-transparent text-[13px] focus:outline-none"
                />
                {surahSearch ? (
                  <button type="button" onClick={() => setSurahSearch('')}>
                    <X className="h-4 w-4 text-[var(--text-muted)]" />
                  </button>
                ) : (
                  <Search className="h-4 w-4 text-[var(--text-muted)]" />
                )}
              </div>
              <div className="divide-y divide-[var(--border)]">
                {filteredSurahs.map((s) => (
                  <button
                    key={s.number}
                    type="button"
                    onClick={() => void jumpToSurah(s.number)}
                    className="flex w-full items-center justify-between py-2 text-left text-[13px] hover:text-[var(--accent)]"
                  >
                    <span>
                      {s.number}. {s.englishName}
                    </span>
                    <span className="text-[15px] text-[var(--gold)]" dir="rtl">
                      {s.name}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <p className="text-center text-[11.5px] font-medium text-[var(--text-muted)]">
            {isRtlReading
              ? 'Next page ←  ·  Swipe right for next, left for previous  ·  → Prev page'
              : '← Prev page  ·  Swipe left for next, right for previous  ·  Next page →'}
          </p>

          {mushafContent}

          <div className="flex items-center justify-between gap-2">
            {isRtlReading ? (
              <>
                <button
                  type="button"
                  disabled={pageNum >= TOTAL_MUSHAF_PAGES}
                  onClick={() => goToPage(pageNum + 1, 'next')}
                  className="btn-outline flex flex-1 items-center justify-center gap-1 text-[13px] disabled:opacity-35"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Next page
                </button>
                <button
                  type="button"
                  disabled={pageNum <= 1}
                  onClick={() => goToPage(pageNum - 1, 'prev')}
                  className="btn-outline flex flex-1 items-center justify-center gap-1 text-[13px] disabled:opacity-35"
                >
                  Prev page
                  <ChevronRight className="h-4 w-4" />
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  disabled={pageNum <= 1}
                  onClick={() => goToPage(pageNum - 1, 'prev')}
                  className="btn-outline flex flex-1 items-center justify-center gap-1 text-[13px] disabled:opacity-35"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Prev page
                </button>
                <button
                  type="button"
                  disabled={pageNum >= TOTAL_MUSHAF_PAGES}
                  onClick={() => goToPage(pageNum + 1, 'next')}
                  className="btn-outline flex flex-1 items-center justify-center gap-1 text-[13px] disabled:opacity-35"
                >
                  Next page
                  <ChevronRight className="h-4 w-4" />
                </button>
              </>
            )}
          </div>
          {readLang === 'english' && (
            <p className="text-center text-[11px] text-[var(--text-muted)]">
              Translation: The Noble Qur’an by Dr. Al-Hilali &amp; Dr. Muhsin Khan
            </p>
          )}
        </div>
      )}

      {/* ==================== TAB 2: BACKGROUND-CAPABLE LISTEN MODE ==================== */}
      {tab === 'listen' && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {AUDIO_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => audio.switchMode(m.id)}
                className="min-h-[36px] rounded-full border px-3 text-[12px] font-semibold transition"
                style={
                  audio.audioMode === m.id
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
                {m.label}
              </button>
            ))}
          </div>

          <section className="night-card p-5 text-center">
            <div
              className="text-[11px] font-semibold uppercase tracking-wider"
              style={{ color: 'var(--gold)' }}
            >
              Playing in background · {audio.playingLang.toUpperCase()}
            </div>
            <div dir="rtl" className="font-arabic mt-2 text-[32px] leading-snug" style={{ color: 'var(--night-text)' }}>
              {audio.surahArabic}
            </div>
            <div className="font-display text-[22px]" style={{ color: 'var(--night-text)' }}>
              {audio.surahNum}. {audio.surahName}
            </div>
            <div className="mt-0.5 text-[12px]" style={{ color: 'var(--night-muted)' }}>
              {audio.currentAyah
                ? `Ayah ${audio.currentAyah.numberInSurah} of ${audio.ayahs.length}`
                : 'Select a Surah below'}
            </div>

            {(audio.audioMode === 'arabic' || audio.audioMode === 'ar-en' || audio.audioMode === 'ar-ur') && (
              <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
                {ARABIC_RECITERS.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() =>
                      void audio.loadSurah(
                        audio.surahNum,
                        r.id,
                        audio.surahName,
                        audio.surahArabic,
                        audio.currentAyah?.numberInSurah ?? 1
                      )
                    }
                    className="rounded-full border px-2.5 py-1 text-[11px] font-semibold"
                    style={
                      audio.reciter === r.id
                        ? { backgroundColor: 'var(--gold)', borderColor: 'var(--gold)', color: '#0F1612' }
                        : { borderColor: 'var(--night-border)', color: 'var(--night-text)' }
                    }
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            )}

            <div className="mt-5 flex items-center justify-center gap-5">
              <button
                type="button"
                aria-label="Previous ayah"
                disabled={audio.playingIdx <= 0}
                onClick={() => audio.stepAyah(-1)}
                className="flex h-12 w-12 items-center justify-center rounded-full border disabled:opacity-35"
                style={{ borderColor: 'var(--night-border)', color: 'var(--night-text)' }}
              >
                <SkipBack className="h-5 w-5" />
              </button>
              <button
                type="button"
                aria-label={audio.isPlaying ? 'Pause' : 'Play'}
                disabled={audio.loading || audio.ayahs.length === 0}
                onClick={audio.togglePlay}
                className="flex h-16 w-16 items-center justify-center rounded-full disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--night-active-bg)',
                  color: 'var(--night-active-text)',
                }}
              >
                {audio.loading ? (
                  <Loader2 className="h-6 w-6 animate-spin" />
                ) : audio.isPlaying ? (
                  <Pause className="h-7 w-7 fill-current" />
                ) : (
                  <Play className="ml-1 h-7 w-7 fill-current" />
                )}
              </button>
              <button
                type="button"
                aria-label="Next ayah"
                disabled={audio.playingIdx >= audio.ayahs.length - 1}
                onClick={() => audio.stepAyah(1)}
                className="flex h-12 w-12 items-center justify-center rounded-full border disabled:opacity-35"
                style={{ borderColor: 'var(--night-border)', color: 'var(--night-text)' }}
              >
                <SkipForward className="h-5 w-5" />
              </button>
            </div>

            <p className="mt-3 text-[11.5px]" style={{ color: 'var(--night-muted)' }}>
              Keeps playing smoothly even when you switch to Today, Progress, Chat, or lock your phone.
            </p>
          </section>

          {audio.error && (
            <div className="card p-3.5 text-[13px]" style={{ color: 'var(--danger)' }}>
              {audio.error}
            </div>
          )}

          {audio.currentAyah && (
            <section className="card space-y-2.5 p-4">
              {(audio.audioMode === 'arabic' || audio.audioMode === 'ar-en' || audio.audioMode === 'ar-ur') && (
                <p dir="rtl" className="font-arabic text-right text-[22px] leading-[2.1] text-[var(--text)]">
                  {audio.currentAyah.arabic}
                </p>
              )}
              {(audio.audioMode === 'english' || audio.audioMode === 'ar-en') && (
                <p className="text-[14px] leading-relaxed text-[var(--text)]">
                  {audio.currentAyah.english}
                </p>
              )}
              {(audio.audioMode === 'urdu' || audio.audioMode === 'ar-ur') && (
                <p dir="rtl" className="text-right text-[16px] leading-loose text-[var(--text)]">
                  {audio.currentAyah.urdu}
                </p>
              )}
            </section>
          )}

          <section className="card max-h-[300px] space-y-2 overflow-y-auto p-3">
            <div className="flex items-center gap-2 rounded-[12px] border border-[var(--border)] bg-[var(--bg)] px-3">
              <input
                value={surahSearch}
                onChange={(e) => setSurahSearch(e.target.value)}
                placeholder="Switch Surah…"
                className="min-h-[38px] flex-1 bg-transparent text-[13px] focus:outline-none"
              />
              {surahSearch ? (
                <button type="button" onClick={() => setSurahSearch('')}>
                  <X className="h-4 w-4 text-[var(--text-muted)]" />
                </button>
              ) : (
                <Search className="h-4 w-4 text-[var(--text-muted)]" />
              )}
            </div>
            <div className="divide-y divide-[var(--border)]">
              {filteredSurahs.map((s) => (
                <button
                  key={s.number}
                  type="button"
                  onClick={() => void audio.loadSurah(s.number, audio.reciter, s.englishName, s.name)}
                  className="flex w-full items-center justify-between py-2.5 text-left text-[13.5px]"
                  style={
                    s.number === audio.surahNum
                      ? { color: 'var(--accent)', fontWeight: 700 }
                      : undefined
                  }
                >
                  <span>
                    {s.number}. {s.englishName}
                  </span>
                  <span className="text-[16px] text-[var(--gold)]" dir="rtl">
                    {s.name}
                  </span>
                </button>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* ==================== TAB 3: MY NOTES & BEST VERSES ==================== */}
      {tab === 'notes' && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => setNotesSection('log')}
              className="min-h-[38px] rounded-[12px] border text-[13px] font-semibold"
              style={
                notesSection === 'log'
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
              Reading Notes
            </button>
            <button
              type="button"
              onClick={() => setNotesSection('saved')}
              className="min-h-[38px] rounded-[12px] border text-[13px] font-semibold"
              style={
                notesSection === 'saved'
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
              Best Verses ({BEST_QURAN_VERSES.length})
            </button>
          </div>

          {notesSection === 'log' ? (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div className="card p-4">
                  <div className="font-display tabular-nums text-[28px] leading-none text-[var(--text)]">
                    {totalLoggedPages}
                  </div>
                  <div className="mt-1.5 text-[13px] text-[var(--text-muted)]">Pages read</div>
                </div>
                <div className="card p-4">
                  <div className="font-display tabular-nums text-[28px] leading-none text-[var(--text)]">
                    {totalLoggedMins}
                  </div>
                  <div className="mt-1.5 text-[13px] text-[var(--text-muted)]">Minutes spent</div>
                </div>
              </div>

              <section className="card p-4">
                <h2 className="font-display text-[20px] text-[var(--text)] mb-1">
                  Write what you read today
                </h2>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const err = await onAddQuranLog({
                      day: today,
                      surah: surahInput,
                      ayah_range: ayahRange,
                      pages: pagesRead ? Number(pagesRead) : undefined,
                      minutes: minutesRead ? Number(minutesRead) : undefined,
                      note: qNote,
                    });
                    if (!err) {
                      setSurahInput('');
                      setAyahRange('');
                      setPagesRead('');
                      setMinutesRead('');
                      setQNote('');
                      setQSaved(true);
                      window.setTimeout(() => setQSaved(false), 2000);
                    }
                  }}
                  className="mt-2 space-y-2.5"
                >
                  {/* Custom themed Surah picker dropdown (replaces ugly native datalist) */}
                  <div className="relative">
                    <div className="flex items-center gap-2 rounded-[14px] border border-[var(--border)] bg-[var(--surface)] px-3.5 focus-within:border-[var(--accent)]">
                      <input
                        value={surahInput}
                        onFocus={() => setShowSurahDropdown(true)}
                        onChange={(e) => {
                          setSurahInput(e.target.value);
                          setShowSurahDropdown(true);
                        }}
                        required
                        placeholder="Surah name (e.g., Al-Mulk)"
                        className="min-h-[44px] flex-1 bg-transparent text-[14px] text-[var(--text)] focus:outline-none"
                      />
                      {surahInput ? (
                        <button
                          type="button"
                          aria-label="Clear Surah"
                          onClick={() => {
                            setSurahInput('');
                            setShowSurahDropdown(true);
                          }}
                          className="p-1 text-[var(--text-muted)] hover:text-[var(--text)]"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      ) : (
                        <Search className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                      )}
                    </div>

                    {showSurahDropdown && (
                      <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-30 max-h-[220px] overflow-y-auto rounded-[16px] border border-[var(--border)] bg-[var(--surface)] p-1.5 shadow-xl">
                        {(surahs.length > 0
                          ? surahs
                              .filter((s) => {
                                const q = surahInput.trim().toLowerCase();
                                if (!q) return true;
                                return (
                                  s.englishName.toLowerCase().includes(q) ||
                                  s.englishNameTranslation.toLowerCase().includes(q) ||
                                  String(s.number) === q
                                );
                              })
                              .slice(0, 20)
                          : POPULAR_SURAHS.filter((name) =>
                              name.toLowerCase().includes(surahInput.trim().toLowerCase())
                            ).map((name, i) => ({
                              number: i + 1,
                              englishName: name,
                              name: '',
                              englishNameTranslation: '',
                            }))
                        ).map((s) => (
                          <button
                            key={s.englishName}
                            type="button"
                            onClick={() => {
                              setSurahInput(s.englishName);
                              setShowSurahDropdown(false);
                            }}
                            className="flex w-full items-center justify-between rounded-[11px] px-3 py-2 text-left text-[13.5px] transition hover:bg-[var(--accent-soft)]"
                          >
                            <div className="flex min-w-0 items-center gap-2">
                              <span className="tabular-nums text-[11px] font-semibold text-[var(--accent)]">
                                {s.number}
                              </span>
                              <span className="truncate font-semibold text-[var(--text)]">
                                {s.englishName}
                              </span>
                            </div>
                            {s.name && (
                              <span dir="rtl" className="ml-2 shrink-0 text-[15px] text-[var(--gold)]">
                                {s.name}
                              </span>
                            )}
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() => setShowSurahDropdown(false)}
                          className="mt-1 w-full rounded-[10px] border-t border-[var(--border)] py-1.5 text-center text-[12px] font-semibold text-[var(--text-muted)] hover:text-[var(--text)]"
                        >
                          Done
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      value={ayahRange}
                      onChange={(e) => setAyahRange(e.target.value)}
                      placeholder="Ayahs"
                      className="field text-[13px]"
                    />
                    <input
                      type="number"
                      min={0}
                      value={pagesRead}
                      onChange={(e) => setPagesRead(e.target.value)}
                      placeholder="Pages"
                      className="field text-[13px] tabular-nums"
                    />
                    <input
                      type="number"
                      min={0}
                      value={minutesRead}
                      onChange={(e) => setMinutesRead(e.target.value)}
                      placeholder="Mins"
                      className="field text-[13px] tabular-nums"
                    />
                  </div>
                  <textarea
                    rows={2}
                    value={qNote}
                    onChange={(e) => setQNote(e.target.value)}
                    placeholder="What did you learn or feel today?"
                    className="field resize-none text-[14px]"
                  />
                  {qSaved && (
                    <p className="text-[13px] font-semibold text-[var(--accent)]">
                      Saved. MashaAllah.
                    </p>
                  )}
                  <button type="submit" className="btn-primary w-full">
                    Save note
                  </button>
                </form>
              </section>

              {quranLogs.length > 0 && (
                <section className="card p-4">
                  <h2 className="font-display text-[20px] text-[var(--text)] mb-2">Past notes</h2>
                  <ul className="divide-y divide-[var(--border)]">
                    {quranLogs.map((log) => (
                      <li key={log.id} className="flex items-start justify-between gap-2 py-3">
                        <div className="min-w-0">
                          <div className="font-semibold text-[15px] text-[var(--text)]">
                            {log.surah}
                            {log.ayah_range ? ` · ${log.ayah_range}` : ''}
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
                          aria-label="Delete note"
                          onClick={() => void onDeleteQuranLog(log.id)}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          ) : (
            <div className="space-y-2.5">
              {BEST_QURAN_VERSES.map((v) => {
                const saved = savedRefKeys.has(v.key);
                return (
                  <article key={v.key} className="card p-4">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-[12px] font-semibold text-[var(--gold)]">{v.theme}</span>
                      <button
                        type="button"
                        onClick={() =>
                          void onToggleSaveItem({
                            ref_key: v.key,
                            kind: 'verse',
                            arabic: v.arabic,
                            text: v.translation,
                            source: v.reference,
                          })
                        }
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--text-muted)]"
                        style={saved ? { color: 'var(--gold)', borderColor: 'var(--gold)' } : undefined}
                      >
                        <Bookmark className="h-4 w-4" fill={saved ? 'currentColor' : 'none'} />
                      </button>
                    </div>
                    <p dir="rtl" className="font-arabic mt-2 text-right text-[21px] leading-loose text-[var(--text)]">
                      {v.arabic}
                    </p>
                    <p className="mt-2 text-[14px] leading-relaxed text-[var(--text)]">
                      “{v.translation}”
                    </p>
                    <p className="mt-1.5 text-[12px] text-[var(--text-muted)]">{v.reference}</p>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

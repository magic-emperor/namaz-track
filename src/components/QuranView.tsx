import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Headphones,
  Loader2,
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

interface SurahMeta {
  number: number;
  name: string;
  englishName: string;
  englishNameTranslation: string;
  numberOfAyahs: number;
  revelationType: string;
}

interface PageAyah {
  number: number; // global 1..6236
  numberInSurah: number;
  juz: number;
  surahNumber: number;
  surahNameArabic: string;
  surahNameEnglish: string;
  arabic: string;
  english: string; // Official Hilali & Muhsin Khan (The Noble Qur'an)
  urdu: string; // Official Fateh Muhammad Jalandhry
  hindi: string; // Official Suhel Farooq Khan & Nadwi
}

interface AudioAyah {
  number: number;
  numberInSurah: number;
  arabic: string;
  english: string;
  urdu: string;
  arabicAudio: string;
  englishAudio: string;
  urduAudio: string;
}

type ReadLang = 'arabic' | 'english' | 'both' | 'urdu' | 'hindi';
type AudioMode = 'arabic' | 'english' | 'ar-en' | 'urdu' | 'ar-ur';

interface QuranViewProps {
  today: string;
  progress: QuranProgress;
  quranLogs: QuranLog[];
  savedQuotes: SavedQuote[];
  onUpdateProgress: (patch: Partial<QuranProgress>) => Promise<void>;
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
const PAGE_KEY = 'journey-mushaf-page-v1';

function toArabicDigits(n: number): string {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
}

function stripLeadingBismillah(text: string, surahNumber: number, ayahNumber: number): string {
  if (surahNumber === 1 || surahNumber === 9 || ayahNumber !== 1) return text;
  // api.alquran.cloud prepends bismillah to ayah 1 of surahs 2..114 (except 9)
  return text.replace(/^بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ\s*/, '').trim();
}

export const QuranView: React.FC<QuranViewProps> = ({
  today,
  progress,
  quranLogs,
  savedQuotes,
  onUpdateProgress,
  onAddQuranLog,
  onDeleteQuranLog,
  onToggleSaveItem,
}) => {
  const [tab, setTab] = useState<'read' | 'listen' | 'notes'>('read');
  const [surahs, setSurahs] = useState<SurahMeta[]>([]);

  // ================= READ MODE (604 Mushaf Pages) =================
  const [pageNum, setPageNum] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem(PAGE_KEY));
      if (saved >= 1 && saved <= TOTAL_MUSHAF_PAGES) return saved;
    } catch {
      // Ignore
    }
    return 1;
  });
  const [readLang, setReadLang] = useState<ReadLang>('arabic');
  const [pageAyahs, setPageAyahs] = useState<PageAyah[]>([]);
  const [loadingPage, setLoadingPage] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);
  const [pageJumpInput, setPageJumpInput] = useState('');
  const [showSurahJump, setShowSurahJump] = useState(false);
  const [surahSearch, setSurahSearch] = useState('');
  const [turnAnim, setTurnAnim] = useState<'rtl' | 'ltr' | null>(null);
  const [fontScale, setFontScale] = useState(1);

  const pageCacheRef = useRef<Map<number, PageAyah[]>>(new Map());
  const touchStartXRef = useRef<number>(0);
  const touchStartYRef = useRef<number>(0);

  // ================= LISTEN MODE (Full Dual-Language Audio Player) =================
  const [audioSurahNum, setAudioSurahNum] = useState<number>(progress.last_surah || 1);
  const [audioMode, setAudioMode] = useState<AudioMode>('ar-en');
  const [audioAyahs, setAudioAyahs] = useState<AudioAyah[]>([]);
  const [loadingAudio, setLoadingAudio] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [playingIdx, setPlayingIdx] = useState<number>(0);
  const [playingLang, setPlayingLang] = useState<'arabic' | 'english' | 'urdu'>('arabic');
  const [isPlaying, setIsPlaying] = useState(false);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const audioStateRef = useRef({
    idx: 0,
    lang: 'arabic' as 'arabic' | 'english' | 'urdu',
    mode: 'ar-en' as AudioMode,
    list: [] as AudioAyah[],
  });
  audioStateRef.current = {
    idx: playingIdx,
    lang: playingLang,
    mode: audioMode,
    list: audioAyahs,
  };

  // ================= NOTES TAB =================
  const [surahInput, setSurahInput] = useState('');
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

  // Load 114 Surah metadata list once
  useEffect(() => {
    fetch('https://api.alquran.cloud/v1/surah')
      .then((r) => r.json())
      .then((j: { data?: SurahMeta[] }) => {
        if (j.data) setSurahs(j.data);
      })
      .catch(() => {});
  }, []);

  // Cleanup audio on unmount
  useEffect(() => {
    return () => {
      audioElRef.current?.pause();
    };
  }, []);

  // Fetch Mushaf Page (1..604) with verified official editions ONLY
  const loadMushafPage = useCallback(async (num: number) => {
    const clamped = Math.max(1, Math.min(TOTAL_MUSHAF_PAGES, num));
    setPageNum(clamped);
    try {
      localStorage.setItem(PAGE_KEY, String(clamped));
    } catch {
      // Ignore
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
      const res = await fetch(
        `https://api.alquran.cloud/v1/page/${clamped}/editions/quran-uthmani,en.hilali,ur.jalandhry,hi.hindi`
      );
      if (!res.ok) throw new Error('Could not load this Quran page.');
      const json = (await res.json()) as {
        data?: Array<{
          ayahs: Array<{
            number: number;
            numberInSurah: number;
            juz: number;
            text: string;
            surah: { number: number; name: string; englishName: string };
          }>;
        }>;
      };
      const editions = json.data;
      if (!editions || editions.length < 4) throw new Error('Incomplete page data received.');

      const merged: PageAyah[] = editions[0].ayahs.map((ar, i) => ({
        number: ar.number,
        numberInSurah: ar.numberInSurah,
        juz: ar.juz,
        surahNumber: ar.surah.number,
        surahNameArabic: ar.surah.name,
        surahNameEnglish: ar.surah.englishName,
        arabic: ar.text,
        english: editions[1].ayahs[i]?.text ?? '',
        urdu: editions[2].ayahs[i]?.text ?? '',
        hindi: editions[3].ayahs[i]?.text ?? '',
      }));

      pageCacheRef.current.set(clamped, merged);
      setPageAyahs(merged);
    } catch (e) {
      setPageError(e instanceof Error ? e.message : 'Unable to load Quran page.');
    } finally {
      setLoadingPage(false);
    }
  }, []);

  useEffect(() => {
    if (tab === 'read') void loadMushafPage(pageNum);
  }, [loadMushafPage, pageNum, tab]);

  const isRtlReading = readLang === 'arabic' || readLang === 'urdu';

  const goToPage = (target: number, direction: 'next' | 'prev') => {
    const clamped = Math.max(1, Math.min(TOTAL_MUSHAF_PAGES, target));
    if (clamped === pageNum) return;
    // Slide animation matches real book direction
    if (isRtlReading) {
      setTurnAnim(direction === 'next' ? 'rtl' : 'ltr');
    } else {
      setTurnAnim(direction === 'next' ? 'ltr' : 'rtl');
    }
    window.setTimeout(() => setTurnAnim(null), 260);
    setPageNum(clamped);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // EXACT swipe directions requested by the user:
  // Arabic / Urdu (RTL Quran): swipe LEFT → RIGHT (dx > 0) = NEW next page, swipe RIGHT → LEFT (dx < 0) = OLD previous page
  // English / Both / Hindi (LTR book): swipe RIGHT → LEFT (dx < 0) = NEW next page, swipe LEFT → RIGHT (dx > 0) = OLD previous page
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

  // ================= LISTEN MODE FETCH & PLAYBACK =================
  const loadAudioSurah = useCallback(async (surahNum: number, reciterId: string) => {
    audioElRef.current?.pause();
    setIsPlaying(false);
    setPlayingIdx(0);
    setLoadingAudio(true);
    setAudioError(null);
    setAudioSurahNum(surahNum);

    try {
      const res = await fetch(
        `https://api.alquran.cloud/v1/surah/${surahNum}/editions/quran-uthmani,en.hilali,ur.jalandhry,${reciterId},en.walk,ur.khan`
      );
      if (!res.ok) throw new Error('Could not load audio for this Surah.');
      const json = (await res.json()) as {
        data?: Array<{
          ayahs: Array<{ number: number; numberInSurah: number; text: string; audio?: string }>;
        }>;
      };
      const ed = json.data;
      if (!ed || ed.length < 6) throw new Error('Incomplete audio data received.');

      const list: AudioAyah[] = ed[0].ayahs.map((ar, i) => ({
        number: ar.number,
        numberInSurah: ar.numberInSurah,
        arabic: ar.text,
        english: ed[1].ayahs[i]?.text ?? '',
        urdu: ed[2].ayahs[i]?.text ?? '',
        arabicAudio: ed[3].ayahs[i]?.audio ?? '',
        englishAudio:
          ed[4].ayahs[i]?.audio ||
          `https://cdn.islamic.network/quran/audio/128/en.walk/${ar.number}.mp3`,
        urduAudio:
          ed[5].ayahs[i]?.audio ||
          `https://cdn.islamic.network/quran/audio/64/ur.khan/${ar.number}.mp3`,
      }));

      setAudioAyahs(list);
      void onUpdateProgress({ last_surah: surahNum, reciter: reciterId });
    } catch (e) {
      setAudioError(e instanceof Error ? e.message : 'Unable to load audio.');
    } finally {
      setLoadingAudio(false);
    }
  }, [onUpdateProgress]);

  useEffect(() => {
    if (tab === 'listen' && audioAyahs.length === 0) {
      void loadAudioSurah(audioSurahNum, progress.reciter);
    }
  }, [audioAyahs.length, audioSurahNum, loadAudioSurah, progress.reciter, tab]);

  const startAudioSegment = (idx: number, lang: 'arabic' | 'english' | 'urdu') => {
    const item = audioStateRef.current.list[idx];
    if (!item) {
      setIsPlaying(false);
      return;
    }

    const src =
      lang === 'arabic'
        ? item.arabicAudio
        : lang === 'english'
        ? item.englishAudio
        : item.urduAudio;

    if (!src) {
      setIsPlaying(false);
      return;
    }

    if (!audioElRef.current) {
      audioElRef.current = new Audio();
      audioElRef.current.onended = () => {
        const { idx: curIdx, lang: curLang, mode: curMode, list } = audioStateRef.current;
        if (curMode === 'ar-en' && curLang === 'arabic') {
          startAudioSegment(curIdx, 'english');
        } else if (curMode === 'ar-ur' && curLang === 'arabic') {
          startAudioSegment(curIdx, 'urdu');
        } else if (curIdx + 1 < list.length) {
          const nextLang =
            curMode === 'english' ? 'english' : curMode === 'urdu' ? 'urdu' : 'arabic';
          startAudioSegment(curIdx + 1, nextLang);
        } else {
          setIsPlaying(false);
        }
      };
      audioElRef.current.onerror = () => setIsPlaying(false);
    }

    setPlayingIdx(idx);
    setPlayingLang(lang);
    audioElRef.current.src = src;
    setIsPlaying(true);
    void audioElRef.current.play().catch(() => setIsPlaying(false));
    void onUpdateProgress({ last_surah: audioSurahNum, last_ayah: item.numberInSurah });
  };

  const handleTogglePlay = () => {
    if (isPlaying) {
      audioElRef.current?.pause();
      setIsPlaying(false);
      return;
    }
    const desiredLang =
      audioMode === 'english' ? 'english' : audioMode === 'urdu' ? 'urdu' : playingLang;
    if (audioElRef.current?.src && playingLang === desiredLang) {
      void audioElRef.current.play().then(() => setIsPlaying(true)).catch(() => {});
    } else {
      startAudioSegment(playingIdx, desiredLang);
    }
  };

  const handleAudioModeSwitch = (nextMode: AudioMode) => {
    setAudioMode(nextMode);
    if (isPlaying) {
      const startLang = nextMode === 'english' ? 'english' : nextMode === 'urdu' ? 'urdu' : 'arabic';
      startAudioSegment(playingIdx, startLang);
    }
  };

  const activeAudioMeta = surahs.find((s) => s.number === audioSurahNum);
  const currentAudioAyah = audioAyahs[playingIdx];

  // Group page ayahs by Surah to render Surah headers & Bismillah cleanly (like Photo 1!)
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

  return (
    <div className="flex flex-col gap-3 px-5 pt-2 pb-6">
      <div>
        <h1 className="font-display text-[26px] leading-tight text-[var(--text)]">Quran</h1>
        <span className="text-[13px] text-[var(--text-muted)]">
          Complete 604-page Mushaf · Noble Qur’an (Hilali &amp; Khan)
        </span>
      </div>

      {/* Clear 3-tab Switcher: Read Page vs Listen Audio vs My Notes */}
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
              onClick={() => {
                if (id !== 'listen') {
                  audioElRef.current?.pause();
                  setIsPlaying(false);
                }
                setTab(id);
              }}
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

      {/* ==================== TAB 1: AUTHENTIC MUSHAF READ PAGE ==================== */}
      {tab === 'read' && (
        <div className="space-y-3">
          {/* Language Pills — Official Verified Editions ONLY */}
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
                onClick={() => setReadLang(l.id)}
                className="min-h-[36px] rounded-full border px-3 text-[12.5px] font-semibold transition"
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

          {/* Controls row: Surah picker + Jump to page + Font size */}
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
            <div className="card p-3 space-y-2 max-h-[300px] overflow-y-auto">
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

          {/* Swipe direction hint */}
          <p className="text-center text-[11.5px] text-[var(--text-muted)]">
            {isRtlReading
              ? 'Swipe left → right for next page · right → left for previous'
              : 'Swipe right → left for next page · left → right for previous'}
          </p>

          {/* Ornamental Mushaf Page Frame (matching Photo 1 & Photo 3!) */}
          <div
            onTouchStart={handlePageTouchStart}
            onTouchEnd={handlePageTouchEnd}
            className={`mushaf-frame ${
              turnAnim === 'rtl' ? 'page-turn-rtl' : turnAnim === 'ltr' ? 'page-turn-ltr' : ''
            }`}
          >
            <div className="mushaf-inner min-h-[460px]">
              {loadingPage ? (
                <div className="flex flex-col items-center justify-center py-28 opacity-70">
                  <Loader2 className="h-6 w-6 animate-spin mb-2" />
                  <span className="text-[13px]">Loading page {pageNum}…</span>
                </div>
              ) : pageError ? (
                <div className="py-20 text-center text-[13px]" style={{ color: 'var(--danger)' }}>
                  {pageError}
                </div>
              ) : (
                <>
                  {/* Top Ornamental Page Header */}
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

                  {/* Flowing Surah Groups */}
                  <div className="space-y-4">
                    {pageGroups.map((group) => (
                      <div key={`${pageNum}-${group.surahNumber}`}>
                        {/* Ornamental Surah Header Banner when Surah begins */}
                        {group.startsWithAyah1 && (
                          <div className="mb-3 text-center">
                            <div className="rounded-[10px] border border-[#2e6b52]/50 bg-[#2e6b52]/10 py-1.5 px-3">
                              <span className="font-arabic text-[20px] font-bold">
                                {readLang === 'english'
                                  ? `${group.surahNameEnglish}`
                                  : group.surahNameArabic}
                              </span>
                            </div>
                            {group.surahNumber !== 1 && group.surahNumber !== 9 && (
                              <div
                                dir="rtl"
                                className="font-arabic mt-2.5 text-[22px] leading-relaxed"
                              >
                                {readLang === 'english'
                                  ? 'In the Name of Allah, the Most Gracious, the Most Merciful.'
                                  : BISMILLAH_AR}
                              </div>
                            )}
                          </div>
                        )}

                        {/* PURE ARABIC MUSHAF FLOW (EXACTLY like Photo 1!) */}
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

                        {/* PURE ENGLISH (Hilali & Khan — The Noble Qur'an, Photo 2/3!) */}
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
                                {a.english}
                              </p>
                            ))}
                          </div>
                        )}

                        {/* BOTH: ARABIC + NOBLE QUR'AN HILALI-KHAN (Photo 3!) */}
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

                        {/* PURE URDU (Official Jalandhry) */}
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

                        {/* PURE HINDI */}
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

                  {/* Bottom Page Number Emblem */}
                  <div className="mt-4 flex justify-center border-t border-[#9ab8a6]/50 pt-2.5">
                    <span className="rounded-full border border-[#2e6b52]/50 px-4 py-0.5 text-[12px] font-semibold tabular-nums">
                      {pageNum} / {TOTAL_MUSHAF_PAGES}
                    </span>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Page Turn Buttons (Respecting RTL vs LTR direction!) */}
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

      {/* ==================== TAB 2: DEDICATED LISTEN AUDIO MODE ==================== */}
      {tab === 'listen' && (
        <div className="space-y-3">
          {/* Audio Language Mode Pills */}
          <div className="flex flex-wrap gap-1.5">
            {AUDIO_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => handleAudioModeSwitch(m.id)}
                className="min-h-[36px] rounded-full border px-3 text-[12px] font-semibold transition"
                style={
                  audioMode === m.id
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

          {/* Dedicated Night-Card Audio Player */}
          <section className="night-card p-5 text-center">
            <div
              className="text-[11px] font-semibold uppercase tracking-wider"
              style={{ color: 'var(--gold)' }}
            >
              Now playing · {playingLang.toUpperCase()}
            </div>
            <div dir="rtl" className="font-arabic mt-2 text-[32px] leading-snug" style={{ color: 'var(--night-text)' }}>
              {activeAudioMeta?.name ?? 'سُورَةُ ٱلْفَاتِحَةِ'}
            </div>
            <div className="font-display text-[22px]" style={{ color: 'var(--night-text)' }}>
              {activeAudioMeta?.number ?? audioSurahNum}. {activeAudioMeta?.englishName ?? 'Al-Fatihah'}
            </div>
            <div className="mt-0.5 text-[12px]" style={{ color: 'var(--night-muted)' }}>
              {currentAudioAyah
                ? `Ayah ${currentAudioAyah.numberInSurah} of ${audioAyahs.length}`
                : 'Select a Surah below'}
            </div>

            {/* Arabic Reciter pills */}
            {(audioMode === 'arabic' || audioMode === 'ar-en' || audioMode === 'ar-ur') && (
              <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
                {ARABIC_RECITERS.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => void loadAudioSurah(audioSurahNum, r.id)}
                    className="rounded-full border px-2.5 py-1 text-[11px] font-semibold"
                    style={
                      progress.reciter === r.id
                        ? { backgroundColor: 'var(--gold)', borderColor: 'var(--gold)', color: '#0F1612' }
                        : { borderColor: 'var(--night-border)', color: 'var(--night-text)' }
                    }
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            )}

            {/* Big Playback Controls */}
            <div className="mt-5 flex items-center justify-center gap-5">
              <button
                type="button"
                aria-label="Previous ayah"
                disabled={playingIdx <= 0}
                onClick={() =>
                  startAudioSegment(
                    playingIdx - 1,
                    audioMode === 'english' ? 'english' : audioMode === 'urdu' ? 'urdu' : 'arabic'
                  )
                }
                className="flex h-12 w-12 items-center justify-center rounded-full border disabled:opacity-35"
                style={{ borderColor: 'var(--night-border)', color: 'var(--night-text)' }}
              >
                <SkipBack className="h-5 w-5" />
              </button>
              <button
                type="button"
                aria-label={isPlaying ? 'Pause' : 'Play'}
                disabled={loadingAudio || audioAyahs.length === 0}
                onClick={handleTogglePlay}
                className="flex h-16 w-16 items-center justify-center rounded-full disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--night-active-bg)',
                  color: 'var(--night-active-text)',
                }}
              >
                {loadingAudio ? (
                  <Loader2 className="h-6 w-6 animate-spin" />
                ) : isPlaying ? (
                  <Pause className="h-7 w-7 fill-current" />
                ) : (
                  <Play className="h-7 w-7 ml-1 fill-current" />
                )}
              </button>
              <button
                type="button"
                aria-label="Next ayah"
                disabled={playingIdx >= audioAyahs.length - 1}
                onClick={() =>
                  startAudioSegment(
                    playingIdx + 1,
                    audioMode === 'english' ? 'english' : audioMode === 'urdu' ? 'urdu' : 'arabic'
                  )
                }
                className="flex h-12 w-12 items-center justify-center rounded-full border disabled:opacity-35"
                style={{ borderColor: 'var(--night-border)', color: 'var(--night-text)' }}
              >
                <SkipForward className="h-5 w-5" />
              </button>
            </div>

            {audioMode === 'ar-en' && (
              <p className="mt-3 text-[11.5px]" style={{ color: 'var(--night-muted)' }}>
                Recites each ayah in Arabic first, then English (Ibrahim Walk) automatically.
              </p>
            )}
            {audioMode === 'ar-ur' && (
              <p className="mt-3 text-[11.5px]" style={{ color: 'var(--night-muted)' }}>
                Recites each ayah in Arabic first, then Urdu (Shamshad Ali Khan) automatically.
              </p>
            )}
          </section>

          {audioError && (
            <div className="card p-3.5 text-[13px]" style={{ color: 'var(--danger)' }}>
              {audioError}
            </div>
          )}

          {/* Current Ayah Live Text */}
          {currentAudioAyah && (
            <section className="card p-4 space-y-2.5">
              {(audioMode === 'arabic' || audioMode === 'ar-en' || audioMode === 'ar-ur') && (
                <p dir="rtl" className="font-arabic text-right text-[22px] leading-[2.1] text-[var(--text)]">
                  {currentAudioAyah.arabic}
                </p>
              )}
              {(audioMode === 'english' || audioMode === 'ar-en') && (
                <p className="text-[14px] leading-relaxed text-[var(--text)]">
                  {currentAudioAyah.english}
                </p>
              )}
              {(audioMode === 'urdu' || audioMode === 'ar-ur') && (
                <p dir="rtl" className="text-right text-[16px] leading-loose text-[var(--text)]">
                  {currentAudioAyah.urdu}
                </p>
              )}
            </section>
          )}

          {/* Choose Surah to Listen */}
          <section className="card p-3 space-y-2 max-h-[300px] overflow-y-auto">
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
                  onClick={() => void loadAudioSurah(s.number, progress.reciter)}
                  className="flex w-full items-center justify-between py-2.5 text-left text-[13.5px]"
                  style={
                    s.number === audioSurahNum ? { color: 'var(--accent)', fontWeight: 700 } : undefined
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
                  <input
                    list="surah-suggestions"
                    value={surahInput}
                    onChange={(e) => setSurahInput(e.target.value)}
                    required
                    placeholder="Surah name (e.g., Al-Mulk)"
                    className="field text-[14px]"
                  />
                  <datalist id="surah-suggestions">
                    {POPULAR_SURAHS.map((s) => (
                      <option key={s} value={s} />
                    ))}
                  </datalist>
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

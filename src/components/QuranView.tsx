import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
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
  Volume2,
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

interface AyahItem {
  numberInSurah: number;
  arabic: string;
  transliteration: string;
  english: string;
  romanUrdu: string;
  hindi: string;
  urdu: string;
  audioUrl: string;
}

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

const RECITERS = [
  { id: 'ar.alafasy', label: 'Mishary Alafasy' },
  { id: 'ar.husary', label: 'Mahmoud Husary' },
  { id: 'ar.abdurrahmaansudais', label: 'Sudais' },
];

const AYAHS_PER_PAGE = 10;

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
  const [subTab, setSubTab] = useState<'read' | 'verses' | 'notes'>('read');
  const [surahs, setSurahs] = useState<SurahMeta[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const [openSurah, setOpenSurah] = useState<SurahMeta | null>(null);
  const [ayahs, setAyahs] = useState<AyahItem[]>([]);
  const [loadingSurah, setLoadingSurah] = useState(false);
  const [surahError, setSurahError] = useState<string | null>(null);

  // Reading Mode vs Listening Mode
  const [viewMode, setViewMode] = useState<'listen' | 'read'>('read');
  const [pageIdx, setPageIdx] = useState(0);

  // Language toggles (Arabic, Transliteration, English, Roman Urdu, Hindi, Urdu)
  const [showArabic, setShowArabic] = useState(true);
  const [showTranslit, setShowTranslit] = useState(true);
  const [showEnglish, setShowEnglish] = useState(true);
  const [showRomanUrdu, setShowRomanUrdu] = useState(true);
  const [showHindi, setShowHindi] = useState(false);
  const [showUrdu, setShowUrdu] = useState(false);
  const [arabicSize, setArabicSize] = useState<number>(24);

  // Audio playback state
  const [playingIdx, setPlayingIdx] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const playingIdxRef = useRef<number | null>(null);
  const ayahsRef = useRef<AyahItem[]>([]);
  playingIdxRef.current = playingIdx;
  ayahsRef.current = ayahs;

  // Reading notes form
  const [surahInput, setSurahInput] = useState('');
  const [ayahRange, setAyahRange] = useState('');
  const [pages, setPages] = useState('');
  const [minutes, setMinutes] = useState('');
  const [qNote, setQNote] = useState('');
  const [qSaved, setQSaved] = useState(false);

  const savedRefKeys = useMemo(
    () => new Set(savedQuotes.map((s) => s.ref_key).filter(Boolean) as string[]),
    [savedQuotes]
  );

  // Fetch all 114 Surahs once
  useEffect(() => {
    let active = true;
    setLoadingList(true);
    setListError(null);
    fetch('https://api.alquran.cloud/v1/surah')
      .then((res) => {
        if (!res.ok) throw new Error('Could not load Surah list.');
        return res.json();
      })
      .then((json: { data?: SurahMeta[] }) => {
        if (!active) return;
        setSurahs(json.data ?? []);
      })
      .catch((err) => {
        if (!active) return;
        setListError(err instanceof Error ? err.message : 'Network error loading Quran.');
      })
      .finally(() => {
        if (active) setLoadingList(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    return () => {
      audioRef.current?.pause();
    };
  }, []);

  const loadSurahContent = async (meta: SurahMeta, reciterId: string, jumpToAyah?: number) => {
    audioRef.current?.pause();
    setIsPlaying(false);
    setPlayingIdx(null);
    setOpenSurah(meta);
    setLoadingSurah(true);
    setSurahError(null);
    setPageIdx(jumpToAyah ? Math.floor((jumpToAyah - 1) / AYAHS_PER_PAGE) : 0);

    try {
      const [aqRes, romanUrduRes] = await Promise.all([
        fetch(
          `https://api.alquran.cloud/v1/surah/${meta.number}/editions/quran-uthmani,en.transliteration,en.sahih,hi.hindi,ur.jalandhry,${reciterId}`
        ),
        fetch(
          `https://cdn.jsdelivr.net/gh/fawazahmed0/quran-api@1/editions/urd-abulaalamaududi-la/${meta.number}.json`
        ).catch(() => null),
      ]);

      if (!aqRes.ok) throw new Error('Could not load this Surah right now.');
      const aqJson = (await aqRes.json()) as {
        data?: Array<{
          ayahs: Array<{ numberInSurah: number; text: string; audio?: string }>;
        }>;
      };
      const editions = aqJson.data;
      if (!editions || editions.length < 6) throw new Error('Incomplete Surah data received.');

      let romanMap: Record<number, string> = {};
      if (romanUrduRes && romanUrduRes.ok) {
        const ruJson = (await romanUrduRes.json()) as {
          chapter?: Array<{ verse: number; text: string }>;
        };
        if (Array.isArray(ruJson.chapter)) {
          for (const v of ruJson.chapter) romanMap[v.verse] = v.text;
        }
      }

      const combined: AyahItem[] = editions[0].ayahs.map((ar, idx) => ({
        numberInSurah: ar.numberInSurah,
        arabic: ar.text,
        transliteration: editions[1].ayahs[idx]?.text ?? '',
        english: editions[2].ayahs[idx]?.text ?? '',
        romanUrdu: romanMap[ar.numberInSurah] ?? '',
        hindi: editions[3].ayahs[idx]?.text ?? '',
        urdu: editions[4].ayahs[idx]?.text ?? '',
        audioUrl: editions[5].ayahs[idx]?.audio ?? '',
      }));

      setAyahs(combined);
      await onUpdateProgress({
        last_surah: meta.number,
        last_ayah: jumpToAyah ?? 1,
        reciter: reciterId,
      });
    } catch (e) {
      setSurahError(e instanceof Error ? e.message : 'Unable to fetch Surah.');
    } finally {
      setLoadingSurah(false);
    }
  };

  const playAyahAtIndex = (index: number) => {
    const item = ayahsRef.current[index];
    if (!item || !item.audioUrl) return;

    if (!audioRef.current) {
      audioRef.current = new Audio();
      audioRef.current.onended = () => {
        const cur = playingIdxRef.current;
        if (cur !== null && cur + 1 < ayahsRef.current.length) {
          playAyahAtIndex(cur + 1);
        } else {
          setIsPlaying(false);
        }
      };
      audioRef.current.onerror = () => {
        setIsPlaying(false);
      };
    }

    const audio = audioRef.current;
    audio.src = item.audioUrl;
    setPlayingIdx(index);
    setIsPlaying(true);
    void audio.play().catch(() => setIsPlaying(false));

    if (openSurah) {
      void onUpdateProgress({ last_surah: openSurah.number, last_ayah: item.numberInSurah });
      setPageIdx(Math.floor(index / AYAHS_PER_PAGE));
      document
        .getElementById(`ayah-${openSurah.number}-${item.numberInSurah}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const togglePlayPause = () => {
    if (ayahs.length === 0) return;
    if (isPlaying) {
      audioRef.current?.pause();
      setIsPlaying(false);
    } else if (playingIdx !== null && audioRef.current?.src) {
      void audioRef.current.play().then(() => setIsPlaying(true)).catch(() => {});
    } else {
      playAyahAtIndex(viewMode === 'read' ? pageIdx * AYAHS_PER_PAGE : 0);
    }
  };

  const filteredSurahs = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return surahs;
    return surahs.filter(
      (s) =>
        s.englishName.toLowerCase().includes(q) ||
        s.englishNameTranslation.toLowerCase().includes(q) ||
        String(s.number) === q
    );
  }, [search, surahs]);

  const resumeMeta = useMemo(
    () => surahs.find((s) => s.number === progress.last_surah) ?? null,
    [progress.last_surah, surahs]
  );

  const totalPagesRead = Math.ceil(ayahs.length / AYAHS_PER_PAGE);
  const displayedAyahs =
    viewMode === 'read'
      ? ayahs.slice(pageIdx * AYAHS_PER_PAGE, (pageIdx + 1) * AYAHS_PER_PAGE)
      : ayahs;

  const totalLoggedPages = quranLogs.reduce((sum, l) => sum + (l.pages ?? 0), 0);
  const totalLoggedMinutes = quranLogs.reduce((sum, l) => sum + (l.minutes ?? 0), 0);

  const toggleChip = (active: boolean, label: string, onClick: () => void) => (
    <button
      key={label}
      type="button"
      onClick={onClick}
      className="rounded-full border px-2.5 py-1 text-[11.5px] font-semibold transition"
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
      {label}
    </button>
  );

  return (
    <div className={`flex flex-col gap-3 px-5 pt-2 ${openSurah ? 'pb-28' : 'pb-6'}`}>
      {!openSurah && (
        <>
          <div>
            <h1 className="font-display text-[26px] leading-tight text-[var(--text)]">Quran</h1>
            <span className="text-[13px] text-[var(--text-muted)]">
              Complete Quran · all 114 Surahs · Arabic, English, Roman Urdu &amp; Hindi
            </span>
          </div>

          <div className="grid grid-cols-3 gap-1.5 rounded-[16px] border border-[var(--border)] bg-[var(--surface)] p-1">
            {(
              [
                { id: 'read', label: 'All Surahs' },
                { id: 'verses', label: 'Best Verses' },
                { id: 'notes', label: 'My Notes' },
              ] as const
            ).map((t) => {
              const active = subTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSubTab(t.id)}
                  className="min-h-[40px] rounded-[12px] text-[13px] font-semibold transition-colors"
                  style={
                    active
                      ? { backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }
                      : { backgroundColor: 'transparent', color: 'var(--text-muted)' }
                  }
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        </>
      )}

      {/* ==================== SURAH READER ==================== */}
      {openSurah ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                audioRef.current?.pause();
                setIsPlaying(false);
                setOpenSurah(null);
              }}
              className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[var(--text-muted)] hover:text-[var(--text)]"
            >
              <ArrowLeft className="h-4 w-4" />
              All Surahs
            </button>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setArabicSize((s) => Math.max(18, s - 2))}
                className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-[12px] font-semibold"
              >
                A-
              </button>
              <button
                type="button"
                onClick={() => setArabicSize((s) => Math.min(34, s + 2))}
                className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-[12px] font-semibold"
              >
                A+
              </button>
            </div>
          </div>

          {/* Surah Banner */}
          <section className="night-card p-4 text-center">
            <div className="text-[22px]" dir="rtl" style={{ color: 'var(--gold)' }}>
              {openSurah.name}
            </div>
            <h1 className="font-display text-[24px] mt-0.5" style={{ color: 'var(--night-text)' }}>
              {openSurah.number}. {openSurah.englishName}
            </h1>
            <p className="text-[12px]" style={{ color: 'var(--night-muted)' }}>
              {openSurah.englishNameTranslation} · {openSurah.numberOfAyahs} Ayahs ·{' '}
              {openSurah.revelationType}
            </p>

            {/* Read Mode vs Listen Mode Toggle */}
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setViewMode('read')}
                className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-[12px] border text-[13px] font-semibold"
                style={
                  viewMode === 'read'
                    ? {
                        backgroundColor: 'var(--night-active-bg)',
                        borderColor: 'var(--night-active-bg)',
                        color: 'var(--night-active-text)',
                      }
                    : {
                        backgroundColor: 'transparent',
                        borderColor: 'var(--night-border)',
                        color: 'var(--night-text)',
                      }
                }
              >
                <BookOpen className="h-3.5 w-3.5" />
                Read mode
              </button>
              <button
                type="button"
                onClick={() => setViewMode('listen')}
                className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-[12px] border text-[13px] font-semibold"
                style={
                  viewMode === 'listen'
                    ? {
                        backgroundColor: 'var(--night-active-bg)',
                        borderColor: 'var(--night-active-bg)',
                        color: 'var(--night-active-text)',
                      }
                    : {
                        backgroundColor: 'transparent',
                        borderColor: 'var(--night-border)',
                        color: 'var(--night-text)',
                      }
                }
              >
                <Headphones className="h-3.5 w-3.5" />
                Listen mode
              </button>
            </div>

            {/* Reciter pills */}
            <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
              <Volume2 className="h-3.5 w-3.5" style={{ color: 'var(--gold)' }} />
              {RECITERS.map((r) => {
                const active = progress.reciter === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => void loadSurahContent(openSurah, r.id)}
                    className="rounded-full border px-2.5 py-1 text-[11px] font-semibold transition"
                    style={
                      active
                        ? {
                            backgroundColor: 'var(--gold)',
                            borderColor: 'var(--gold)',
                            color: '#0F1612',
                          }
                        : {
                            backgroundColor: 'transparent',
                            borderColor: 'var(--night-border)',
                            color: 'var(--night-text)',
                          }
                    }
                  >
                    {r.label}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Language Toggle Chips */}
          <div className="card p-3">
            <div className="mb-1.5 text-[11.5px] font-semibold text-[var(--text-muted)]">
              Show languages (pick any combination — even English or Roman Urdu only):
            </div>
            <div className="flex flex-wrap gap-1.5">
              {toggleChip(showArabic, 'Arabic', () => setShowArabic((v) => !v))}
              {toggleChip(showTranslit, 'Pronunciation', () => setShowTranslit((v) => !v))}
              {toggleChip(showEnglish, 'English', () => setShowEnglish((v) => !v))}
              {toggleChip(showRomanUrdu, 'Roman Urdu', () => setShowRomanUrdu((v) => !v))}
              {toggleChip(showHindi, 'Hindi', () => setShowHindi((v) => !v))}
              {toggleChip(showUrdu, 'اردو Urdu', () => setShowUrdu((v) => !v))}
            </div>
          </div>

          {loadingSurah ? (
            <div className="flex flex-col items-center justify-center py-14 text-[var(--text-muted)]">
              <Loader2 className="h-6 w-6 animate-spin text-[var(--accent)] mb-2" />
              <span className="text-[13px]">Loading Arabic, English, Roman Urdu, Hindi &amp; audio…</span>
            </div>
          ) : surahError ? (
            <div className="card p-5 text-center text-[13px]" style={{ color: 'var(--danger)' }}>
              {surahError}
            </div>
          ) : (
            <>
              {/* Page Controls in Read Mode */}
              {viewMode === 'read' && totalPagesRead > 1 && (
                <div className="flex items-center justify-between rounded-[14px] border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-[13px]">
                  <button
                    type="button"
                    disabled={pageIdx <= 0}
                    onClick={() => setPageIdx((p) => Math.max(0, p - 1))}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 font-semibold text-[var(--text)] disabled:opacity-35"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Prev
                  </button>
                  <span className="font-semibold tabular-nums text-[var(--text-muted)]">
                    Page {pageIdx + 1} of {totalPagesRead}
                  </span>
                  <button
                    type="button"
                    disabled={pageIdx >= totalPagesRead - 1}
                    onClick={() => setPageIdx((p) => Math.min(totalPagesRead - 1, p + 1))}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 font-semibold text-[var(--text)] disabled:opacity-35"
                  >
                    Next
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              )}

              <div className="space-y-2.5">
                {displayedAyahs.map((ayah) => {
                  const globalIdx = ayah.numberInSurah - 1;
                  const active = playingIdx === globalIdx;
                  const refKey = `v-${openSurah.number}-${ayah.numberInSurah}`;
                  const saved = savedRefKeys.has(refKey);

                  return (
                    <article
                      key={ayah.numberInSurah}
                      id={`ayah-${openSurah.number}-${ayah.numberInSurah}`}
                      className="card p-4 transition"
                      style={
                        active
                          ? {
                              borderColor: 'var(--gold)',
                              backgroundColor: 'var(--gold-soft)',
                            }
                          : undefined
                      }
                    >
                      <div className="mb-2.5 flex items-center justify-between gap-2">
                        <span className="inline-flex h-7 min-w-7 items-center justify-center rounded-full border border-[var(--gold)] px-2 text-[11px] font-semibold tabular-nums text-[var(--gold)]">
                          {ayah.numberInSurah}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            aria-label={`Play ayah ${ayah.numberInSurah}`}
                            onClick={() =>
                              active && isPlaying ? togglePlayPause() : playAyahAtIndex(globalIdx)
                            }
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--accent)] hover:border-[var(--accent)]"
                          >
                            {active && isPlaying ? (
                              <Pause className="h-3.5 w-3.5" />
                            ) : (
                              <Play className="h-3.5 w-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            aria-label={saved ? 'Remove bookmark' : 'Bookmark ayah'}
                            onClick={() =>
                              void onToggleSaveItem({
                                ref_key: refKey,
                                kind: 'verse',
                                arabic: ayah.arabic,
                                text: ayah.english || ayah.romanUrdu,
                                source: `${openSurah.englishName} · ${openSurah.number}:${ayah.numberInSurah}`,
                              })
                            }
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--text-muted)] hover:border-[var(--gold)]"
                            style={
                              saved ? { color: 'var(--gold)', borderColor: 'var(--gold)' } : undefined
                            }
                          >
                            <Bookmark
                              className="h-3.5 w-3.5"
                              fill={saved ? 'currentColor' : 'none'}
                            />
                          </button>
                        </div>
                      </div>

                      {showArabic && (
                        <p
                          dir="rtl"
                          className="text-right leading-[2.1] text-[var(--text)]"
                          style={{ fontSize: `${arabicSize}px` }}
                        >
                          {ayah.arabic}
                        </p>
                      )}

                      {showTranslit && ayah.transliteration && (
                        <p className="mt-2 text-[13.5px] italic leading-relaxed text-[var(--gold)]">
                          {ayah.transliteration}
                        </p>
                      )}

                      {showEnglish && ayah.english && (
                        <div className="mt-2">
                          <span className="text-[10.5px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                            English
                          </span>
                          <p className="text-[14px] leading-relaxed text-[var(--text)]">
                            {ayah.english}
                          </p>
                        </div>
                      )}

                      {showRomanUrdu && ayah.romanUrdu && (
                        <div className="mt-2">
                          <span className="text-[10.5px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                            Roman Urdu
                          </span>
                          <p className="text-[14px] leading-relaxed text-[var(--text)]">
                            {ayah.romanUrdu}
                          </p>
                        </div>
                      )}

                      {showHindi && ayah.hindi && (
                        <div className="mt-2">
                          <span className="text-[10.5px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                            Hindi
                          </span>
                          <p className="text-[14px] leading-relaxed text-[var(--text)]">
                            {ayah.hindi}
                          </p>
                        </div>
                      )}

                      {showUrdu && ayah.urdu && (
                        <div className="mt-2">
                          <span className="text-[10.5px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                            Urdu
                          </span>
                          <p dir="rtl" className="text-right text-[16px] leading-loose text-[var(--text)]">
                            {ayah.urdu}
                          </p>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>

              {/* Bottom Page Controls in Read Mode */}
              {viewMode === 'read' && totalPagesRead > 1 && (
                <div className="flex items-center justify-between rounded-[14px] border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-[13px]">
                  <button
                    type="button"
                    disabled={pageIdx <= 0}
                    onClick={() => {
                      setPageIdx((p) => Math.max(0, p - 1));
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 font-semibold text-[var(--text)] disabled:opacity-35"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Prev page
                  </button>
                  <span className="font-semibold tabular-nums text-[var(--text-muted)]">
                    {pageIdx + 1} / {totalPagesRead}
                  </span>
                  <button
                    type="button"
                    disabled={pageIdx >= totalPagesRead - 1}
                    onClick={() => {
                      setPageIdx((p) => Math.min(totalPagesRead - 1, p + 1));
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 font-semibold text-[var(--text)] disabled:opacity-35"
                  >
                    Next page
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              )}
            </>
          )}

          {/* Sticky Audio Player */}
          {!loadingSurah && ayahs.length > 0 && (
            <div className="fixed bottom-[70px] left-1/2 z-20 w-[calc(100%-24px)] max-w-[406px] -translate-x-1/2 rounded-[18px] border border-[var(--border)] bg-[var(--night)] px-4 py-2.5 shadow-lg">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div
                    className="truncate text-[13px] font-semibold"
                    style={{ color: 'var(--night-text)' }}
                  >
                    {openSurah.englishName}
                    {playingIdx !== null ? ` · Ayah ${ayahs[playingIdx]?.numberInSurah}` : ''}
                  </div>
                  <div className="text-[11px]" style={{ color: 'var(--night-muted)' }}>
                    {RECITERS.find((r) => r.id === progress.reciter)?.label ?? 'Alafasy'}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    aria-label="Previous ayah"
                    disabled={playingIdx === null || playingIdx <= 0}
                    onClick={() => playingIdx !== null && playAyahAtIndex(playingIdx - 1)}
                    className="flex h-9 w-9 items-center justify-center rounded-full border disabled:opacity-35"
                    style={{ borderColor: 'var(--night-border)', color: 'var(--night-text)' }}
                  >
                    <SkipBack className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={isPlaying ? 'Pause' : 'Play'}
                    onClick={togglePlayPause}
                    className="flex h-10 w-10 items-center justify-center rounded-full"
                    style={{
                      backgroundColor: 'var(--night-active-bg)',
                      color: 'var(--night-active-text)',
                    }}
                  >
                    {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                  </button>
                  <button
                    type="button"
                    aria-label="Next ayah"
                    disabled={playingIdx !== null && playingIdx >= ayahs.length - 1}
                    onClick={() => playAyahAtIndex(playingIdx === null ? 0 : playingIdx + 1)}
                    className="flex h-9 w-9 items-center justify-center rounded-full border disabled:opacity-35"
                    style={{ borderColor: 'var(--night-border)', color: 'var(--night-text)' }}
                  >
                    <SkipForward className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : subTab === 'read' ? (
        /* ==================== ALL 114 SURAHS BROWSER ==================== */
        <div className="space-y-3">
          {resumeMeta && (
            <button
              type="button"
              onClick={() =>
                void loadSurahContent(resumeMeta, progress.reciter, progress.last_ayah)
              }
              className="night-card flex w-full items-center justify-between px-4 py-4 text-left"
            >
              <div>
                <div
                  className="text-[11px] font-semibold uppercase tracking-wider"
                  style={{ color: 'var(--gold)' }}
                >
                  Continue reading
                </div>
                <div
                  className="font-display text-[20px] mt-0.5"
                  style={{ color: 'var(--night-text)' }}
                >
                  {resumeMeta.englishName} · Ayah {progress.last_ayah}
                </div>
              </div>
              <Play className="h-5 w-5" style={{ color: 'var(--night-text)' }} />
            </button>
          )}

          {/* Fixed Search Input — Icon cleanly on the RIGHT edge, zero overlap! */}
          <div className="flex items-center gap-2 rounded-[14px] border border-[var(--border)] bg-[var(--surface)] px-3.5 focus-within:border-[var(--accent)]">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Surah by name or number…"
              className="min-h-[46px] flex-1 bg-transparent text-[14px] text-[var(--text)] focus:outline-none"
            />
            {search ? (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearch('')}
                className="p-1 text-[var(--text-muted)] hover:text-[var(--text)]"
              >
                <X className="h-4 w-4" />
              </button>
            ) : (
              <Search className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
            )}
          </div>

          {loadingList ? (
            <div className="flex items-center justify-center py-12 text-[var(--text-muted)]">
              <Loader2 className="h-5 w-5 animate-spin text-[var(--accent)] mr-2" />
              Loading all 114 Surahs…
            </div>
          ) : listError ? (
            <div className="card p-4 text-[13px]" style={{ color: 'var(--danger)' }}>
              {listError}
            </div>
          ) : (
            <div className="card divide-y divide-[var(--border)] overflow-hidden">
              {filteredSurahs.map((s) => (
                <button
                  key={s.number}
                  type="button"
                  onClick={() => void loadSurahContent(s, progress.reciter)}
                  className="flex w-full items-center justify-between px-4 py-3 text-left transition hover:bg-[var(--accent-soft)]/50"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] border border-[var(--border)] text-[12px] font-semibold tabular-nums text-[var(--accent)]">
                      {s.number}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-[15px] font-semibold text-[var(--text)]">
                        {s.englishName}
                      </div>
                      <div className="truncate text-[12px] text-[var(--text-muted)]">
                        {s.englishNameTranslation} · {s.numberOfAyahs} ayahs
                      </div>
                    </div>
                  </div>
                  <span className="ml-2 shrink-0 text-[18px] text-[var(--gold)]" dir="rtl">
                    {s.name}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      ) : subTab === 'verses' ? (
        /* ==================== BEST VERSES ==================== */
        <div className="space-y-2.5">
          {BEST_QURAN_VERSES.map((verse) => {
            const saved = savedRefKeys.has(verse.key);
            return (
              <article key={verse.key} className="card p-4">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[12px] font-semibold text-[var(--gold)]">{verse.theme}</span>
                  <button
                    type="button"
                    aria-label={saved ? 'Remove bookmark' : 'Bookmark verse'}
                    onClick={() =>
                      void onToggleSaveItem({
                        ref_key: verse.key,
                        kind: 'verse',
                        arabic: verse.arabic,
                        text: verse.translation,
                        source: verse.reference,
                      })
                    }
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--text-muted)] hover:border-[var(--gold)]"
                    style={saved ? { color: 'var(--gold)', borderColor: 'var(--gold)' } : undefined}
                  >
                    <Bookmark className="h-4 w-4" fill={saved ? 'currentColor' : 'none'} />
                  </button>
                </div>
                <p dir="rtl" className="mt-2 text-right text-[20px] leading-loose text-[var(--text)]">
                  {verse.arabic}
                </p>
                <p className="mt-2 text-[14px] leading-relaxed text-[var(--text)]">
                  “{verse.translation}”
                </p>
                <p className="mt-1.5 text-[12px] text-[var(--text-muted)]">{verse.reference}</p>
              </article>
            );
          })}
        </div>
      ) : (
        /* ==================== MY READING NOTES ==================== */
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="card p-4">
              <div className="font-display tabular-nums text-[28px] leading-none text-[var(--text)]">
                {totalLoggedPages}
              </div>
              <div className="mt-1.5 text-[13px] text-[var(--text-muted)]">Pages read</div>
            </div>
            <div className="card p-4">
              <div className="font-display tabular-nums text-[28px] leading-none text-[var(--text)]">
                {totalLoggedMinutes}
              </div>
              <div className="mt-1.5 text-[13px] text-[var(--text-muted)]">Minutes spent</div>
            </div>
          </div>

          <section className="card p-4">
            <h2 className="font-display text-[20px] text-[var(--text)] mb-1">
              Write what you read today
            </h2>
            <p className="text-[12px] text-[var(--text-muted)] mb-3">
              Keep personal notes about the Surah, ayahs, or lesson you learned today.
            </p>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const err = await onAddQuranLog({
                  day: today,
                  surah: surahInput,
                  ayah_range: ayahRange,
                  pages: pages ? Number(pages) : undefined,
                  minutes: minutes ? Number(minutes) : undefined,
                  note: qNote,
                });
                if (!err) {
                  setSurahInput('');
                  setAyahRange('');
                  setPages('');
                  setMinutes('');
                  setQNote('');
                  setQSaved(true);
                  window.setTimeout(() => setQSaved(false), 2000);
                }
              }}
              className="space-y-2.5"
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
                placeholder="What did you learn or feel from today’s reading?"
                className="field resize-none text-[14px]"
              />
              {qSaved && (
                <p className="text-[13px] font-semibold text-[var(--accent)]">
                  Saved to your reading notes. MashaAllah.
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
        </div>
      )}
    </div>
  );
};

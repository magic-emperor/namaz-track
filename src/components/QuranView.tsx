import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Loader2,
  Pause,
  Play,
  Search,
  SkipBack,
  SkipForward,
  Trash2,
  Volume2,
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
  english: string;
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
  const [subTab, setSubTab] = useState<'read' | 'verses' | 'log'>('read');
  const [surahs, setSurahs] = useState<SurahMeta[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const [openSurah, setOpenSurah] = useState<SurahMeta | null>(null);
  const [ayahs, setAyahs] = useState<AyahItem[]>([]);
  const [loadingSurah, setLoadingSurah] = useState(false);
  const [surahError, setSurahError] = useState<string | null>(null);
  const [showEnglish, setShowEnglish] = useState(true);
  const [arabicSize, setArabicSize] = useState<number>(24);

  // Audio playback state
  const [playingIdx, setPlayingIdx] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const playingIdxRef = useRef<number | null>(null);
  const ayahsRef = useRef<AyahItem[]>([]);
  playingIdxRef.current = playingIdx;
  ayahsRef.current = ayahs;

  // Reading log form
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

  // Fetch 114 Surahs list once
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

  // Stop audio on unmount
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

    try {
      const res = await fetch(
        `https://api.alquran.cloud/v1/surah/${meta.number}/editions/quran-uthmani,en.sahih,${reciterId}`
      );
      if (!res.ok) throw new Error('Could not load this Surah right now.');
      const json = (await res.json()) as {
        data?: Array<{
          ayahs: Array<{ numberInSurah: number; text: string; audio?: string }>;
        }>;
      };
      const editions = json.data;
      if (!editions || editions.length < 3) throw new Error('Incomplete Surah data received.');

      const combined: AyahItem[] = editions[0].ayahs.map((ar, idx) => ({
        numberInSurah: ar.numberInSurah,
        arabic: ar.text,
        english: editions[1].ayahs[idx]?.text ?? '',
        audioUrl: editions[2].ayahs[idx]?.audio ?? '',
      }));

      setAyahs(combined);
      await onUpdateProgress({
        last_surah: meta.number,
        last_ayah: jumpToAyah ?? 1,
        reciter: reciterId,
      });

      if (jumpToAyah && jumpToAyah > 1) {
        window.setTimeout(() => {
          document
            .getElementById(`ayah-${meta.number}-${jumpToAyah}`)
            ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 180);
      }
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
      playAyahAtIndex(0);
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

  const totalPages = quranLogs.reduce((sum, l) => sum + (l.pages ?? 0), 0);
  const totalMinutes = quranLogs.reduce((sum, l) => sum + (l.minutes ?? 0), 0);

  return (
    <div className={`flex flex-col gap-3 px-5 pt-2 ${openSurah ? 'pb-28' : 'pb-6'}`}>
      {/* Top heading when NOT inside a Surah reader */}
      {!openSurah && (
        <>
          <div>
            <h1 className="font-display text-[26px] leading-tight text-[var(--text)]">Quran</h1>
            <span className="text-[13px] text-[var(--text-muted)]">
              Read, listen with audio &amp; English meaning
            </span>
          </div>

          <div className="grid grid-cols-3 gap-1.5 rounded-[16px] border border-[var(--border)] bg-[var(--surface)] p-1">
            {(
              [
                { id: 'read', label: 'Read' },
                { id: 'verses', label: 'Best Verses' },
                { id: 'log', label: 'Log' },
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
              <button
                type="button"
                onClick={() => setShowEnglish((v) => !v)}
                className="rounded-lg border border-[var(--accent)] px-2.5 py-1 text-[12px] font-semibold text-[var(--accent)]"
              >
                {showEnglish ? 'EN On' : 'EN Off'}
              </button>
            </div>
          </div>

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

            {/* Reciter pill selector (no ugly default dropdown) */}
            <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
              <Volume2 className="h-3.5 w-3.5 mr-0.5" style={{ color: 'var(--gold)' }} />
              {RECITERS.map((r) => {
                const active = progress.reciter === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => void loadSurahContent(openSurah, r.id)}
                    className="rounded-full border px-2.5 py-1 text-[11.5px] font-semibold transition"
                    style={
                      active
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
                    {r.label}
                  </button>
                );
              })}
            </div>
          </section>

          {loadingSurah ? (
            <div className="flex flex-col items-center justify-center py-14 text-[var(--text-muted)]">
              <Loader2 className="h-6 w-6 animate-spin text-[var(--accent)] mb-2" />
              <span className="text-[13px]">Loading Arabic, English &amp; audio…</span>
            </div>
          ) : surahError ? (
            <div className="card p-5 text-center text-[13px]" style={{ color: 'var(--danger)' }}>
              {surahError}
            </div>
          ) : (
            <div className="space-y-2.5">
              {ayahs.map((ayah, idx) => {
                const active = playingIdx === idx;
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
                    <div className="flex items-center justify-between gap-2 mb-2.5">
                      <span className="inline-flex h-7 min-w-7 items-center justify-center rounded-full border border-[var(--gold)] px-2 text-[11px] font-semibold tabular-nums text-[var(--gold)]">
                        {ayah.numberInSurah}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          aria-label={`Play ayah ${ayah.numberInSurah}`}
                          onClick={() =>
                            active && isPlaying ? togglePlayPause() : playAyahAtIndex(idx)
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
                              text: ayah.english,
                              source: `${openSurah.englishName} · ${openSurah.number}:${ayah.numberInSurah}`,
                            })
                          }
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--text-muted)] hover:border-[var(--gold)]"
                          style={saved ? { color: 'var(--gold)', borderColor: 'var(--gold)' } : undefined}
                        >
                          <Bookmark className="h-3.5 w-3.5" fill={saved ? 'currentColor' : 'none'} />
                        </button>
                      </div>
                    </div>

                    <p
                      dir="rtl"
                      className="text-right leading-[2.1] text-[var(--text)]"
                      style={{ fontSize: `${arabicSize}px` }}
                    >
                      {ayah.arabic}
                    </p>
                    {showEnglish && (
                      <p className="mt-2.5 text-[14px] leading-relaxed text-[var(--text-muted)]">
                        {ayah.english}
                      </p>
                    )}
                  </article>
                );
              })}
            </div>
          )}

          {/* Sticky Audio Player Bar */}
          {!loadingSurah && ayahs.length > 0 && (
            <div className="fixed bottom-[70px] left-1/2 z-20 w-[calc(100%-24px)] max-w-[406px] -translate-x-1/2 rounded-[18px] border border-[var(--border)] bg-[var(--night)] px-4 py-2.5 shadow-lg">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="truncate text-[13px] font-semibold" style={{ color: 'var(--night-text)' }}>
                    {openSurah.englishName}
                    {playingIdx !== null ? ` · Ayah ${ayahs[playingIdx]?.numberInSurah}` : ''}
                  </div>
                  <div className="text-[11px]" style={{ color: 'var(--night-muted)' }}>
                    {RECITERS.find((r) => r.id === progress.reciter)?.label ?? 'Alafasy'}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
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
                    onClick={() =>
                      playAyahAtIndex(playingIdx === null ? 0 : playingIdx + 1)
                    }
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
        /* ==================== SURAH BROWSER ==================== */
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
                <div className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--gold)' }}>
                  Continue reading
                </div>
                <div className="font-display text-[20px] mt-0.5" style={{ color: 'var(--night-text)' }}>
                  {resumeMeta.englishName} · Ayah {progress.last_ayah}
                </div>
              </div>
              <Play className="h-5 w-5" style={{ color: 'var(--night-text)' }} />
            </button>
          )}

          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Surah by name or number…"
              className="field pl-10 text-[14px]"
            />
          </div>

          {loadingList ? (
            <div className="flex items-center justify-center py-12 text-[var(--text-muted)]">
              <Loader2 className="h-5 w-5 animate-spin text-[var(--accent)] mr-2" />
              Loading 114 Surahs…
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
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] border border-[var(--border)] text-[12px] font-semibold tabular-nums text-[var(--accent)]">
                      {s.number}
                    </span>
                    <div className="min-w-0">
                      <div className="font-semibold text-[15px] text-[var(--text)] truncate">
                        {s.englishName}
                      </div>
                      <div className="text-[12px] text-[var(--text-muted)] truncate">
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
        /* ==================== READING LOG ==================== */
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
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
          </div>

          <section className="card p-4">
            <h2 className="font-display text-[20px] text-[var(--text)] mb-3">
              What did you read today?
            </h2>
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
                placeholder="One reflection from today’s reading…"
                className="field resize-none text-[14px]"
              />
              {qSaved && (
                <p className="text-[13px] font-semibold text-[var(--accent)]">
                  Saved. MashaAllah.
                </p>
              )}
              <button type="submit" className="btn-primary w-full">
                Save reading
              </button>
            </form>
          </section>

          {quranLogs.length > 0 && (
            <section className="card p-4">
              <h2 className="font-display text-[20px] text-[var(--text)] mb-2">History</h2>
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
                      aria-label="Delete log"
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

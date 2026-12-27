import { useCallback, useEffect, useRef, useState } from 'react';

export type AudioMode = 'arabic' | 'english' | 'ar-en' | 'urdu' | 'ar-ur';

export interface AudioAyah {
  number: number;
  numberInSurah: number;
  arabic: string;
  english: string;
  urdu: string;
  arabicAudio: string;
  englishAudio: string;
  urduAudio: string;
}

interface UseQuranAudioParams {
  onProgressUpdate: (patch: {
    last_surah?: number;
    last_ayah?: number;
    reciter?: string;
    audio_mode?: AudioMode;
  }) => void;
}

async function fetchSingleSurah(url: string): Promise<Array<{ number: number; numberInSurah: number; text: string; audio?: string }>> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed: ${url}`);
  const json = (await res.json()) as {
    data?: { ayahs?: Array<{ number: number; numberInSurah: number; text: string; audio?: string }> };
  };
  return json.data?.ayahs ?? [];
}

/**
 * Global background Quran audio player.
 * Persists playback seamlessly across ALL tabs and registers Media Session lock-screen controls.
 */
export function useQuranAudio({ onProgressUpdate }: UseQuranAudioParams) {
  const [surahNum, setSurahNum] = useState<number>(1);
  const [surahName, setSurahName] = useState<string>('Al-Faatiha');
  const [surahArabic, setSurahArabic] = useState<string>('سُورَةُ ٱلْفَاتِحَةِ');
  const [reciter, setReciter] = useState<string>('ar.alafasy');
  const [audioMode, setAudioMode] = useState<AudioMode>('ar-en');
  const [ayahs, setAyahs] = useState<AudioAyah[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [playingIdx, setPlayingIdx] = useState<number>(0);
  const [playingLang, setPlayingLang] = useState<'arabic' | 'english' | 'urdu'>('arabic');
  const [isPlaying, setIsPlaying] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const stateRef = useRef({
    idx: 0,
    lang: 'arabic' as 'arabic' | 'english' | 'urdu',
    mode: 'ar-en' as AudioMode,
    list: [] as AudioAyah[],
    surahNum: 1,
    surahName: 'Al-Faatiha',
  });
  stateRef.current = {
    idx: playingIdx,
    lang: playingLang,
    mode: audioMode,
    list: ayahs,
    surahNum,
    surahName,
  };

  const updateMediaSession = useCallback((name: string, ayahNo: number, langLabel: string) => {
    if (!('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: `${name} · Ayah ${ayahNo}`,
        artist: `Quran (${langLabel})`,
        album: 'My Journey to Allah',
      });
    } catch {
      // Ignore
    }
  }, []);

  const ensureAudioElement = useCallback(
    (startSegmentFn: (idx: number, lang: 'arabic' | 'english' | 'urdu') => void) => {
      if (!audioRef.current) {
        const el = new Audio();
        el.preload = 'auto';
        el.onended = () => {
          const { idx, lang, mode, list } = stateRef.current;
          if (mode === 'ar-en' && lang === 'arabic') {
            startSegmentFn(idx, 'english');
          } else if (mode === 'ar-ur' && lang === 'arabic') {
            startSegmentFn(idx, 'urdu');
          } else if (idx + 1 < list.length) {
            const nextLang = mode === 'english' ? 'english' : mode === 'urdu' ? 'urdu' : 'arabic';
            startSegmentFn(idx + 1, nextLang);
          } else {
            setIsPlaying(false);
          }
        };
        el.onerror = () => setIsPlaying(false);
        audioRef.current = el;
      }
      return audioRef.current;
    },
    []
  );

  const playSegment = useCallback(
    (idx: number, lang: 'arabic' | 'english' | 'urdu') => {
      const { list, surahNum: sn, surahName: sName } = stateRef.current;
      const item = list[idx];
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

      const el = ensureAudioElement(playSegment);
      setPlayingIdx(idx);
      setPlayingLang(lang);
      setHasStarted(true);
      el.src = src;
      setIsPlaying(true);
      void el.play().catch(() => setIsPlaying(false));
      updateMediaSession(sName, item.numberInSurah, lang.toUpperCase());
      onProgressUpdate({ last_surah: sn, last_ayah: item.numberInSurah });
    },
    [ensureAudioElement, onProgressUpdate, updateMediaSession]
  );

  const loadSurah = useCallback(
    async (
      num: number,
      reciterId: string,
      nameEn?: string,
      nameAr?: string,
      initialAyah?: number,
      initialMode?: AudioMode
    ) => {
      audioRef.current?.pause();
      setIsPlaying(false);
      setLoading(true);
      setError(null);
      setSurahNum(num);
      setReciter(reciterId);
      if (initialMode) setAudioMode(initialMode);
      if (nameEn) setSurahName(nameEn);
      if (nameAr) setSurahArabic(nameAr);

      try {
        const [arRes, enRes, urRes, arAudRes, enAudRes, urAudRes] = await Promise.allSettled([
          fetchSingleSurah(`https://api.alquran.cloud/v1/surah/${num}/quran-uthmani`),
          fetchSingleSurah(`https://api.alquran.cloud/v1/surah/${num}/en.hilali`),
          fetchSingleSurah(`https://api.alquran.cloud/v1/surah/${num}/ur.jalandhry`),
          fetchSingleSurah(`https://api.alquran.cloud/v1/surah/${num}/${reciterId}`),
          fetchSingleSurah(`https://api.alquran.cloud/v1/surah/${num}/en.walk`),
          fetchSingleSurah(`https://api.alquran.cloud/v1/surah/${num}/ur.khan`),
        ]);

        const arList = arRes.status === 'fulfilled' ? arRes.value : [];
        if (arList.length === 0) throw new Error('Could not load this Surah audio.');

        const enList = enRes.status === 'fulfilled' ? enRes.value : [];
        const urList = urRes.status === 'fulfilled' ? urRes.value : [];
        const arAudList = arAudRes.status === 'fulfilled' ? arAudRes.value : [];
        const enAudList = enAudRes.status === 'fulfilled' ? enAudRes.value : [];
        const urAudList = urAudRes.status === 'fulfilled' ? urAudRes.value : [];

        const merged: AudioAyah[] = arList.map((ar, i) => ({
          number: ar.number,
          numberInSurah: ar.numberInSurah,
          arabic: ar.text,
          english: enList[i]?.text ?? '',
          urdu: urList[i]?.text ?? '',
          arabicAudio:
            arAudList[i]?.audio ||
            `https://cdn.islamic.network/quran/audio/128/${reciterId}/${ar.number}.mp3`,
          englishAudio:
            enAudList[i]?.audio ||
            `https://cdn.islamic.network/quran/audio/128/en.walk/${ar.number}.mp3`,
          urduAudio:
            urAudList[i]?.audio ||
            `https://cdn.islamic.network/quran/audio/64/ur.khan/${ar.number}.mp3`,
        }));

        // Resume at exact saved ayah if reopening the saved surah
        const resumeIdx =
          initialAyah && initialAyah >= 1 && initialAyah <= merged.length
            ? initialAyah - 1
            : 0;
        setAyahs(merged);
        setPlayingIdx(resumeIdx);
        onProgressUpdate({
          last_surah: num,
          last_ayah: merged[resumeIdx]?.numberInSurah ?? 1,
          reciter: reciterId,
          ...(initialMode ? { audio_mode: initialMode } : {}),
        });
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Unable to load audio.');
      } finally {
        setLoading(false);
      }
    },
    [onProgressUpdate]
  );

  const togglePlay = useCallback(() => {
    if (ayahs.length === 0) return;
    if (isPlaying) {
      audioRef.current?.pause();
      setIsPlaying(false);
      return;
    }
    const desiredLang =
      audioMode === 'english' ? 'english' : audioMode === 'urdu' ? 'urdu' : playingLang;
    if (audioRef.current?.src && playingLang === desiredLang) {
      setHasStarted(true);
      void audioRef.current.play().then(() => setIsPlaying(true)).catch(() => {});
    } else {
      playSegment(playingIdx, desiredLang);
    }
  }, [audioMode, ayahs.length, isPlaying, playSegment, playingIdx, playingLang]);

  const stopAndHide = useCallback(() => {
    audioRef.current?.pause();
    setIsPlaying(false);
    setHasStarted(false);
  }, []);

  const switchMode = useCallback(
    (nextMode: AudioMode) => {
      setAudioMode(nextMode);
      onProgressUpdate({ audio_mode: nextMode });
      if (isPlaying) {
        const lang = nextMode === 'english' ? 'english' : nextMode === 'urdu' ? 'urdu' : 'arabic';
        playSegment(playingIdx, lang);
      }
    },
    [isPlaying, onProgressUpdate, playSegment, playingIdx]
  );

  const stepAyah = useCallback(
    (delta: number) => {
      const target = Math.max(0, Math.min(ayahs.length - 1, playingIdx + delta));
      const lang = audioMode === 'english' ? 'english' : audioMode === 'urdu' ? 'urdu' : 'arabic';
      playSegment(target, lang);
    },
    [audioMode, ayahs.length, playSegment, playingIdx]
  );

  // Register Media Session lock-screen controls
  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.setActionHandler('play', () => togglePlay());
      navigator.mediaSession.setActionHandler('pause', () => togglePlay());
      navigator.mediaSession.setActionHandler('previoustrack', () => stepAyah(-1));
      navigator.mediaSession.setActionHandler('nexttrack', () => stepAyah(1));
    } catch {
      // Ignore unsupported handlers
    }
  }, [stepAyah, togglePlay]);

  return {
    surahNum,
    surahName,
    surahArabic,
    reciter,
    audioMode,
    ayahs,
    currentAyah: ayahs[playingIdx] ?? null,
    playingIdx,
    playingLang,
    isPlaying,
    hasStarted,
    loading,
    error,
    loadSurah,
    playSegment,
    togglePlay,
    stopAndHide,
    switchMode,
    stepAyah,
  };
}

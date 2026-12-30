import React, { useEffect, useRef, useState } from 'react';
import { Download, Mic, Pause, Play } from 'lucide-react';
import { downloadFileToDevice } from '../lib/download';

interface VoiceNotePlayerProps {
  src: string;
  durationSec?: number | null;
  fileSize?: number | null;
  isMine: boolean;
  avatarUrl?: string | null;
  senderInitial?: string;
}

// Authentic uneven WhatsApp-style speech waveform profile
const BARS = [
  24, 38, 28, 62, 78, 46, 88, 56, 72, 34, 92, 64, 48, 82, 58, 70, 32, 86, 52, 42, 74, 36, 66, 44,
  58, 30, 48, 26,
];

function fmtSec(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

export const VoiceNotePlayer: React.FC<VoiceNotePlayerProps> = ({
  src,
  durationSec,
  isMine,
  avatarUrl,
  senderInitial = 'M',
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const waveRef = useRef<HTMLDivElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState<number>(durationSec ?? 0);
  const [speed, setSpeed] = useState<1 | 1.5 | 2>(1);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const onTime = () => setCurrentTime(audio.currentTime);
    const onMeta = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
      }
    };
    const onEnded = () => {
      setPlaying(false);
      setCurrentTime(0);
    };

    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('loadedmetadata', onMeta);
    audio.addEventListener('ended', onEnded);
    return () => {
      audio.removeEventListener('timeupdate', onTime);
      audio.removeEventListener('loadedmetadata', onMeta);
      audio.removeEventListener('ended', onEnded);
    };
  }, []);

  const togglePlay = (e: React.MouseEvent) => {
    e.stopPropagation();
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) {
      audio.pause();
      setPlaying(false);
    } else {
      void audio
        .play()
        .then(() => setPlaying(true))
        .catch(() => setPlaying(false));
    }
  };

  const handleScrub = (e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const audio = audioRef.current;
    const rect = waveRef.current?.getBoundingClientRect();
    const total = duration || durationSec || 0;
    if (!audio || !rect || total <= 0) return;
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    audio.currentTime = ratio * total;
    setCurrentTime(audio.currentTime);
  };

  const cycleSpeed = (e: React.MouseEvent) => {
    e.stopPropagation();
    const next: 1 | 1.5 | 2 = speed === 1 ? 1.5 : speed === 1.5 ? 2 : 1;
    setSpeed(next);
    if (audioRef.current) audioRef.current.playbackRate = next;
  };

  const total = duration || durationSec || 0;
  const progress = total > 0 ? Math.min(1, currentTime / total) : 0;

  const activeBarColor = isMine ? 'var(--accent-contrast)' : 'var(--gold)';
  const mutedBarColor = isMine ? 'rgba(15, 22, 18, 0.28)' : 'rgba(255, 255, 255, 0.22)';
  const dotColor = isMine ? '#0F1612' : 'var(--gold)';

  return (
    <div
      className="flex min-w-[244px] max-w-[290px] items-center gap-2.5 py-0.5"
      onClick={(e) => e.stopPropagation()}
    >
      <audio ref={audioRef} src={src} preload="metadata" />

      {/* WhatsApp-style Circular Avatar with tiny overlapping Mic badge (left side for incoming) */}
      {!isMine && (
        <div className="relative h-11 w-11 shrink-0">
          <div className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-full border border-[var(--border)] bg-[var(--accent-soft)] text-[15px] font-bold text-[var(--accent)]">
            {avatarUrl ? (
              <img src={avatarUrl} alt="" className="h-full w-full object-cover" />
            ) : (
              <span>{senderInitial}</span>
            )}
          </div>
          <span
            className="absolute -bottom-0.5 -right-0.5 flex h-4.5 w-4.5 items-center justify-center rounded-full border border-[var(--surface)]"
            style={{ backgroundColor: 'var(--gold)', color: '#0F1612' }}
            aria-hidden="true"
          >
            <Mic className="h-2.5 w-2.5 stroke-[2.8]" />
          </span>
        </div>
      )}

      {/* Main Play + Waveform + Meta Column */}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={togglePlay}
            aria-label={playing ? 'Pause voice note' : 'Play voice note'}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition active:scale-95"
            style={{
              color: isMine ? 'var(--accent-contrast)' : 'var(--text)',
            }}
          >
            {playing ? (
              <Pause className="h-5.5 w-5.5 fill-current" />
            ) : (
              <Play className="h-5.5 w-5.5 ml-0.5 fill-current" />
            )}
          </button>

          {/* Scrubbable WhatsApp Waveform + Sliding Dot */}
          <div
            ref={waveRef}
            onClick={handleScrub}
            role="slider"
            aria-label="Voice note progress"
            aria-valuemin={0}
            aria-valuemax={Math.round(total)}
            aria-valuenow={Math.round(currentTime)}
            className="relative flex h-7 flex-1 cursor-pointer items-center gap-[2px]"
          >
            {BARS.map((height, idx) => {
              const filled = (idx + 0.5) / BARS.length <= progress;
              return (
                <span
                  key={idx}
                  className="w-[3px] flex-1 rounded-full transition-colors duration-100"
                  style={{
                    height: `${height}%`,
                    backgroundColor: filled ? activeBarColor : mutedBarColor,
                  }}
                  aria-hidden="true"
                />
              );
            })}
            {/* Sliding WhatsApp Scrubber Dot */}
            <span
              className="pointer-events-none absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full shadow-md ring-2 ring-black/15 transition-[left] duration-75"
              style={{
                left: `${progress * 100}%`,
                backgroundColor: dotColor,
              }}
              aria-hidden="true"
            />
          </div>
        </div>

        {/* Bottom Duration + Speed Pill + Download Row */}
        <div className="mt-0.5 flex items-center justify-between pl-9 pr-0.5 text-[11px] tabular-nums opacity-85">
          <span>{fmtSec(playing || currentTime > 0 ? currentTime : total)}</span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={cycleSpeed}
              className="rounded-full px-2 py-0.5 text-[10.5px] font-bold leading-none transition"
              style={{
                backgroundColor: isMine ? 'rgba(15, 22, 18, 0.16)' : 'var(--bg)',
              }}
            >
              {speed}×
            </button>
            <button
              type="button"
              aria-label="Download voice note"
              onClick={(e) => {
                e.stopPropagation();
                void downloadFileToDevice(src, `journey-voice-${Date.now()}.webm`);
              }}
              className="rounded-full p-0.5 opacity-80 transition hover:opacity-100"
            >
              <Download className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* WhatsApp-style Circular Avatar on right side for outgoing voice notes */}
      {isMine && (
        <div className="relative h-11 w-11 shrink-0">
          <div
            className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-full border text-[15px] font-bold"
            style={{
              borderColor: 'rgba(15, 22, 18, 0.2)',
              backgroundColor: 'rgba(15, 22, 18, 0.16)',
              color: 'var(--accent-contrast)',
            }}
          >
            {avatarUrl ? (
              <img src={avatarUrl} alt="" className="h-full w-full object-cover" />
            ) : (
              <span>{senderInitial}</span>
            )}
          </div>
          <span
            className="absolute -bottom-0.5 -left-0.5 flex h-4.5 w-4.5 items-center justify-center rounded-full"
            style={{ backgroundColor: '#0F1612', color: 'var(--accent)' }}
            aria-hidden="true"
          >
            <Mic className="h-2.5 w-2.5 stroke-[2.8]" />
          </span>
        </div>
      )}
    </div>
  );
};

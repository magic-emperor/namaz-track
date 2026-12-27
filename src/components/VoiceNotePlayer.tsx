import React, { useEffect, useRef, useState } from 'react';
import { Download, Pause, Play } from 'lucide-react';
import { formatBytes } from '../lib/media';

interface VoiceNotePlayerProps {
  src: string;
  durationSec?: number | null;
  fileSize?: number | null;
  isMine: boolean;
}

const BARS = [
  32, 58, 42, 78, 64, 48, 86, 54, 70, 40, 82, 60, 44, 74, 52, 66, 36, 80, 56, 46, 68, 38, 62, 48,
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
  fileSize,
  isMine,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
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

  const togglePlay = () => {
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

  const seekToBar = (index: number) => {
    const audio = audioRef.current;
    const total = duration || durationSec || 0;
    if (!audio || total <= 0) return;
    const ratio = (index + 0.5) / BARS.length;
    audio.currentTime = ratio * total;
    setCurrentTime(audio.currentTime);
  };

  const cycleSpeed = () => {
    const next: 1 | 1.5 | 2 = speed === 1 ? 1.5 : speed === 1.5 ? 2 : 1;
    setSpeed(next);
    if (audioRef.current) audioRef.current.playbackRate = next;
  };

  const total = duration || durationSec || 0;
  const progress = total > 0 ? Math.min(1, currentTime / total) : 0;

  return (
    <div
      className="min-w-[232px] rounded-[14px] px-2.5 py-2"
      style={{
        backgroundColor: isMine ? 'rgba(15, 22, 18, 0.14)' : 'var(--bg)',
        border: isMine ? '1px solid rgba(15, 22, 18, 0.12)' : '1px solid var(--border)',
      }}
    >
      <audio ref={audioRef} src={src} preload="metadata" />

      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={togglePlay}
          aria-label={playing ? 'Pause voice note' : 'Play voice note'}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition"
          style={{
            backgroundColor: isMine ? 'var(--accent-contrast)' : 'var(--accent)',
            color: isMine ? 'var(--accent)' : 'var(--accent-contrast)',
          }}
        >
          {playing ? <Pause className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4 ml-0.5 fill-current" />}
        </button>

        {/* Waveform bars */}
        <div
          className="flex h-8 flex-1 items-center gap-[2.5px]"
          role="slider"
          aria-label="Voice note progress"
          aria-valuemin={0}
          aria-valuemax={Math.round(total)}
          aria-valuenow={Math.round(currentTime)}
        >
          {BARS.map((height, idx) => {
            const filled = (idx + 1) / BARS.length <= progress;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => seekToBar(idx)}
                className="flex-1 rounded-full transition-colors"
                style={{
                  height: `${height}%`,
                  backgroundColor: filled
                    ? isMine
                      ? 'var(--accent-contrast)'
                      : 'var(--accent)'
                    : isMine
                    ? 'rgba(15, 22, 18, 0.25)'
                    : 'var(--border)',
                }}
                aria-hidden="true"
              />
            );
          })}
        </div>

        <a
          href={src}
          download="voice-note"
          aria-label="Download voice note"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg opacity-80 transition hover:opacity-100"
          style={{
            backgroundColor: isMine ? 'rgba(15, 22, 18, 0.12)' : 'var(--surface)',
          }}
        >
          <Download className="h-3.5 w-3.5" />
        </a>
      </div>

      <div className="mt-1.5 flex items-center justify-between px-0.5 text-[11px] tabular-nums opacity-80">
        <span>
          {fmtSec(playing || currentTime > 0 ? currentTime : total)}
          {fileSize ? ` · ${formatBytes(fileSize)}` : ''}
        </span>
        <button
          type="button"
          onClick={cycleSpeed}
          className="rounded-md px-1.5 py-0.5 font-semibold"
          style={{
            backgroundColor: isMine ? 'rgba(15, 22, 18, 0.14)' : 'var(--surface)',
          }}
        >
          {speed}×
        </button>
      </div>
    </div>
  );
};

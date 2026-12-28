import React, { useEffect, useState } from 'react';
import { CheckCircle2, Download, HardDrive, Loader2, Play, Video } from 'lucide-react';
import type { ChatMessage } from '../types';
import { formatBytes } from '../lib/media';
import { downloadAndSaveVideoRelay } from '../lib/videoRelay';
import { getVideoFromVault } from '../lib/videoVault';

interface RelayVideoCardProps {
  msg: ChatMessage;
  isMine: boolean;
  thumbUrl?: string;
  onPurgedLocally: (msgId: string) => void;
}

export const RelayVideoCard: React.FC<RelayVideoCardProps> = ({
  msg,
  isMine,
  thumbUrl,
  onPurgedLocally,
}) => {
  const relay = msg.video_relay;
  const [localUrl, setLocalUrl] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [progress, setProgress] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);
  const [checkedVault, setCheckedVault] = useState(false);

  // Check IndexedDB vault on mount so sender & receiver replay offline with zero server fetch!
  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;

    void getVideoFromVault(msg.id).then((rec) => {
      if (!active) return;
      if (rec?.blob) {
        createdUrl = URL.createObjectURL(rec.blob);
        setLocalUrl(createdUrl);
      }
      setCheckedVault(true);
    });

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [msg.id]);

  // Clean up any blob URL generated after manual download
  useEffect(() => {
    return () => {
      if (localUrl && localUrl.startsWith('blob:')) {
        URL.revokeObjectURL(localUrl);
      }
    };
  }, [localUrl]);

  const handleDownload = async () => {
    if (downloading) return;
    setError(null);
    setDownloading(true);
    setProgress(0);
    const res = await downloadAndSaveVideoRelay(msg, isMine, (pct) => setProgress(pct));
    setDownloading(false);
    if (res.objectUrl) {
      setLocalUrl(res.objectUrl);
    }
    if (res.purged) {
      onPurgedLocally(msg.id);
    }
    if (res.error) {
      setError(res.error);
    }
  };

  const sizeLabel = formatBytes(relay?.totalSize ?? msg.media_size ?? 0);
  const isPurged = relay?.status === 'purged';
  const ext = (relay?.mime || '').includes('webm')
    ? 'webm'
    : (relay?.mime || '').includes('quicktime')
    ? 'mov'
    : 'mp4';

  // Already saved in this device's IndexedDB -> play immediately offline!
  if (localUrl) {
    return (
      <div className="mb-1.5 overflow-hidden rounded-[14px] border border-black/15 bg-black">
        <video
          src={localUrl}
          controls
          playsInline
          preload="metadata"
          poster={thumbUrl}
          className="max-h-[280px] w-full bg-black"
        />
        <div className="flex items-center justify-between gap-2 bg-[var(--night)] px-3 py-1.5 text-[11px] text-[var(--night-text)]">
          <span className="inline-flex min-w-0 items-center gap-1 truncate tabular-nums">
            <HardDrive className="h-3 w-3 shrink-0 text-emerald-400" />
            <span className="truncate">
              {sizeLabel} · {isPurged ? 'Saved on device · Server cleared' : 'Saved on device'}
            </span>
          </span>
          <a
            href={localUrl}
            download={`journey-video-${msg.id.slice(0, 8)}.${ext}`}
            className="inline-flex shrink-0 items-center gap-1 font-semibold text-[var(--gold)] hover:underline"
          >
            <Download className="h-3 w-3" />
            Save
          </a>
        </div>
      </div>
    );
  }

  // Not in this device's local IndexedDB -> show permanent thumbnail + status/download button
  return (
    <div className="mb-1.5 overflow-hidden rounded-[14px] border border-white/10 bg-[#121A16]">
      <div className="relative flex min-h-[168px] w-full items-center justify-center overflow-hidden bg-black/70">
        {thumbUrl ? (
          <img
            src={thumbUrl}
            alt={msg.body || 'Video preview'}
            className={`max-h-[240px] w-full object-cover ${isPurged ? 'opacity-50 blur-[1px]' : 'opacity-80'}`}
          />
        ) : (
          <div className="flex flex-col items-center gap-1 py-8 text-white/45">
            <Video className="h-8 w-8" />
          </div>
        )}

        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/35 p-3 text-center">
          {!checkedVault ? (
            <Loader2 className="h-6 w-6 animate-spin text-white/80" />
          ) : downloading ? (
            <div className="w-[180px] rounded-[14px] bg-black/75 px-3.5 py-2.5 text-white backdrop-blur-sm">
              <div className="flex items-center justify-center gap-1.5 text-[12px] font-semibold">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--gold)]" />
                <span>Downloading… {progress}%</span>
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/20">
                <div
                  className="h-full rounded-full bg-[var(--gold)] transition-all duration-200"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          ) : isPurged ? (
            <div className="rounded-[14px] bg-black/75 px-3.5 py-2.5 text-white backdrop-blur-sm">
              <div className="flex items-center justify-center gap-1.5 text-[12px] font-semibold text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>{isMine ? 'Delivered & cleared' : 'Saved previously'}</span>
              </div>
              <div className="mt-0.5 text-[10.5px] text-white/75">
                Removed from server to save space · {sizeLabel}
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => void handleDownload()}
              className="inline-flex items-center gap-2 rounded-full bg-black/75 px-4 py-2.5 text-[12.5px] font-semibold text-white shadow-lg ring-1 ring-white/25 backdrop-blur-sm transition hover:bg-black/90"
            >
              {isMine ? (
                <Play className="h-4 w-4 fill-current text-[var(--gold)]" />
              ) : (
                <Download className="h-4 w-4 text-[var(--gold)]" />
              )}
              <span>
                {isMine ? `Load video (${sizeLabel})` : `Download video (${sizeLabel})`}
              </span>
            </button>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between bg-[var(--night)] px-3 py-1.5 text-[10.5px] text-[var(--night-muted)]">
        <span className="tabular-nums">
          Video · {sizeLabel}
          {relay && relay.chunkCount > 1 ? ` · ${relay.chunkCount} parts` : ''}
        </span>
        <span>
          {isPurged ? 'Server cleared' : 'Auto-clears after download'}
        </span>
      </div>

      {error && (
        <div
          className="px-3 py-1.5 text-[11px]"
          style={{ backgroundColor: 'var(--danger-soft)', color: 'var(--danger)' }}
        >
          {error}
        </div>
      )}
    </div>
  );
};

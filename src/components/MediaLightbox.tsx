import React, { useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight, Download, X } from 'lucide-react';

export interface LightboxPhotoItem {
  id: string;
  url: string;
  senderName: string;
  timeLabel: string;
  caption?: string;
}

interface MediaLightboxProps {
  items: LightboxPhotoItem[];
  activeIndex: number;
  savingLabel?: string | null;
  onChangeIndex: (next: number) => void;
  onSave: (item: LightboxPhotoItem) => void;
  onClose: () => void;
}

export const MediaLightbox: React.FC<MediaLightboxProps> = ({
  items,
  activeIndex,
  savingLabel,
  onChangeIndex,
  onSave,
  onClose,
}) => {
  const startXRef = useRef<number | null>(null);
  const current = items[activeIndex];

  useEffect(() => {
    if (!current) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowLeft' && activeIndex > 0) onChangeIndex(activeIndex - 1);
      else if (e.key === 'ArrowRight' && activeIndex < items.length - 1)
        onChangeIndex(activeIndex + 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeIndex, current, items.length, onChangeIndex, onClose]);

  if (!current) return null;

  const canPrev = activeIndex > 0;
  const canNext = activeIndex < items.length - 1;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Photo gallery viewer"
      onClick={onClose}
      onTouchStart={(e) => {
        startXRef.current = e.touches[0].clientX;
      }}
      onTouchEnd={(e) => {
        if (startXRef.current === null) return;
        const dx = e.changedTouches[0].clientX - startXRef.current;
        startXRef.current = null;
        if (dx > 50 && canPrev) onChangeIndex(activeIndex - 1);
        else if (dx < -50 && canNext) onChangeIndex(activeIndex + 1);
      }}
      className="fixed inset-0 z-50 flex flex-col bg-black/95 text-white backdrop-blur-sm"
    >
      {/* Top Bar */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex shrink-0 items-center justify-between gap-2 px-4 pt-[max(0.9rem,env(safe-area-inset-top))] pb-3"
      >
        <div className="min-w-0">
          <div className="truncate text-[14px] font-semibold">{current.senderName}</div>
          <div className="text-[11.5px] text-white/65">
            {current.timeLabel}
            {items.length > 1 ? ` · ${activeIndex + 1} of ${items.length}` : ''}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onSave(current)}
            className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-2 text-[12.5px] font-semibold text-white transition hover:bg-white/25"
          >
            <Download className="h-4 w-4" />
            {savingLabel || 'Save'}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close gallery"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Main Image Area with Desktop/Tap Prev & Next */}
      <div className="relative flex min-h-0 flex-1 items-center justify-center px-3">
        {canPrev && (
          <button
            type="button"
            aria-label="Previous photo"
            onClick={(e) => {
              e.stopPropagation();
              onChangeIndex(activeIndex - 1);
            }}
            className="absolute left-3 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-black/55 text-white ring-1 ring-white/20 transition hover:bg-black/80"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
        )}

        <img
          key={current.id}
          src={current.url}
          alt={current.caption || 'Shared photo'}
          onClick={(e) => e.stopPropagation()}
          className="max-h-full max-w-full rounded-[16px] object-contain shadow-2xl transition-opacity duration-200"
        />

        {canNext && (
          <button
            type="button"
            aria-label="Next photo"
            onClick={(e) => {
              e.stopPropagation();
              onChangeIndex(activeIndex + 1);
            }}
            className="absolute right-3 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-black/55 text-white ring-1 ring-white/20 transition hover:bg-black/80"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Caption & Swipe Hint Footer */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="shrink-0 px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] text-center"
      >
        {current.caption && (
          <p className="mx-auto max-w-[400px] text-[13.5px] leading-relaxed text-white/90">
            {current.caption}
          </p>
        )}
        {items.length > 1 && (
          <p className="mt-1 text-[11px] text-white/45">Swipe left or right for more photos</p>
        )}
      </div>
    </div>
  );
};

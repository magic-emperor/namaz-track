import React, { useRef } from 'react';
import { Check, ImagePlus, Trash2, X } from 'lucide-react';
import {
  CHAT_WALLPAPERS,
  type ChatWallpaperPrefs,
  type WallpaperId,
} from '../lib/chatWallpapers';

interface ChatWallpaperModalProps {
  open: boolean;
  prefs: ChatWallpaperPrefs;
  customUrl: string | null;
  onSelect: (id: WallpaperId) => void;
  onChangeDim: (dim: number) => void;
  onUploadCustom: (file: File) => void;
  onClearCustom: () => void;
  onClose: () => void;
}

export const ChatWallpaperModal: React.FC<ChatWallpaperModalProps> = ({
  open,
  prefs,
  customUrl,
  onSelect,
  onChangeDim,
  onUploadCustom,
  onClearCustom,
  onClose,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Choose chat wallpaper"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-3 backdrop-blur-sm sm:items-center"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[406px] overflow-hidden rounded-[22px] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-2xl space-y-4"
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-[20px] leading-tight text-[var(--text)]">
              Chat wallpaper
            </h2>
            <p className="text-[12px] text-[var(--text-muted)]">
              Saved on this device (uses 0 MB server storage).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close wallpaper picker"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--bg)] text-[var(--text-muted)] hover:text-[var(--text)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Built-in wallpapers grid */}
        <div className="grid grid-cols-4 gap-2">
          {CHAT_WALLPAPERS.map((wp) => {
            const active = prefs.id === wp.id;
            return (
              <button
                key={wp.id}
                type="button"
                onClick={() => onSelect(wp.id)}
                className="flex flex-col items-center gap-1"
              >
                <span
                  className="relative flex h-14 w-full items-center justify-center overflow-hidden rounded-[12px] border-2 transition"
                  style={{
                    background: wp.previewCss,
                    backgroundSize: '42px 42px, cover',
                    borderColor: active ? 'var(--gold)' : 'var(--border)',
                  }}
                >
                  {active && (
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--gold)] text-[#0F1612] shadow">
                      <Check className="h-3 w-3 stroke-[3]" />
                    </span>
                  )}
                </span>
                <span
                  className="text-[10.5px] font-semibold leading-tight"
                  style={{ color: active ? 'var(--gold)' : 'var(--text-muted)' }}
                >
                  {wp.label}
                </span>
              </button>
            );
          })}

          {/* Custom photo tile */}
          <button
            type="button"
            onClick={() => {
              if (customUrl) onSelect('custom');
              else fileRef.current?.click();
            }}
            className="flex flex-col items-center gap-1"
          >
            <span
              className="relative flex h-14 w-full items-center justify-center overflow-hidden rounded-[12px] border-2 bg-[var(--bg)] transition"
              style={{
                borderColor: prefs.id === 'custom' ? 'var(--gold)' : 'var(--border)',
              }}
            >
              {customUrl ? (
                <img src={customUrl} alt="Custom wallpaper" className="h-full w-full object-cover" />
              ) : (
                <ImagePlus className="h-5 w-5 text-[var(--accent)]" />
              )}
              {prefs.id === 'custom' && (
                <span className="absolute flex h-5 w-5 items-center justify-center rounded-full bg-[var(--gold)] text-[#0F1612] shadow">
                  <Check className="h-3 w-3 stroke-[3]" />
                </span>
              )}
            </span>
            <span
              className="text-[10.5px] font-semibold leading-tight"
              style={{ color: prefs.id === 'custom' ? 'var(--gold)' : 'var(--text-muted)' }}
            >
              My photo
            </span>
          </button>
        </div>

        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) onUploadCustom(f);
          }}
        />

        {/* Custom upload & clear controls */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="btn-outline flex min-h-[38px] flex-1 items-center justify-center gap-1.5 text-[12.5px]"
          >
            <ImagePlus className="h-3.5 w-3.5" />
            {customUrl ? 'Change photo' : 'Upload from gallery'}
          </button>
          {customUrl && (
            <button
              type="button"
              onClick={onClearCustom}
              className="flex min-h-[38px] items-center gap-1 rounded-[12px] px-3 text-[12px] font-semibold"
              style={{ backgroundColor: 'var(--danger-soft)', color: 'var(--danger)' }}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear
            </button>
          )}
        </div>

        {/* Dimmer slider so message bubbles always stay easy to read */}
        {prefs.id !== 'default' && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[12px]">
              <span className="font-semibold text-[var(--text)]">Wallpaper dim</span>
              <span className="tabular-nums text-[var(--text-muted)]">
                {Math.round(prefs.dim * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={0.75}
              step={0.05}
              value={prefs.dim}
              onChange={(e) => onChangeDim(Number(e.target.value))}
              className="w-full accent-[var(--accent)]"
            />
          </div>
        )}
      </div>
    </div>
  );
};

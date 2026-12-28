import React from 'react';
import {
  Bell,
  ChevronRight,
  CircleDot,
  HandHeart,
  HardDrive,
  HeartHandshake,
  Quote,
  Settings,
  Sparkles,
} from 'lucide-react';
import type { TabId } from '../types';
import { formatBytes } from '../lib/media';

interface MoreViewProps {
  displayName?: string | null;
  sadqahPendingLabel: string;
  unreadQuotes: number;
  unreadDuas: number;
  totalStorageBytes: number;
  notifSummary: string;
  onNavigate: (tab: TabId) => void;
}

const FREE_STORAGE_BYTES = 1024 * 1024 * 1024; // 1 GB Supabase free tier

export const MoreView: React.FC<MoreViewProps> = ({
  displayName,
  sadqahPendingLabel,
  unreadQuotes,
  unreadDuas,
  totalStorageBytes,
  notifSummary,
  onNavigate,
}) => {
  const usedPercent = Math.min(100, (totalStorageBytes / FREE_STORAGE_BYTES) * 100);

  return (
    <div className="flex flex-col gap-3 px-5 pt-2 pb-6">
      <div>
        <h1 className="font-display text-[26px] leading-tight text-[var(--text)]">More</h1>
        <span className="text-[13px] text-[var(--text-muted)]">
          {displayName ? `${displayName} · ` : ''}Journal, charity, quotes &amp; settings
        </span>
      </div>

      <section className="card divide-y divide-[var(--border)] overflow-hidden">
        <button
          type="button"
          onClick={() => onNavigate('reflect')}
          className="flex min-h-[64px] w-full items-center justify-between px-4 py-3 text-left transition hover:bg-[var(--accent-soft)]/50"
        >
          <div className="flex items-center gap-3.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-[var(--accent-soft)] text-[var(--accent)]">
              <Sparkles className="h-5 w-5" />
            </span>
            <div>
              <div className="font-display text-[19px] leading-tight text-[var(--text)]">Reflect</div>
              <div className="text-[12px] text-[var(--text-muted)]">Gratitude, what I learned today, dua &amp; intention</div>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 text-[var(--text-muted)]" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('sadqah')}
          className="flex min-h-[64px] w-full items-center justify-between px-4 py-3 text-left transition hover:bg-[var(--accent-soft)]/50"
        >
          <div className="flex items-center gap-3.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-[var(--gold-soft)] text-[var(--gold)]">
              <HandHeart className="h-5 w-5" />
            </span>
            <div>
              <div className="font-display text-[19px] leading-tight text-[var(--text)]">Sadqah</div>
              <div className="text-[12px] text-[var(--text-muted)]">{sadqahPendingLabel}</div>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 text-[var(--text-muted)]" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('duas')}
          className="flex min-h-[64px] w-full items-center justify-between px-4 py-3 text-left transition hover:bg-[var(--accent-soft)]/50"
        >
          <div className="flex items-center gap-3.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-[var(--gold-soft)] text-[var(--gold)]">
              <HeartHandshake className="h-5 w-5" />
            </span>
            <div>
              <div className="font-display text-[19px] leading-tight text-[var(--text)]">
                <span>Dua&apos;s</span>
                {unreadDuas > 0 && (
                  <span
                    className="ml-2 rounded-full px-2 py-0.5 font-sans text-[10px] font-bold"
                    style={{ backgroundColor: 'var(--gold)', color: '#0F1612' }}
                  >
                    {unreadDuas} new
                  </span>
                )}
              </div>
              <div className="text-[12px] text-[var(--text-muted)]">
                Shared text, photos &amp; videos · say Ameen
              </div>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 text-[var(--text-muted)]" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('quotes')}
          className="flex min-h-[64px] w-full items-center justify-between px-4 py-3 text-left transition hover:bg-[var(--accent-soft)]/50"
        >
          <div className="flex items-center gap-3.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-[var(--accent-soft)] text-[var(--accent)]">
              <Quote className="h-5 w-5" />
            </span>
            <div>
              <div className="font-display text-[19px] leading-tight text-[var(--text)]">
                <span>Quran Quotes</span>
                {unreadQuotes > 0 && (
                  <span
                    className="ml-2 rounded-full px-2 py-0.5 font-sans text-[10px] font-bold"
                    style={{ backgroundColor: 'var(--gold)', color: '#0F1612' }}
                  >
                    {unreadQuotes} new
                  </span>
                )}
              </div>
              <div className="text-[12px] text-[var(--text-muted)]">54+ favorite ayahs &amp; reminders</div>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 text-[var(--text-muted)]" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('tasbih')}
          className="flex min-h-[64px] w-full items-center justify-between px-4 py-3 text-left transition hover:bg-[var(--accent-soft)]/50"
        >
          <div className="flex items-center gap-3.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-[var(--gold-soft)] text-[var(--gold)]">
              <CircleDot className="h-5 w-5" />
            </span>
            <div>
              <div className="font-display text-[19px] leading-tight text-[var(--text)]">Tasbih</div>
              <div className="text-[12px] text-[var(--text-muted)]">Digital dhikr counter with vibration</div>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 text-[var(--text-muted)]" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('settings')}
          className="flex min-h-[64px] w-full items-center justify-between px-4 py-3 text-left transition hover:bg-[var(--accent-soft)]/50"
        >
          <div className="flex items-center gap-3.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-[var(--accent-soft)] text-[var(--accent)]">
              <Settings className="h-5 w-5" />
            </span>
            <div>
              <div className="font-display text-[19px] leading-tight text-[var(--text)]">Settings</div>
              <div className="text-[12px] text-[var(--text-muted)]">Theme, Hijri, backup &amp; switch profile</div>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 text-[var(--text-muted)]" />
        </button>
      </section>

      {/* Customizable Notifications entry */}
      <button
        type="button"
        onClick={() => onNavigate('notifications')}
        className="card flex w-full items-center justify-between gap-3 p-4 text-left transition hover:border-[var(--accent)]"
      >
        <div className="flex items-start gap-3">
          <Bell className="mt-0.5 h-5 w-5 text-[var(--gold)]" />
          <div>
            <h2 className="font-display text-[19px] leading-tight text-[var(--text)]">
              Notifications
            </h2>
            <p className="mt-0.5 text-[12px] text-[var(--text-muted)]">{notifSummary}</p>
          </div>
        </div>
        <ChevronRight className="h-4 w-4 text-[var(--text-muted)]" />
      </button>

      {/* Free Tier Media Storage Meter */}
      <section className="card p-4">
        <div className="flex items-center gap-2 text-[14px] font-semibold text-[var(--text)]">
          <HardDrive className="h-4 w-4 text-[var(--accent)]" />
          <span>Chat media storage</span>
        </div>
        <div className="mt-2 flex items-center justify-between text-[12px] text-[var(--text-muted)]">
          <span className="tabular-nums">{formatBytes(totalStorageBytes)} used</span>
          <span>1 GB free tier</span>
        </div>
        <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[var(--border)]">
          <div
            className="h-full rounded-full transition-all"
            style={{ width: `${Math.max(1, usedPercent)}%`, backgroundColor: 'var(--accent)' }}
          />
        </div>
        <p className="mt-2 text-[12px] text-[var(--text-muted)]">
          Limits: Photos 5 MB (kept permanently) · Chat videos up to 250 MB (auto-cleared after download) · Voice notes 5 MB (kept permanently).
        </p>
      </section>
    </div>
  );
};

import React from 'react';
import { ExternalLink, Film, Instagram, Link2 } from 'lucide-react';

interface RichMessageTextProps {
  text: string;
  isMine: boolean;
}

const URL_REGEX = /(https?:\/\/[^\s<>()]+|www\.[^\s<>()]+)/gi;

interface ParsedLink {
  url: string;
  displayUrl: string;
  isInstagram: boolean;
  igKind?: 'Reel' | 'Post' | 'Story' | 'Profile';
  igSubtitle?: string;
  host: string;
}

function normalizeUrl(raw: string): string {
  const cleaned = raw.replace(/[.,!?;:'"]+$/g, '');
  return cleaned.startsWith('http') ? cleaned : `https://${cleaned}`;
}

function parseLink(raw: string): ParsedLink | null {
  try {
    const href = normalizeUrl(raw);
    const u = new URL(href);
    const host = u.hostname.replace(/^www\./i, '').toLowerCase();
    const isInstagram = host === 'instagram.com' || host.endsWith('.instagram.com');

    if (isInstagram) {
      const segs = u.pathname.split('/').filter(Boolean);
      let igKind: ParsedLink['igKind'] = 'Post';
      let igSubtitle = 'Tap to open in Instagram';
      if (segs[0] === 'reel' || segs[0] === 'reels') {
        igKind = 'Reel';
        igSubtitle = 'Shared Instagram Reel';
      } else if (segs[0] === 'p') {
        igKind = 'Post';
        igSubtitle = 'Shared Instagram Post';
      } else if (segs[0] === 'stories') {
        igKind = 'Story';
        igSubtitle = segs[1] ? `@${segs[1]} · Story` : 'Instagram Story';
      } else if (segs[0]) {
        igKind = 'Profile';
        igSubtitle = `@${segs[0]}`;
      }
      return { url: href, displayUrl: raw, isInstagram: true, igKind, igSubtitle, host };
    }

    return { url: href, displayUrl: raw, isInstagram: false, host };
  } catch {
    return null;
  }
}

export const RichMessageText: React.FC<RichMessageTextProps> = ({ text, isMine }) => {
  const parts: React.ReactNode[] = [];
  const cards: ParsedLink[] = [];
  let lastIndex = 0;

  for (const match of text.matchAll(URL_REGEX)) {
    const idx = match.index ?? 0;
    const rawMatched = match[0];
    if (idx > lastIndex) {
      parts.push(text.slice(lastIndex, idx));
    }

    const parsed = parseLink(rawMatched);
    if (parsed) {
      const trailingPunct = rawMatched.slice(
        rawMatched.replace(/[.,!?;:'"]+$/g, '').length
      );
      parts.push(
        <a
          key={`lnk-${idx}`}
          href={parsed.url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="inline-flex items-baseline gap-0.5 break-all font-semibold underline decoration-1 underline-offset-2 transition hover:opacity-80"
          style={{
            color: isMine ? 'var(--accent-contrast)' : 'var(--gold)',
          }}
        >
          {rawMatched.replace(/[.,!?;:'"]+$/g, '')}
        </a>
      );
      if (trailingPunct) parts.push(trailingPunct);

      if (!cards.some((c) => c.url === parsed.url)) {
        cards.push(parsed);
      }
    } else {
      parts.push(rawMatched);
    }

    lastIndex = idx + rawMatched.length;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  const igCard = cards.find((c) => c.isInstagram);
  const firstGeneric = !igCard ? cards[0] : undefined;

  return (
    <div className="space-y-2">
      <p className="whitespace-pre-wrap break-words">{parts}</p>

      {/* Rich Instagram Reel / Post / Profile Card (1-tap opens Instagram app directly!) */}
      {igCard && (
        <a
          href={igCard.url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="flex items-center gap-3 overflow-hidden rounded-[14px] border p-2.5 text-left no-underline transition hover:scale-[1.01]"
          style={{
            background: isMine
              ? 'rgba(15, 22, 18, 0.28)'
              : 'linear-gradient(135deg, rgba(131,58,180,0.14), rgba(253,29,29,0.12), rgba(252,176,69,0.14))',
            borderColor: isMine ? 'rgba(255,255,255,0.22)' : 'rgba(225,48,108,0.4)',
            color: isMine ? 'var(--accent-contrast)' : 'var(--text)',
          }}
        >
          <span
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] text-white shadow"
            style={{
              background:
                'linear-gradient(135deg, #F58529 0%, #DD2A7B 45%, #8134AF 78%, #515BD4 100%)',
            }}
          >
            {igCard.igKind === 'Reel' ? (
              <Film className="h-5 w-5" />
            ) : (
              <Instagram className="h-5 w-5" />
            )}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider opacity-90">
              <span>Instagram · {igCard.igKind}</span>
            </div>
            <div className="truncate text-[12.5px] font-semibold">{igCard.igSubtitle}</div>
            <div className="text-[10.5px] opacity-75">Tap to watch in Instagram app</div>
          </div>
          <ExternalLink className="h-4 w-4 shrink-0 opacity-75" />
        </a>
      )}

      {/* Clean generic link preview chip */}
      {firstGeneric && cards.length > 0 && (
        <a
          href={firstGeneric.url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="flex items-center gap-2 rounded-[12px] border px-2.5 py-1.5 text-[12px] no-underline transition hover:opacity-85"
          style={{
            backgroundColor: isMine ? 'rgba(15, 22, 18, 0.2)' : 'var(--bg)',
            borderColor: isMine ? 'rgba(255,255,255,0.2)' : 'var(--border)',
            color: isMine ? 'var(--accent-contrast)' : 'var(--text)',
          }}
        >
          <Link2 className="h-3.5 w-3.5 shrink-0 opacity-80" />
          <span className="min-w-0 flex-1 truncate font-semibold">{firstGeneric.host}</span>
          <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-75" />
        </a>
      )}
    </div>
  );
};

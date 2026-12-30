import React, { useEffect } from 'react';
import {
  Bookmark,
  Copy,
  Pencil,
  Pin,
  PinOff,
  Plus,
  Reply,
  Trash2,
} from 'lucide-react';
import type { ChatMessage } from '../types';
import { INSTAGRAM_QUICK_REACTIONS } from '../lib/emojiCatalog';

interface MessageActionSheetProps {
  msg: ChatMessage | null;
  isMine: boolean;
  isStarred: boolean;
  senderLabel: string;
  preview: string;
  onReact: (emoji: string) => void;
  onOpenFullEmojiReact: () => void;
  onReply: () => void;
  onCopy: () => void;
  onTogglePin: () => void;
  onToggleStar: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onClose: () => void;
}

export const MessageActionSheet: React.FC<MessageActionSheetProps> = ({
  msg,
  isMine,
  isStarred,
  senderLabel,
  preview,
  onReact,
  onOpenFullEmojiReact,
  onReply,
  onCopy,
  onTogglePin,
  onToggleStar,
  onEdit,
  onDelete,
  onClose,
}) => {
  useEffect(() => {
    if (!msg) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [msg, onClose]);

  if (!msg) return null;

  const canEdit = isMine && (msg.kind === 'text' || msg.kind === 'question');
  const canCopy = Boolean(msg.body?.trim());

  const actions: Array<{
    key: string;
    label: string;
    icon: React.ReactNode;
    onClick: () => void;
    danger?: boolean;
  }> = [
    {
      key: 'reply',
      label: 'Reply',
      icon: <Reply className="h-4 w-4 text-[var(--accent)]" />,
      onClick: onReply,
    },
    ...(canCopy
      ? [
          {
            key: 'copy',
            label: 'Copy text',
            icon: <Copy className="h-4 w-4 text-[var(--text-muted)]" />,
            onClick: onCopy,
          },
        ]
      : []),
    {
      key: 'pin',
      label: msg.is_pinned ? 'Unpin message' : 'Pin message',
      icon: msg.is_pinned ? (
        <PinOff className="h-4 w-4 text-[var(--gold)]" />
      ) : (
        <Pin className="h-4 w-4 text-[var(--gold)]" />
      ),
      onClick: onTogglePin,
    },
    {
      key: 'star',
      label: isStarred ? 'Remove from Saved' : 'Save message',
      icon: (
        <Bookmark
          className="h-4 w-4 text-[var(--gold)]"
          fill={isStarred ? 'currentColor' : 'none'}
        />
      ),
      onClick: onToggleStar,
    },
    ...(canEdit
      ? [
          {
            key: 'edit',
            label: 'Edit message',
            icon: <Pencil className="h-4 w-4 text-[var(--accent)]" />,
            onClick: onEdit,
          },
        ]
      : []),
    ...(isMine
      ? [
          {
            key: 'delete',
            label: 'Delete message',
            icon: <Trash2 className="h-4 w-4" />,
            onClick: onDelete,
            danger: true,
          },
        ]
      : []),
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Message actions"
      onClick={onClose}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/55 p-5 backdrop-blur-[5px] animate-[fadeIn_160ms_ease-out]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[330px] space-y-2.5 animate-[scaleIn_180ms_cubic-bezier(0.2,0.9,0.3,1.1)]"
      >
        {/* Floating Instagram-style Quick Reaction Pill */}
        <div className="mx-auto flex w-fit items-center gap-0.5 rounded-full border border-white/15 bg-[#1B2821]/95 px-2.5 py-1.5 shadow-2xl">
          {INSTAGRAM_QUICK_REACTIONS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => {
                onReact(emoji);
                onClose();
              }}
              className="flex h-10 w-10 items-center justify-center rounded-full text-[22px] transition hover:scale-125 hover:bg-white/10 active:scale-95"
            >
              {emoji}
            </button>
          ))}
          <button
            type="button"
            aria-label="More reactions"
            onClick={() => {
              onClose();
              onOpenFullEmojiReact();
            }}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>

        {/* Selected Message Preview */}
        <div className="rounded-[16px] border border-[var(--border)] bg-[var(--surface)]/95 px-3.5 py-2.5 shadow-xl">
          <div className="text-[11px] font-bold text-[var(--gold)]">{senderLabel}</div>
          <div className="mt-0.5 line-clamp-2 text-[13px] text-[var(--text)]">{preview}</div>
        </div>

        {/* Stylish Action Menu */}
        <div className="overflow-hidden rounded-[20px] border border-[var(--border)] bg-[var(--surface)]/98 shadow-2xl divide-y divide-[var(--border)]">
          {actions.map((act) => (
            <button
              key={act.key}
              type="button"
              onClick={() => {
                onClose();
                act.onClick();
              }}
              className="flex w-full items-center gap-3 px-4 py-3 text-left text-[14px] font-semibold transition hover:bg-[var(--accent-soft)]/60 active:bg-[var(--accent-soft)]"
              style={{ color: act.danger ? 'var(--danger)' : 'var(--text)' }}
            >
              {act.icon}
              <span>{act.label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

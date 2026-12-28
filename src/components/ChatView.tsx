import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCheck,
  ChevronLeft,
  Download,
  HelpCircle,
  Image as ImageIcon,
  Loader2,
  Mic,
  Paperclip,
  Plus,
  Reply,
  Search,
  Send,
  Smile,
  SmilePlus,
  Square,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import type { ChatKind, ChatMessage } from '../types';
import { formatBytes } from '../lib/media';
import {
  ALL_STICKERS,
  EMOJI_CATEGORIES,
  INSTAGRAM_QUICK_REACTIONS,
  STICKER_PACKS,
  type ChatSticker,
} from '../lib/emojiCatalog';
import { VoiceNotePlayer } from './VoiceNotePlayer';
import { RelayVideoCard } from './RelayVideoCard';
import { ConfirmModal } from './ConfirmModal';

interface ChatViewProps {
  currentUserId?: string;
  currentSenderName: string;
  partnerNickname?: string | null;
  partnerAvatarUrl?: string | null;
  messages: ChatMessage[];
  hasMoreOlder: boolean;
  loadingOlder: boolean;
  onLoadOlder: () => void;
  onGoBack: () => void;
  mediaUrls: Record<string, string>;
  uploading: boolean;
  uploadProgress?: number | null;
  partnerStatus: { online: boolean; name: string; typing: boolean; recording: boolean };
  onTypingChange: (isTyping: boolean) => void;
  onRecordingChange: (isRecording: boolean) => void;
  onSendText: (
    body: string,
    kind?: Extract<ChatKind, 'text' | 'question' | 'sticker'>,
    replyToId?: string | null
  ) => Promise<string | null>;
  onSendMedia: (
    file: File | Blob,
    kind: 'photo' | 'video' | 'voice',
    caption?: string,
    durationSec?: number
  ) => Promise<string | null>;
  onVideoRelayPurged: (msgId: string) => void;
  onToggleReaction: (msg: ChatMessage, emoji: string) => Promise<void>;
  onDeleteMessage: (msg: ChatMessage) => Promise<void>;
}

function formatMsgTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString('en-IN', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return '';
  }
}

function previewSnippet(msg: ChatMessage): string {
  if (msg.body) return msg.body;
  if (msg.kind === 'photo') return 'Photo';
  if (msg.kind === 'video') return 'Video';
  if (msg.kind === 'voice') return `Voice note${msg.duration_sec ? ` (${msg.duration_sec}s)` : ''}`;
  return 'Message';
}

export const ChatView: React.FC<ChatViewProps> = ({
  currentUserId,
  currentSenderName,
  partnerNickname,
  partnerAvatarUrl,
  messages,
  hasMoreOlder,
  loadingOlder,
  onLoadOlder,
  onGoBack,
  mediaUrls,
  uploading,
  uploadProgress = null,
  partnerStatus,
  onTypingChange,
  onRecordingChange,
  onSendText,
  onSendMedia,
  onVideoRelayPurged,
  onToggleReaction,
  onDeleteMessage,
}) => {
  const [filter, setFilter] = useState<'all' | 'questions' | 'media'>('all');
  const [text, setText] = useState('');
  const [isQuestionMode, setIsQuestionMode] = useState(false);
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [pickerTab, setPickerTab] = useState<'emoji' | 'sticker'>('emoji');
  const [emojiCategory, setEmojiCategory] = useState<string>('smileys');
  const [emojiSearch, setEmojiSearch] = useState<string>('');
  const [stickerPack, setStickerPack] = useState<ChatSticker['pack']>('islamic');
  const [customStickerText, setCustomStickerText] = useState<string>('');
  const [reactingMsgId, setReactingMsgId] = useState<string | null>(null);
  const [reactionPickerForMsg, setReactionPickerForMsg] = useState<ChatMessage | null>(null);
  const [replyingTo, setReplyingTo] = useState<ChatMessage | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ChatMessage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  // Swipe-left to reply state
  const [swipingId, setSwipingId] = useState<string | null>(null);
  const [swipeOffset, setSwipeOffset] = useState<number>(0);
  const touchStartXRef = useRef<number>(0);
  const touchStartYRef = useRef<number>(0);

  // Voice recording state
  const [recording, setRecording] = useState(false);
  const [recordSec, setRecordSec] = useState(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const cancelledRef = useRef(false);

  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const attachMenuRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const stickToBottomRef = useRef<boolean>(true);

  const messageById = useMemo(() => {
    const map = new Map<string, ChatMessage>();
    for (const m of messages) map.set(m.id, m);
    return map;
  }, [messages]);

  const visibleMessages = useMemo(() => {
    if (filter === 'questions') return messages.filter((m) => m.kind === 'question');
    if (filter === 'media') {
      return messages.filter((m) => m.kind === 'photo' || m.kind === 'video' || m.kind === 'voice');
    }
    return messages;
  }, [filter, messages]);

  // Keep newest messages cleanly visible above the composer whenever messages arrive
  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [visibleMessages.length]);

  // WhatsApp-style auto-pin to bottom whenever keyboard opens/closes or list resizes
  useEffect(() => {
    const el = listRef.current;
    if (!el) return;

    const onScroll = () => {
      const dist = el.scrollHeight - el.scrollTop - el.clientHeight;
      stickToBottomRef.current = dist < 160;
    };
    el.addEventListener('scroll', onScroll, { passive: true });

    let prevHeight = el.clientHeight;
    const ro = new ResizeObserver(() => {
      const nextHeight = el.clientHeight;
      if (nextHeight !== prevHeight) {
        prevHeight = nextHeight;
        if (stickToBottomRef.current || document.activeElement === inputRef.current) {
          el.scrollTop = el.scrollHeight;
        }
      }
    });
    ro.observe(el);

    return () => {
      el.removeEventListener('scroll', onScroll);
      ro.disconnect();
    };
  }, []);

  // Close attach menu when tapping outside
  useEffect(() => {
    if (!showAttachMenu) return;
    const onOutside = (e: MouseEvent) => {
      if (attachMenuRef.current && !attachMenuRef.current.contains(e.target as Node)) {
        setShowAttachMenu(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [showAttachMenu]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        cancelledRef.current = true;
        recorderRef.current.stop();
      }
    };
  }, []);

  const triggerReply = (msg: ChatMessage) => {
    setReplyingTo(msg);
    window.setTimeout(() => inputRef.current?.focus(), 60);
  };

  const handleTouchStart = (msgId: string, e: React.TouchEvent) => {
    touchStartXRef.current = e.touches[0].clientX;
    touchStartYRef.current = e.touches[0].clientY;
    setSwipingId(msgId);
    setSwipeOffset(0);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!swipingId) return;
    const dx = e.touches[0].clientX - touchStartXRef.current;
    const dy = Math.abs(e.touches[0].clientY - touchStartYRef.current);
    if (dy > 36) return;
    if (dx < 0) {
      setSwipeOffset(Math.max(-68, dx));
    }
  };

  const handleTouchEnd = (msg: ChatMessage) => {
    if (swipeOffset <= -48) {
      if ('vibrate' in navigator) navigator.vibrate(15);
      triggerReply(msg);
    }
    setSwipingId(null);
    setSwipeOffset(0);
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    setError(null);
    const body = text;
    const replyId = replyingTo?.id ?? null;
    setText('');
    setReplyingTo(null);
    onTypingChange(false);
    const err = await onSendText(body, isQuestionMode ? 'question' : 'text', replyId);
    if (err) setError(err);
    else setIsQuestionMode(false);
  };

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>, kind: 'photo' | 'video') => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);
    const err = await onSendMedia(file, kind, text);
    if (err) setError(err);
    else setText('');
  };

  const startVoiceRecord = async () => {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('Voice recording is not supported in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferredMime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/mp4')
        ? 'audio/mp4'
        : '';
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      cancelledRef.current = false;
      const startTs = Date.now();

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        if (timerRef.current) window.clearInterval(timerRef.current);
        setRecording(false);
        onRecordingChange(false);
        const dur = Math.max(1, Math.round((Date.now() - startTs) / 1000));
        setRecordSec(0);
        if (cancelledRef.current || chunksRef.current.length === 0) return;
        const mime = recorder.mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: mime });
        void onSendMedia(blob, 'voice', '', dur).then((err) => {
          if (err) setError(err);
        });
      };

      recorder.start();
      recorderRef.current = recorder;
      setRecording(true);
      onRecordingChange(true);
      setRecordSec(0);
      timerRef.current = window.setInterval(() => setRecordSec((s) => s + 1), 1000);
    } catch {
      setError('Microphone permission denied.');
    }
  };

  const stopVoiceRecord = (cancel: boolean) => {
    cancelledRef.current = cancel;
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-[var(--bg)]">
      {/* Custom themed Delete Confirmation Popup */}
      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete this message?"
        description={
          deleteTarget?.media_path
            ? 'This message and its media file will be permanently deleted.'
            : 'This will remove the message for both of you.'
        }
        confirmLabel="Delete"
        danger
        onConfirm={() => {
          const target = deleteTarget;
          setDeleteTarget(null);
          if (target) void onDeleteMessage(target);
        }}
        onCancel={() => setDeleteTarget(null)}
      />

      {/* Fullscreen Photo Lightbox */}
      {lightboxUrl && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxUrl(null)}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/90 p-4"
        >
          <div className="mb-3 flex w-full max-w-[430px] items-center justify-end gap-2">
            <a
              href={lightboxUrl}
              download="shared-photo"
              onClick={(e) => e.stopPropagation()}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-2 text-[13px] font-semibold text-white hover:bg-white/25"
            >
              <Download className="h-4 w-4" />
              Save
            </a>
            <button
              type="button"
              onClick={() => setLightboxUrl(null)}
              aria-label="Close photo"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <img
            src={lightboxUrl}
            alt="Full size preview"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[82dvh] max-w-full rounded-[16px] object-contain"
          />
        </div>
      )}

      {/* Compact WhatsApp-style Single Sticky Top Bar (zero double scroll, stays above keyboard!) */}
      {(() => {
        const displayPartner = partnerNickname?.trim() || partnerStatus.name || 'Partner';
        return (
          <div className="shrink-0 border-b border-[var(--border)] bg-[var(--surface)] px-2.5 pt-[max(0.65rem,env(safe-area-inset-top))] pb-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={onGoBack}
                  aria-label="Back to Today"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--accent-soft)] hover:text-[var(--text)]"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                {/* WhatsApp-style Partner DP with overlapping live status dot */}
                <button
                  type="button"
                  onClick={() => partnerAvatarUrl && setLightboxUrl(partnerAvatarUrl)}
                  aria-label={`${displayPartner} profile photo`}
                  className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--accent-soft)] text-[14px] font-semibold text-[var(--accent)]"
                >
                  {partnerAvatarUrl ? (
                    <img
                      src={partnerAvatarUrl}
                      alt={displayPartner}
                      className="h-full w-full rounded-full object-cover"
                    />
                  ) : (
                    <span>{displayPartner[0]?.toUpperCase() || 'P'}</span>
                  )}
                  <span
                    className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-[var(--surface)] ${
                      partnerStatus.online
                        ? partnerStatus.recording
                          ? 'bg-red-500 animate-pulse'
                          : 'bg-emerald-500'
                        : 'bg-rose-400'
                    }`}
                    aria-hidden="true"
                  />
                </button>
                <div className="min-w-0">
                  <div className="truncate font-display text-[16.5px] leading-tight text-[var(--text)]">
                    {displayPartner}
                  </div>
                  <div className="text-[11px] leading-tight">
                    {partnerStatus.online ? (
                      partnerStatus.recording ? (
                        <span className="font-semibold text-red-500">recording audio…</span>
                      ) : partnerStatus.typing ? (
                        <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                          typing…
                        </span>
                      ) : (
                        <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                          online
                        </span>
                      )
                    ) : (
                      <span className="text-[var(--text-muted)]">offline</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Compact filter chips right in the header */}
              <div className="flex shrink-0 gap-1">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'questions', label: 'Qs' },
                    { id: 'media', label: 'Media' },
                  ] as const
                ).map((f) => {
                  const active = filter === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setFilter(f.id)}
                      className="rounded-full border px-2.5 py-1 text-[11.5px] font-semibold transition"
                      style={
                        active
                          ? {
                              backgroundColor: 'var(--accent)',
                              borderColor: 'var(--accent)',
                              color: 'var(--accent-contrast)',
                            }
                          : {
                              backgroundColor: 'var(--bg)',
                              borderColor: 'var(--border)',
                              color: 'var(--text-muted)',
                            }
                      }
                    >
                      {f.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Single Inner Scrollable Messages List (ZERO outer scroll!) */}
      <div
        ref={listRef}
        className="flex-1 min-h-0 space-y-2.5 overflow-x-hidden overflow-y-auto px-3.5 py-2.5"
      >
        {hasMoreOlder && filter === 'all' && (
          <div className="flex justify-center pb-1">
            <button
              type="button"
              disabled={loadingOlder}
              onClick={onLoadOlder}
              className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5 py-1 text-[11.5px] font-semibold text-[var(--accent)]"
            >
              {loadingOlder ? 'Loading older…' : 'Load older messages'}
            </button>
          </div>
        )}
        {visibleMessages.length === 0 ? (
          <div className="card p-6 text-center text-[14px] text-[var(--text-muted)]">
            {filter === 'questions'
              ? 'No Deen questions asked yet. Tap "Ask a Question" below to send one.'
              : filter === 'media'
              ? 'No photos, videos, or voice notes shared yet.'
              : 'No messages yet. Say Assalamu Alaikum, ask a question, or send a voice note.'}
          </div>
        ) : (
          visibleMessages.map((msg) => {
            const isMine =
              (currentUserId && msg.sender_id === currentUserId) ||
              (!msg.sender_id && msg.sender_name === currentSenderName);
            const url = msg.media_path ? mediaUrls[msg.media_path] : undefined;
            const repliedMsg = msg.reply_to_id ? messageById.get(msg.reply_to_id) : undefined;
            const offset = swipingId === msg.id ? swipeOffset : 0;

            return (
              <div
                key={msg.id}
                id={`msg-${msg.id}`}
                onTouchStart={(e) => handleTouchStart(msg.id, e)}
                onTouchMove={handleTouchMove}
                onTouchEnd={() => handleTouchEnd(msg)}
                className={`relative flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
              >
                {/* Swipe reply indicator */}
                {swipingId === msg.id && offset < -12 && (
                  <div
                    className="pointer-events-none absolute right-1 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent)] transition-opacity"
                    style={{ opacity: Math.min(1, Math.abs(offset) / 48) }}
                  >
                    <Reply className="h-4 w-4" />
                  </div>
                )}

                <div
                  className="max-w-[88%] rounded-[20px] px-3 py-2.5 text-[14px] leading-relaxed transition-transform duration-150"
                  style={{
                    transform: offset ? `translateX(${offset}px)` : undefined,
                    ...(msg.kind === 'question'
                      ? isMine
                        ? {
                            backgroundColor: 'var(--night)',
                            border: '1px solid var(--gold)',
                            color: 'var(--night-text)',
                          }
                        : {
                            backgroundColor: 'var(--gold-soft)',
                            border: '1px solid var(--gold)',
                            color: 'var(--text)',
                          }
                      : isMine
                      ? {
                          backgroundColor: 'var(--accent)',
                          color: 'var(--accent-contrast)',
                        }
                      : {
                          backgroundColor: 'var(--surface)',
                          border: '1px solid var(--border)',
                          color: 'var(--text)',
                        }),
                  }}
                >
                  <div className="mb-1.5 flex items-center justify-between gap-3 px-0.5">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-semibold opacity-85">
                        {!isMine && partnerNickname?.trim() ? partnerNickname.trim() : msg.sender_name}
                      </span>
                      {msg.kind === 'question' && (
                        <span
                          className="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide"
                          style={{ backgroundColor: 'var(--gold)', color: '#0F1612' }}
                        >
                          Question
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        aria-label="React to message"
                        onClick={() =>
                          setReactingMsgId((prev) => (prev === msg.id ? null : msg.id))
                        }
                        className="opacity-65 transition hover:opacity-100"
                      >
                        <SmilePlus className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label="Reply to message"
                        onClick={() => triggerReply(msg)}
                        className="opacity-65 transition hover:opacity-100"
                      >
                        <Reply className="h-3.5 w-3.5" />
                      </button>
                      {isMine && (
                        <button
                          type="button"
                          aria-label="Delete message"
                          onClick={() => setDeleteTarget(msg)}
                          className="opacity-65 transition hover:opacity-100"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Quoted Reply inside Bubble */}
                  {repliedMsg && (
                    <button
                      type="button"
                      onClick={() =>
                        document
                          .getElementById(`msg-${repliedMsg.id}`)
                          ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
                      }
                      className="mb-2 block w-full rounded-[10px] border-l-2 px-2.5 py-1.5 text-left text-[12px]"
                      style={{
                        borderColor: 'var(--gold)',
                        backgroundColor: isMine ? 'rgba(15, 22, 18, 0.16)' : 'var(--bg)',
                      }}
                    >
                      <div className="font-semibold opacity-90">{repliedMsg.sender_name}</div>
                      <div className="truncate opacity-80">{previewSnippet(repliedMsg)}</div>
                    </button>
                  )}

                  {/* Photo Card */}
                  {msg.kind === 'photo' && (
                    <div className="mb-1.5 overflow-hidden rounded-[14px] bg-black/15">
                      {url ? (
                        <div>
                          <button
                            type="button"
                            onClick={() => setLightboxUrl(url)}
                            className="block w-full"
                            aria-label="View photo full screen"
                          >
                            <img
                              src={url}
                              alt={msg.body || 'Shared photo'}
                              className="max-h-[280px] w-full object-cover"
                            />
                          </button>
                          <div className="flex items-center justify-between bg-black/45 px-2.5 py-1.5 text-[11px] text-white backdrop-blur-sm">
                            <span className="tabular-nums">
                              Photo{msg.media_size ? ` · ${formatBytes(msg.media_size)}` : ''}
                            </span>
                            <a
                              href={url}
                              download="shared-photo"
                              className="inline-flex items-center gap-1 font-semibold hover:underline"
                            >
                              <Download className="h-3 w-3" />
                              Save
                            </a>
                          </div>
                        </div>
                      ) : (
                        <div className="px-6 py-8 text-center text-[12px] opacity-75">
                          Loading photo…
                        </div>
                      )}
                    </div>
                  )}

                  {/* Video Card (temporary chunked relay for new videos, legacy direct player for older videos) */}
                  {msg.kind === 'video' &&
                    (msg.video_relay ? (
                      <RelayVideoCard
                        msg={msg}
                        isMine={isMine}
                        thumbUrl={
                          (msg.video_relay.thumbPath && mediaUrls[msg.video_relay.thumbPath]) ||
                          url
                        }
                        onPurgedLocally={onVideoRelayPurged}
                      />
                    ) : (
                      <div className="mb-1.5 overflow-hidden rounded-[14px] border border-black/15 bg-black">
                        {url ? (
                          <>
                            <video
                              src={url}
                              controls
                              playsInline
                              preload="metadata"
                              className="max-h-[280px] w-full bg-black"
                            />
                            <div className="flex items-center justify-between bg-[var(--night)] px-3 py-1.5 text-[11px] text-[var(--night-text)]">
                              <span className="tabular-nums">
                                Video{msg.media_size ? ` · ${formatBytes(msg.media_size)}` : ''}
                              </span>
                              <a
                                href={url}
                                download="shared-video"
                                className="inline-flex items-center gap-1 font-semibold text-[var(--gold)] hover:underline"
                              >
                                <Download className="h-3 w-3" />
                                Save
                              </a>
                            </div>
                          </>
                        ) : (
                          <div className="px-6 py-8 text-center text-[12px] text-white/75">
                            Loading video…
                          </div>
                        )}
                      </div>
                    ))}

                  {/* Custom Voice Note Player */}
                  {msg.kind === 'voice' && (
                    <div className="my-0.5">
                      {url ? (
                        <VoiceNotePlayer
                          src={url}
                          durationSec={msg.duration_sec}
                          fileSize={msg.media_size}
                          isMine={isMine}
                        />
                      ) : (
                        <div className="px-3 py-2 text-[12px] opacity-75">
                          Loading voice note…
                        </div>
                      )}
                    </div>
                  )}

                  {msg.kind === 'sticker' ? (
                    (() => {
                      const st = ALL_STICKERS.find((s) => s.label === msg.body);
                      return (
                        <div
                          className="my-1 rounded-[16px] border px-4 py-3 text-center shadow-inner"
                          style={{
                            background: st?.bg ?? 'linear-gradient(135deg,#1b3024,#111d16)',
                            borderColor: st?.border ?? 'rgba(217,180,95,0.55)',
                            color: st?.text ?? '#eee9db',
                          }}
                        >
                          <div className="text-[26px] leading-none">{st?.emoji ?? '✨'}</div>
                          {st?.arabic && (
                            <div
                              dir="rtl"
                              className="mt-1 text-[21px] leading-relaxed"
                              style={{ fontFamily: 'Amiri, Georgia, serif', color: st.subText }}
                            >
                              {st.arabic}
                            </div>
                          )}
                          <div className="mt-1 text-[12.5px] font-semibold tracking-wide">
                            {msg.body}
                          </div>
                        </div>
                      );
                    })()
                  ) : (
                    msg.body && (
                      <p className="mt-1 whitespace-pre-wrap break-words px-0.5">{msg.body}</p>
                    )
                  )}
                </div>

                {/* Instagram-style Reaction Bar + "+" for ANY emoji */}
                {reactingMsgId === msg.id && (
                  <div className="mt-1 inline-flex items-center gap-0.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2 py-1 shadow-md">
                    {INSTAGRAM_QUICK_REACTIONS.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => {
                          void onToggleReaction(msg, emoji);
                          setReactingMsgId(null);
                        }}
                        className="flex h-8 w-8 items-center justify-center rounded-full text-[18px] transition hover:scale-125 hover:bg-[var(--accent-soft)]"
                      >
                        {emoji}
                      </button>
                    ))}
                    <button
                      type="button"
                      aria-label="Choose any emoji reaction"
                      onClick={() => {
                        setReactingMsgId(null);
                        setReactionPickerForMsg(msg);
                        setEmojiSearch('');
                        setPickerTab('emoji');
                        setShowEmojiPicker(true);
                      }}
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--bg)] text-[var(--text-muted)] transition hover:bg-[var(--accent-soft)] hover:text-[var(--text)]"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                )}

                {/* Reaction Badges */}
                {msg.reactions && Object.keys(msg.reactions).length > 0 && (
                  <div className="mt-1 flex flex-wrap gap-1 px-0.5">
                    {Object.entries(msg.reactions).map(([emoji, users]) => {
                      if (!users || users.length === 0) return null;
                      const actorId = currentUserId ?? currentSenderName;
                      const mine = users.includes(actorId);
                      return (
                        <button
                          key={emoji}
                          type="button"
                          onClick={() => void onToggleReaction(msg, emoji)}
                          className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11.5px] font-semibold tabular-nums transition"
                          style={
                            mine
                              ? {
                                  borderColor: 'var(--gold)',
                                  backgroundColor: 'var(--gold-soft)',
                                  color: 'var(--text)',
                                }
                              : {
                                  borderColor: 'var(--border)',
                                  backgroundColor: 'var(--surface)',
                                  color: 'var(--text-muted)',
                                }
                          }
                        >
                          <span>{emoji}</span>
                          <span>{users.length}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Timestamp + Seen Read Receipt */}
                <span className="mt-0.5 inline-flex items-center gap-1 px-1 text-[11px] text-[var(--text-muted)]">
                  <span>{formatMsgTime(msg.created_at)}</span>
                  {isMine &&
                    ((msg.seen_by ?? []).some((id) => id !== currentUserId) ? (
                      <span
                        className="inline-flex items-center gap-0.5 font-semibold"
                        style={{ color: 'var(--gold)' }}
                      >
                        <CheckCheck className="h-3.5 w-3.5" />
                        Seen
                      </span>
                    ) : (
                      <Check className="h-3 w-3 opacity-70" />
                    ))}
                </span>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Error or Uploading Bar */}
      {error && (
        <div
          role="alert"
          className="mx-2.5 mb-1.5 flex shrink-0 items-center justify-between rounded-[12px] px-3 py-2 text-[12px]"
          style={{ backgroundColor: 'var(--danger-soft)', color: 'var(--danger)' }}
        >
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} aria-label="Dismiss error">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {uploading && (
        <div className="mx-2.5 mb-1.5 shrink-0 rounded-[12px] bg-[var(--accent-soft)] px-3 py-2 text-[12px] text-[var(--accent)]">
          <div className="flex items-center gap-2">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            <span>
              {uploadProgress !== null
                ? `Uploading video relay… ${uploadProgress}%`
                : 'Uploading securely…'}
            </span>
          </div>
          {uploadProgress !== null && (
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-black/15">
              <div
                className="h-full rounded-full bg-[var(--accent)] transition-all duration-200"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          )}
        </div>
      )}

      {/* Pinned Compact WhatsApp-style Composer (single sleek row, hugs directly above keyboard) */}
      <div className="shrink-0 border-t border-[var(--border)] bg-[var(--surface)] px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        {recording ? (
          <div className="flex items-center justify-between gap-2 py-0.5">
            <button
              type="button"
              onClick={() => stopVoiceRecord(true)}
              className="rounded-full px-3.5 py-2 text-[13px] font-semibold"
              style={{ backgroundColor: 'var(--danger-soft)', color: 'var(--danger)' }}
            >
              Cancel
            </button>
            <div className="flex items-center gap-2 font-semibold tabular-nums text-[14px] text-[var(--text)]">
              <span className="h-2.5 w-2.5 rounded-full bg-red-500 animate-pulse" />
              Recording {Math.floor(recordSec / 60)}:
              {String(recordSec % 60).padStart(2, '0')}
            </div>
            <button
              type="button"
              onClick={() => stopVoiceRecord(false)}
              className="btn-primary flex min-h-[40px] items-center gap-1.5 rounded-full px-4 text-[13px]"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
              Send
            </button>
          </div>
        ) : (
          <form onSubmit={handleSend} className="space-y-1.5">
            {/* Replying-to preview strip */}
            {replyingTo && (
              <div className="flex items-center justify-between gap-2 rounded-[12px] border-l-2 border-[var(--gold)] bg-[var(--bg)] px-3 py-1.5 text-[12px]">
                <div className="min-w-0">
                  <div className="font-semibold text-[var(--gold)]">
                    Replying to {replyingTo.sender_name}
                  </div>
                  <div className="truncate text-[var(--text-muted)]">
                    {previewSnippet(replyingTo)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setReplyingTo(null)}
                  aria-label="Cancel reply"
                  className="shrink-0 p-1 text-[var(--text-muted)] hover:text-[var(--text)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            <input
              ref={photoInputRef}
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => void handleFilePick(e, 'photo')}
            />
            <input
              ref={videoInputRef}
              type="file"
              accept="video/mp4,video/webm,video/quicktime"
              hidden
              onChange={(e) => void handleFilePick(e, 'video')}
            />

            {isQuestionMode && (
              <div className="flex items-center justify-between rounded-full bg-[var(--gold-soft)] px-3 py-1 text-[11px] font-semibold text-[var(--gold)]">
                <span>Asking a Deen Question (highlighted under Qs)</span>
                <button
                  type="button"
                  onClick={() => setIsQuestionMode(false)}
                  aria-label="Cancel question mode"
                  className="ml-2"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            )}

            {/* Full Categorized Emoji & All-Moods Sticker Drawer */}
            {showEmojiPicker && (
              <div className="rounded-[16px] border border-[var(--border)] bg-[var(--bg)] p-2.5">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="flex gap-1.5">
                    {reactionPickerForMsg ? (
                      <span className="rounded-full bg-[var(--gold-soft)] px-3 py-1 text-[11.5px] font-semibold text-[var(--gold)]">
                        React to {reactionPickerForMsg.sender_name}
                      </span>
                    ) : (
                      (['emoji', 'sticker'] as const).map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setPickerTab(t)}
                          className="rounded-full px-3 py-1 text-[11.5px] font-semibold"
                          style={
                            pickerTab === t
                              ? {
                                  backgroundColor: 'var(--accent)',
                                  color: 'var(--accent-contrast)',
                                }
                              : {
                                  backgroundColor: 'var(--surface)',
                                  color: 'var(--text-muted)',
                                }
                          }
                        >
                          {t === 'emoji' ? 'Emojis' : 'Stickers (42)'}
                        </button>
                      ))
                    )}
                  </div>
                  <button
                    type="button"
                    aria-label="Close picker"
                    onClick={() => {
                      setShowEmojiPicker(false);
                      setReactionPickerForMsg(null);
                    }}
                    className="p-1 text-[var(--text-muted)] hover:text-[var(--text)]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                {pickerTab === 'emoji' || reactionPickerForMsg ? (
                  <div className="space-y-2">
                    {/* Search box */}
                    <div className="flex items-center gap-2 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5">
                      <Search className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                      <input
                        type="text"
                        value={emojiSearch}
                        onChange={(e) => setEmojiSearch(e.target.value)}
                        placeholder="Search emojis (love, laugh, mosque, chai…)"
                        className="w-full bg-transparent text-[12px] outline-none placeholder:text-[var(--text-muted)]"
                      />
                      {emojiSearch && (
                        <button
                          type="button"
                          onClick={() => setEmojiSearch('')}
                          className="text-[var(--text-muted)]"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      )}
                    </div>

                    {/* Category icon pills */}
                    {!emojiSearch.trim() && (
                      <div className="flex gap-1 overflow-x-auto pb-0.5">
                        {EMOJI_CATEGORIES.map((cat) => (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => setEmojiCategory(cat.id)}
                            title={cat.label}
                            className="shrink-0 rounded-full border px-2.5 py-1 text-[12px] font-semibold"
                            style={
                              emojiCategory === cat.id
                                ? {
                                    borderColor: 'var(--accent)',
                                    backgroundColor: 'var(--accent-soft)',
                                    color: 'var(--text)',
                                  }
                                : {
                                    borderColor: 'transparent',
                                    backgroundColor: 'var(--surface)',
                                    color: 'var(--text-muted)',
                                  }
                            }
                          >
                            {cat.icon} {cat.label}
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Emoji grid */}
                    <div className="grid max-h-[195px] grid-cols-8 gap-0.5 overflow-y-auto pr-0.5">
                      {(() => {
                        const q = emojiSearch.trim().toLowerCase();
                        const list = q
                          ? EMOJI_CATEGORIES.flatMap((c) => c.items).filter(
                              (it) => it.tags.includes(q) || it.char.includes(q)
                            )
                          : EMOJI_CATEGORIES.find((c) => c.id === emojiCategory)?.items ?? [];

                        if (list.length === 0) {
                          return (
                            <p className="col-span-8 py-4 text-center text-[12px] text-[var(--text-muted)]">
                              No emojis match “{emojiSearch}”
                            </p>
                          );
                        }

                        return list.map((it, idx) => (
                          <button
                            key={`${it.char}-${idx}`}
                            type="button"
                            onClick={() => {
                              if (reactionPickerForMsg) {
                                void onToggleReaction(reactionPickerForMsg, it.char);
                                setReactionPickerForMsg(null);
                                setShowEmojiPicker(false);
                              } else {
                                setText((prev) => prev + it.char);
                                inputRef.current?.focus();
                              }
                            }}
                            className="flex h-9 items-center justify-center rounded-[10px] text-[21px] transition hover:bg-[var(--accent-soft)]"
                          >
                            {it.char}
                          </button>
                        ));
                      })()}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {/* Sticker Pack Tabs */}
                    <div className="flex gap-1 overflow-x-auto pb-0.5">
                      {STICKER_PACKS.map((pk) => (
                        <button
                          key={pk.id}
                          type="button"
                          onClick={() => setStickerPack(pk.id)}
                          className="shrink-0 rounded-full border px-2.5 py-1 text-[11.5px] font-semibold"
                          style={
                            stickerPack === pk.id
                              ? {
                                  borderColor: 'var(--gold)',
                                  backgroundColor: 'var(--gold-soft)',
                                  color: 'var(--gold)',
                                }
                              : {
                                  borderColor: 'transparent',
                                  backgroundColor: 'var(--surface)',
                                  color: 'var(--text-muted)',
                                }
                          }
                        >
                          {pk.label}
                        </button>
                      ))}
                    </div>

                    {/* Sticker Cards */}
                    <div className="grid max-h-[190px] grid-cols-2 gap-1.5 overflow-y-auto pr-0.5">
                      {ALL_STICKERS.filter((s) => s.pack === stickerPack).map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={async () => {
                            await onSendText(s.label, 'sticker', replyingTo?.id ?? null);
                            setReplyingTo(null);
                            setShowEmojiPicker(false);
                          }}
                          className="rounded-[12px] border px-2.5 py-2 text-center transition hover:scale-[1.02]"
                          style={{
                            background: s.bg,
                            borderColor: s.border,
                            color: s.text,
                          }}
                        >
                          <div className="text-[18px] leading-none">{s.emoji}</div>
                          {s.arabic && (
                            <div
                              dir="rtl"
                              className="mt-0.5 text-[14px] leading-snug"
                              style={{ fontFamily: 'Amiri, Georgia, serif', color: s.subText }}
                            >
                              {s.arabic}
                            </div>
                          )}
                          <div className="mt-0.5 truncate text-[10.5px] font-semibold">{s.label}</div>
                        </button>
                      ))}
                    </div>

                    {/* Custom text sticker maker */}
                    <div className="flex gap-1.5 pt-1">
                      <input
                        type="text"
                        maxLength={32}
                        value={customStickerText}
                        onChange={(e) => setCustomStickerText(e.target.value)}
                        placeholder="Type your own sticker text…"
                        className="field flex-1 py-1.5 text-[12px]"
                      />
                      <button
                        type="button"
                        disabled={!customStickerText.trim()}
                        onClick={async () => {
                          await onSendText(customStickerText.trim(), 'sticker', replyingTo?.id ?? null);
                          setCustomStickerText('');
                          setReplyingTo(null);
                          setShowEmojiPicker(false);
                        }}
                        className="btn-primary min-h-[34px] px-3 text-[12px]"
                      >
                        Send
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Single Sleek WhatsApp-style Input Pill + Mic/Send Circle */}
            <div className="flex items-center gap-1.5">
              <div
                className="relative flex min-h-[44px] flex-1 items-center rounded-full border bg-[var(--bg)] pl-1 pr-1 transition-colors"
                style={{
                  borderColor: isQuestionMode ? 'var(--gold)' : 'var(--border)',
                }}
              >
                <button
                  type="button"
                  onClick={() => {
                    setShowAttachMenu(false);
                    setReactionPickerForMsg(null);
                    setShowEmojiPicker((v) => !v);
                  }}
                  title="Emojis & stickers"
                  aria-label="Emojis and stickers"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition"
                  style={
                    showEmojiPicker
                      ? { backgroundColor: 'var(--gold-soft)', color: 'var(--gold)' }
                      : { color: 'var(--text-muted)' }
                  }
                >
                  <Smile className="h-[19px] w-[19px]" />
                </button>

                <input
                  ref={inputRef}
                  value={text}
                  onChange={(e) => {
                    const val = e.target.value;
                    setText(val);
                    onTypingChange(val.trim().length > 0);
                  }}
                  onFocus={() => {
                    setShowAttachMenu(false);
                    setShowEmojiPicker(false);
                    const snap = () => {
                      const el = listRef.current;
                      if (el) el.scrollTop = el.scrollHeight;
                    };
                    window.setTimeout(snap, 80);
                    window.setTimeout(snap, 260);
                    window.setTimeout(snap, 450);
                  }}
                  onBlur={() => onTypingChange(false)}
                  placeholder={
                    replyingTo
                      ? `Reply to ${replyingTo.sender_name}…`
                      : isQuestionMode
                      ? 'Ask a Deen question…'
                      : 'Message'
                  }
                  className="min-w-0 flex-1 bg-transparent px-1.5 py-2 text-[15px] text-[var(--text)] placeholder:text-[var(--text-muted)] focus:outline-none"
                />

                <button
                  type="button"
                  onClick={() => setIsQuestionMode((v) => !v)}
                  title="Ask a Deen Question"
                  aria-label="Toggle Deen question mode"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition"
                  style={
                    isQuestionMode
                      ? { backgroundColor: 'var(--gold-soft)', color: 'var(--gold)' }
                      : { color: 'var(--text-muted)' }
                  }
                >
                  <HelpCircle className="h-[18px] w-[18px]" />
                </button>

                <div ref={attachMenuRef} className="relative">
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => {
                      setShowEmojiPicker(false);
                      setShowAttachMenu((v) => !v);
                    }}
                    title="Attach photo or video"
                    aria-label="Attach media"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition"
                    style={
                      showAttachMenu
                        ? { backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }
                        : { color: 'var(--text-muted)' }
                    }
                  >
                    <Paperclip className="h-[18px] w-[18px]" />
                  </button>

                  {showAttachMenu && (
                    <div className="absolute bottom-11 right-0 z-40 flex flex-col gap-1 overflow-hidden rounded-[16px] border border-[var(--border)] bg-[var(--surface)] p-1.5 shadow-2xl min-w-[152px]">
                      <button
                        type="button"
                        onClick={() => {
                          setShowAttachMenu(false);
                          photoInputRef.current?.click();
                        }}
                        className="flex items-center gap-2.5 rounded-[12px] px-3 py-2 text-left text-[13px] font-semibold text-[var(--text)] transition hover:bg-[var(--accent-soft)]"
                      >
                        <ImageIcon className="h-4 w-4 text-[var(--accent)]" />
                        <span>Photo</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowAttachMenu(false);
                          videoInputRef.current?.click();
                        }}
                        className="flex items-center gap-2.5 rounded-[12px] px-3 py-2 text-left text-[13px] font-semibold text-[var(--text)] transition hover:bg-[var(--accent-soft)]"
                      >
                        <Video className="h-4 w-4 text-[var(--gold)]" />
                        <span>Video (250 MB)</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {text.trim() ? (
                <button
                  type="submit"
                  aria-label="Send message"
                  disabled={uploading}
                  className="btn-primary flex h-11 w-11 shrink-0 items-center justify-center rounded-full p-0"
                >
                  <Send className="h-[18px] w-[18px]" />
                </button>
              ) : (
                <button
                  type="button"
                  aria-label="Record voice note"
                  disabled={uploading}
                  onClick={() => {
                    setShowAttachMenu(false);
                    setShowEmojiPicker(false);
                    void startVoiceRecord();
                  }}
                  className="btn-primary flex h-11 w-11 shrink-0 items-center justify-center rounded-full p-0"
                >
                  <Mic className="h-[19px] w-[19px]" />
                </button>
              )}
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

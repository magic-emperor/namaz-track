import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  Bookmark,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  Copy,
  Delete,
  Download,
  HelpCircle,
  Image as ImageIcon,
  Loader2,
  Mic,
  MoreVertical,
  Palette,
  Paperclip,
  Pencil,
  Pin,
  PinOff,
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
import { downloadFileToDevice } from '../lib/download';
import {
  CHAT_WALLPAPERS,
  loadCustomWallpaperUrl,
  loadWallpaperPrefs,
  saveCustomWallpaper,
  saveWallpaperPrefs,
  type ChatWallpaperPrefs,
  type WallpaperId,
} from '../lib/chatWallpapers';
import {
  ALL_STICKERS,
  EMOJI_CATEGORIES,
  STICKER_PACKS,
  type ChatSticker,
} from '../lib/emojiCatalog';
import { VoiceNotePlayer } from './VoiceNotePlayer';
import { RelayVideoCard } from './RelayVideoCard';
import { ChatWallpaperModal } from './ChatWallpaperModal';
import { MediaLightbox, type LightboxPhotoItem } from './MediaLightbox';
import { RichMessageText } from './RichMessageText';
import { ConfirmModal } from './ConfirmModal';

const WHATSAPP_QUICK_REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🙏', '🎉'] as const;

interface ChatViewProps {
  currentUserId?: string;
  currentSenderName: string;
  partnerNickname?: string | null;
  myNicknameFromPartner?: string | null;
  myAvatarUrl?: string | null;
  partnerAvatarUrl?: string | null;
  messages: ChatMessage[];
  hasMoreOlder: boolean;
  loadingOlder: boolean;
  onLoadOlder: () => void;
  onGoBack: () => void;
  mediaUrls: Record<string, string>;
  uploading: boolean;
  uploadProgress?: number | null;
  uploadStatusText?: string | null;
  syncing?: boolean;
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
  onSendMultiplePhotos: (files: File[], caption?: string) => Promise<string | null>;
  onVideoRelayPurged: (msgId: string) => void;
  onEditMessage: (msg: ChatMessage, newBody: string) => Promise<string | null>;
  onTogglePin: (msg: ChatMessage) => Promise<void>;
  onToggleStar: (msg: ChatMessage) => Promise<void>;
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

const DRAFT_STORAGE_KEY = 'journey-chat-draft-v1';

function formatDayPill(iso: string): string {
  try {
    const d = new Date(iso);
    const now = new Date();
    const todayKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;
    const yest = new Date(now);
    yest.setDate(now.getDate() - 1);
    const yestKey = `${yest.getFullYear()}-${yest.getMonth()}-${yest.getDate()}`;
    const dKey = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    if (dKey === todayKey) return 'Today';
    if (dKey === yestKey) return 'Yesterday';
    return d.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric',
    });
  } catch {
    return '';
  }
}

function getDayKey(iso: string): string {
  try {
    const d = new Date(iso);
    return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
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
  myNicknameFromPartner,
  myAvatarUrl,
  partnerAvatarUrl,
  messages,
  hasMoreOlder,
  loadingOlder,
  onLoadOlder,
  onGoBack,
  mediaUrls,
  uploading,
  uploadProgress = null,
  uploadStatusText = null,
  syncing = false,
  partnerStatus,
  onTypingChange,
  onRecordingChange,
  onSendText,
  onSendMedia,
  onSendMultiplePhotos,
  onVideoRelayPurged,
  onEditMessage,
  onTogglePin,
  onToggleStar,
  onToggleReaction,
  onDeleteMessage,
}) => {
  const [filter, setFilter] = useState<'all' | 'questions' | 'media' | 'saved'>('all');
  const [text, setText] = useState<string>(() => {
    try {
      return localStorage.getItem(DRAFT_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [isQuestionMode, setIsQuestionMode] = useState(false);
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [showWallpaperModal, setShowWallpaperModal] = useState(false);
  const [wallpaperPrefs, setWallpaperPrefs] = useState<ChatWallpaperPrefs>(() =>
    loadWallpaperPrefs()
  );
  const [customWallpaperUrl, setCustomWallpaperUrl] = useState<string | null>(null);
  const [showJumpBottom, setShowJumpBottom] = useState(false);
  const [savingNotice, setSavingNotice] = useState<string | null>(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [pickerTab, setPickerTab] = useState<'emoji' | 'sticker'>('emoji');
  const [emojiSearch, setEmojiSearch] = useState<string>('');
  const [emojiSearchOpen, setEmojiSearchOpen] = useState<boolean>(false);
  const [stickerPack, setStickerPack] = useState<ChatSticker['pack']>('islamic');
  const [customStickerText, setCustomStickerText] = useState<string>('');
  const [actionSheetMsg, setActionSheetMsg] = useState<ChatMessage | null>(null);
  const [showSelectionMenu, setShowSelectionMenu] = useState(false);
  const [reactionPickerForMsg, setReactionPickerForMsg] = useState<ChatMessage | null>(null);
  const [replyingTo, setReplyingTo] = useState<ChatMessage | null>(null);
  const [editingMsg, setEditingMsg] = useState<ChatMessage | null>(null);
  const [pinnedCycleIdx, setPinnedCycleIdx] = useState(0);
  const [deleteTarget, setDeleteTarget] = useState<ChatMessage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [msgSearchOpen, setMsgSearchOpen] = useState(false);
  const [msgSearchQuery, setMsgSearchQuery] = useState('');
  const [msgSearchIdx, setMsgSearchIdx] = useState(0);
  const msgSearchInputRef = useRef<HTMLInputElement | null>(null);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [avatarLightboxUrl, setAvatarLightboxUrl] = useState<string | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const longPressTriggeredRef = useRef<boolean>(false);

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
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const emojiSearchInputRef = useRef<HTMLInputElement | null>(null);
  const stickToBottomRef = useRef<boolean>(true);
  const lastTapRef = useRef<{ id: string; at: number }>({ id: '', at: 0 });

  // Debounced draft persistence (eliminates synchronous localStorage write on every keystroke!)
  useEffect(() => {
    const saveDraft = () => {
      try {
        if (text && !editingMsg) localStorage.setItem(DRAFT_STORAGE_KEY, text);
        else if (!text && !editingMsg) localStorage.removeItem(DRAFT_STORAGE_KEY);
      } catch {
        // Ignore
      }
    };
    const t = window.setTimeout(saveDraft, 320);
    window.addEventListener('pagehide', saveDraft);
    document.addEventListener('visibilitychange', saveDraft);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('pagehide', saveDraft);
      document.removeEventListener('visibilitychange', saveDraft);
    };
  }, [editingMsg, text]);

  // Smooth auto-grow composer textarea without layout reflow thrashing on short single-line typing
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    if (!text || (!text.includes('\n') && text.length < 34)) {
      if (el.style.height !== '38px') el.style.height = '38px';
      return;
    }
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 96)}px`;
  }, [text]);

  // Load any custom local wallpaper stored in IndexedDB (0 MB server storage)
  useEffect(() => {
    let active = true;
    let urlToRevoke: string | null = null;
    void loadCustomWallpaperUrl().then((u) => {
      if (!active || !u) return;
      urlToRevoke = u;
      setCustomWallpaperUrl(u);
    });
    return () => {
      active = false;
      if (urlToRevoke) URL.revokeObjectURL(urlToRevoke);
    };
  }, []);

  const updateWallpaperPrefs = (next: ChatWallpaperPrefs) => {
    setWallpaperPrefs(next);
    saveWallpaperPrefs(next);
  };

  const handleSaveCrossOriginPhoto = async (url: string, name: string) => {
    setSavingNotice('Saving…');
    const res = await downloadFileToDevice(url, name);
    setSavingNotice(res.ok ? 'Saved to Downloads' : 'Opened photo');
    window.setTimeout(() => setSavingNotice(null), 2200);
  };

  const activeWallpaperBg = useMemo(() => {
    if (wallpaperPrefs.id === 'custom' && customWallpaperUrl) {
      return `url("${customWallpaperUrl}") center / cover no-repeat`;
    }
    const found = CHAT_WALLPAPERS.find((w) => w.id === wallpaperPrefs.id);
    return found ? found.backgroundCss : 'var(--bg)';
  }, [customWallpaperUrl, wallpaperPrefs.id]);

  const messageById = useMemo(() => {
    const map = new Map<string, ChatMessage>();
    for (const m of messages) map.set(m.id, m);
    return map;
  }, [messages]);

  const actorId = currentUserId ?? currentSenderName;

  const isMsgMine = (m: ChatMessage): boolean =>
    Boolean(
      (currentUserId && m.sender_id === currentUserId) ||
        (!m.sender_id && m.sender_name === currentSenderName)
    );

  // In Chat ONLY: show MY name as what my partner saved for me (e.g. "Qalb"), and THEIR name as what I saved (e.g. "Aien")!
  const getMsgSenderLabel = (m: ChatMessage): string => {
    if (isMsgMine(m)) return myNicknameFromPartner?.trim() || m.sender_name;
    return partnerNickname?.trim() || m.sender_name;
  };

  const pinnedMessages = useMemo(
    () => messages.filter((m) => Boolean(m.is_pinned)),
    [messages]
  );

  const activePinned =
    pinnedMessages.length > 0
      ? pinnedMessages[pinnedCycleIdx % pinnedMessages.length]
      : null;

  const galleryPhotos = useMemo<LightboxPhotoItem[]>(() => {
    const items: LightboxPhotoItem[] = [];
    for (const m of messages) {
      if (m.kind !== 'photo' || !m.media_path) continue;
      const u = mediaUrls[m.media_path];
      if (!u) continue;
      const isMine =
        (currentUserId && m.sender_id === currentUserId) ||
        (!m.sender_id && m.sender_name === currentSenderName);
      items.push({
        id: m.id,
        url: u,
        senderName: !isMine && partnerNickname?.trim() ? partnerNickname.trim() : m.sender_name,
        timeLabel: `${formatDayPill(m.created_at)} · ${formatMsgTime(m.created_at)}`,
        caption: m.body || undefined,
      });
    }
    return items;
  }, [currentSenderName, currentUserId, mediaUrls, messages, partnerNickname]);

  const openPhotoInLightbox = (msgId: string) => {
    const idx = galleryPhotos.findIndex((p) => p.id === msgId);
    if (idx >= 0) setLightboxIndex(idx);
  };

  const visibleMessages = useMemo(() => {
    if (filter === 'questions') return messages.filter((m) => m.kind === 'question');
    if (filter === 'media') {
      return messages.filter((m) => m.kind === 'photo' || m.kind === 'video' || m.kind === 'voice');
    }
    if (filter === 'saved') {
      return messages.filter((m) => (m.starred_by ?? []).includes(actorId));
    }
    return messages;
  }, [actorId, filter, messages]);

  const searchMatches = useMemo(() => {
    const q = msgSearchQuery.trim().toLowerCase();
    if (!q) return [];
    return visibleMessages
      .filter((m) => (m.body ?? '').toLowerCase().includes(q))
      .map((m) => m.id);
  }, [msgSearchQuery, visibleMessages]);

  const activeSearchMsgId =
    searchMatches.length > 0 ? searchMatches[msgSearchIdx % searchMatches.length] : null;

  useEffect(() => {
    setMsgSearchIdx(0);
  }, [msgSearchQuery]);

  useEffect(() => {
    if (!activeSearchMsgId) return;
    document
      .getElementById(`msg-${activeSearchMsgId}`)
      ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [activeSearchMsgId, msgSearchIdx]);

  // Ref for stable event callbacks inside memoized message/emoji trees (0ms keypress!)
  const renderHandlersRef = useRef({
    handleTouchStart: (_msg: ChatMessage, _isMine: boolean, _e: React.TouchEvent) => {},
    handleTouchMove: (_e: React.TouchEvent) => {},
    handleTouchEnd: (_msg: ChatMessage) => {},
    openPhotoInLightbox: (_msgId: string) => {},
    handleSaveCrossOriginPhoto: (_url: string, _name: string) => Promise.resolve(),
    onToggleReaction,
    onVideoRelayPurged,
  });

  // Snapshot first unread partner message ID once when Chat opens so the "Unread messages" divider stays visible!
  const firstUnreadIdRef = useRef<string | null>(null);
  const unreadCapturedRef = useRef<boolean>(false);
  if (!unreadCapturedRef.current && currentUserId && messages.length > 0) {
    unreadCapturedRef.current = true;
    const first = messages.find(
      (m) =>
        m.sender_id &&
        m.sender_id !== currentUserId &&
        !(m.seen_by ?? []).includes(currentUserId)
    );
    firstUnreadIdRef.current = first?.id ?? null;
  }

  // Instant jump to the unread divider (if unread exist) or very bottom when Chat opens!
  const didInitialScrollRef = useRef(false);
  useEffect(() => {
    const el = listRef.current;
    if (!el || visibleMessages.length === 0) return;
    if (!didInitialScrollRef.current) {
      didInitialScrollRef.current = true;
      const unreadEl = firstUnreadIdRef.current
        ? document.getElementById('journey-unread-divider')
        : null;
      if (unreadEl) {
        unreadEl.scrollIntoView({ behavior: 'auto', block: 'center' });
        window.setTimeout(() => {
          document
            .getElementById('journey-unread-divider')
            ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 120);
      } else {
        el.scrollTop = el.scrollHeight;
        window.requestAnimationFrame(() => {
          if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
        });
        window.setTimeout(() => {
          if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
        }, 120);
      }
      return;
    }
    if (stickToBottomRef.current) {
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    }
  }, [partnerStatus.recording, partnerStatus.typing, visibleMessages.length]);

  // WhatsApp-style auto-pin to bottom whenever keyboard opens/closes or list resizes
  useEffect(() => {
    const el = listRef.current;
    if (!el) return;

    const onScroll = () => {
      const dist = el.scrollHeight - el.scrollTop - el.clientHeight;
      stickToBottomRef.current = dist < 160;
      setShowJumpBottom(dist > 260);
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

  const cancelLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const swipingIsMineRef = useRef<boolean>(false);
  const swipeArmedRef = useRef<boolean>(false);

  const SWIPE_REPLY_THRESHOLD = 54;

  const handleTouchStart = (msg: ChatMessage, isMine: boolean, e: React.TouchEvent) => {
    touchStartXRef.current = e.touches[0].clientX;
    touchStartYRef.current = e.touches[0].clientY;
    swipingIsMineRef.current = isMine;
    swipeArmedRef.current = false;
    setSwipingId(msg.id);
    setSwipeOffset(0);
    longPressTriggeredRef.current = false;
    cancelLongPress();
    longPressTimerRef.current = window.setTimeout(() => {
      longPressTriggeredRef.current = true;
      swipeArmedRef.current = false;
      setSwipingId(null);
      setSwipeOffset(0);
      if ('vibrate' in navigator) navigator.vibrate(20);
      setShowSelectionMenu(false);
      setActionSheetMsg(msg);
    }, 400);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!swipingId) return;
    const dx = e.touches[0].clientX - touchStartXRef.current;
    const dy = Math.abs(e.touches[0].clientY - touchStartYRef.current);
    if (Math.abs(dx) > 10 || dy > 10) cancelLongPress();
    if (dy > 36) return;
    // WhatsApp-exact opposite swipe directions with arm + cancel-on-drag-back:
    // - Your messages (right side): pull LEFT (negative dx)
    // - Partner messages (left side): pull RIGHT (positive dx)
    let nextOffset = 0;
    if (swipingIsMineRef.current && dx < 0) {
      nextOffset = Math.max(-72, dx);
    } else if (!swipingIsMineRef.current && dx > 0) {
      nextOffset = Math.min(72, dx);
    }
    setSwipeOffset(nextOffset);
    const armedNow = Math.abs(nextOffset) >= SWIPE_REPLY_THRESHOLD;
    if (armedNow && !swipeArmedRef.current) {
      swipeArmedRef.current = true;
      if ('vibrate' in navigator) navigator.vibrate(14);
    } else if (!armedNow && swipeArmedRef.current) {
      // User pulled back without releasing — disarm cleanly so release cancels reply!
      swipeArmedRef.current = false;
    }
  };

  const handleTouchEnd = (msg: ChatMessage) => {
    cancelLongPress();
    if (longPressTriggeredRef.current) {
      longPressTriggeredRef.current = false;
      swipeArmedRef.current = false;
      return;
    }
    const shouldReply = swipeArmedRef.current;
    swipeArmedRef.current = false;
    setSwipingId(null);
    setSwipeOffset(0);
    if (shouldReply) {
      triggerReply(msg);
    }
  };

  renderHandlersRef.current = {
    handleTouchStart,
    handleTouchMove,
    handleTouchEnd,
    openPhotoInLightbox,
    handleSaveCrossOriginPhoto,
    onToggleReaction,
    onVideoRelayPurged,
  };

  // Memoize rendered message list so typing a letter NEVER re-renders 400+ bubbles or RichMessageText regexes!
  const renderedMessages = useMemo(
    () =>
      visibleMessages.map((msg, msgIdx) => {
        const isMine =
          (currentUserId && msg.sender_id === currentUserId) ||
          (!msg.sender_id && msg.sender_name === currentSenderName);
        const senderLabel = isMine
          ? myNicknameFromPartner?.trim() || msg.sender_name
          : partnerNickname?.trim() || msg.sender_name;
        const url = msg.media_path ? mediaUrls[msg.media_path] : undefined;
        const repliedMsg = msg.reply_to_id ? messageById.get(msg.reply_to_id) : undefined;
        const repliedIsMine = repliedMsg
          ? (currentUserId && repliedMsg.sender_id === currentUserId) ||
            (!repliedMsg.sender_id && repliedMsg.sender_name === currentSenderName)
          : false;
        const repliedSenderLabel = repliedMsg
          ? repliedIsMine
            ? myNicknameFromPartner?.trim() || repliedMsg.sender_name
            : partnerNickname?.trim() || repliedMsg.sender_name
          : '';
        const offset = swipingId === msg.id ? swipeOffset : 0;
        const isDragging = swipingId === msg.id;
        const isSearchHit = activeSearchMsgId === msg.id;
        const isSearchMatch =
          msgSearchQuery.trim().length > 0 &&
          (msg.body ?? '').toLowerCase().includes(msgSearchQuery.trim().toLowerCase());
        const prevMsg = msgIdx > 0 ? visibleMessages[msgIdx - 1] : null;
        const showDateSep =
          !prevMsg || getDayKey(prevMsg.created_at) !== getDayKey(msg.created_at);
        const isSelected = actionSheetMsg?.id === msg.id;

        return (
          <React.Fragment key={msg.id}>
            {firstUnreadIdRef.current === msg.id && (
              <div
                id="journey-unread-divider"
                className="flex items-center gap-2 py-2"
                aria-label="Unread messages"
              >
                <div className="h-px flex-1 bg-[var(--gold)]/40" />
                <span className="rounded-full border border-[var(--gold)]/55 bg-[var(--gold-soft)] px-3 py-0.5 text-[10.5px] font-bold uppercase tracking-wider text-[var(--gold)]">
                  Unread messages
                </span>
                <div className="h-px flex-1 bg-[var(--gold)]/40" />
              </div>
            )}
            {showDateSep && (
              <div className="flex justify-center py-1">
                <span className="rounded-full border border-[var(--border)] bg-[var(--surface)]/90 px-3 py-0.5 text-[10.5px] font-semibold text-[var(--text-muted)] shadow-sm backdrop-blur-sm">
                  {formatDayPill(msg.created_at)}
                </span>
              </div>
            )}
            <div
              id={`msg-${msg.id}`}
              onTouchStart={(e) => renderHandlersRef.current.handleTouchStart(msg, isMine, e)}
              onTouchMove={(e) => renderHandlersRef.current.handleTouchMove(e)}
              onTouchEnd={() => renderHandlersRef.current.handleTouchEnd(msg)}
              onContextMenu={(e) => {
                e.preventDefault();
                setShowSelectionMenu(false);
                setActionSheetMsg(msg);
              }}
              onDoubleClick={() => void renderHandlersRef.current.onToggleReaction(msg, '❤️')}
              onClick={() => {
                if (actionSheetMsg) {
                  setShowSelectionMenu(false);
                  setActionSheetMsg(null);
                  return;
                }
                const now = Date.now();
                if (lastTapRef.current.id === msg.id && now - lastTapRef.current.at < 280) {
                  void renderHandlersRef.current.onToggleReaction(msg, '❤️');
                  lastTapRef.current = { id: '', at: 0 };
                } else {
                  lastTapRef.current = { id: msg.id, at: now };
                }
              }}
              className={`relative -mx-3.5 flex select-none flex-col px-3.5 py-0.5 transition-colors ${
                isMine ? 'items-end' : 'items-start'
              } ${
                isSelected
                  ? 'z-20 bg-[#A7C9A9]/20'
                  : isSearchHit
                  ? 'z-10 bg-[#D9B45F]/22'
                  : isSearchMatch
                  ? 'bg-[#D9B45F]/10'
                  : ''
              }`}
              style={{
                WebkitUserSelect: 'none',
                userSelect: 'none',
                WebkitTouchCallout: 'none',
              }}
            >
              {/* WhatsApp-exact opposite swipe reply indicators */}
              {swipingId === msg.id && offset < -12 && (
                <div
                  className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent)] transition-opacity"
                  style={{ opacity: Math.min(1, Math.abs(offset) / 48) }}
                >
                  <Reply className="h-4 w-4" />
                </div>
              )}
              {swipingId === msg.id && offset > 12 && (
                <div
                  className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent)] transition-opacity"
                  style={{ opacity: Math.min(1, Math.abs(offset) / 48) }}
                >
                  <Reply className="h-4 w-4 -scale-x-100" />
                </div>
              )}

              {/* WhatsApp Floating Emoji Reaction Pill right on top of selected bubble (hidden once full + picker opens so only one picker shows!) */}
              {isSelected && reactionPickerForMsg?.id !== msg.id && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="relative z-30 mb-1.5 flex w-fit items-center gap-0.5 rounded-full border border-white/15 bg-[#1E2823]/95 px-2 py-1 shadow-2xl animate-[scaleIn_150ms_cubic-bezier(0.2,0.9,0.3,1.1)]"
                >
                  {WHATSAPP_QUICK_REACTIONS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => {
                        void renderHandlersRef.current.onToggleReaction(msg, emoji);
                        setShowSelectionMenu(false);
                        setReactionPickerForMsg(null);
                        setActionSheetMsg(null);
                      }}
                      className="flex h-9 w-9 items-center justify-center rounded-full text-[22px] transition hover:scale-125 active:scale-95"
                    >
                      {emoji}
                    </button>
                  ))}
                  <button
                    type="button"
                    aria-label="More emoji reactions"
                    onClick={() => {
                      // Keep `actionSheetMsg` SELECTED so bubble stays highlighted & top bar stays visible (just like WhatsApp!)
                      setShowSelectionMenu(false);
                      setReactionPickerForMsg(msg);
                      setEmojiSearch('');
                      setEmojiSearchOpen(false);
                      setPickerTab('emoji');
                      setShowEmojiPicker(true);
                      window.setTimeout(() => {
                        document
                          .getElementById(`msg-${msg.id}`)
                          ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                      }, 120);
                    }}
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              )}

              <div
                className={`max-w-[88%] rounded-[20px] px-3 py-2.5 text-[14px] leading-relaxed ${
                  isSearchHit ? 'ring-2 ring-[var(--gold)]' : ''
                }`}
                style={{
                  transform: offset ? `translateX(${offset}px)` : undefined,
                  transition: isDragging ? 'none' : 'transform 220ms cubic-bezier(0.2, 0.9, 0.3, 1.1)',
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
                    <span className="text-[11px] font-semibold opacity-85">{senderLabel}</span>
                    {msg.kind === 'question' && (
                      <span
                        className="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide"
                        style={{ backgroundColor: 'var(--gold)', color: '#0F1612' }}
                      >
                        Question
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    {msg.is_pinned && (
                      <Pin className="h-3 w-3 opacity-80" aria-label="Pinned" />
                    )}
                    {(msg.starred_by ?? []).includes(actorId) && (
                      <Bookmark
                        className="h-3 w-3 opacity-85"
                        fill="currentColor"
                        aria-label="Saved"
                      />
                    )}
                    <button
                      type="button"
                      aria-label="React to message"
                      onClick={(e) => {
                        e.stopPropagation();
                        setActionSheetMsg(msg);
                      }}
                      className="opacity-65 transition hover:opacity-100"
                    >
                      <SmilePlus className="h-3.5 w-3.5" />
                    </button>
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
                    <div className="font-semibold opacity-90">{repliedSenderLabel}</div>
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
                          onClick={() => renderHandlersRef.current.openPhotoInLightbox(msg.id)}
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
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void renderHandlersRef.current.handleSaveCrossOriginPhoto(
                                url,
                                `journey-photo-${msg.id.slice(0, 8)}.jpg`
                              );
                            }}
                            className="inline-flex items-center gap-1 font-semibold hover:underline"
                          >
                            <Download className="h-3 w-3" />
                            Save
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="px-6 py-8 text-center text-[12px] opacity-75">
                        Loading photo…
                      </div>
                    )}
                  </div>
                )}

                {/* Video Card */}
                {msg.kind === 'video' &&
                  (msg.video_relay ? (
                    <RelayVideoCard
                      msg={msg}
                      isMine={isMine}
                      thumbUrl={
                        (msg.video_relay.thumbPath && mediaUrls[msg.video_relay.thumbPath]) ||
                        url
                      }
                      onPurgedLocally={(m) => renderHandlersRef.current.onVideoRelayPurged(m)}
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
                        avatarUrl={isMine ? myAvatarUrl : partnerAvatarUrl}
                        senderInitial={
                          (isMine ? currentSenderName : senderLabel)[0]?.toUpperCase() || 'M'
                        }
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
                    <div className="mt-1 px-0.5">
                      <RichMessageText text={msg.body} isMine={isMine} />
                    </div>
                  )
                )}
              </div>

              {/* Reaction Badges */}
              {msg.reactions && Object.keys(msg.reactions).length > 0 && (
                <div className="mt-1 flex flex-wrap gap-1 px-0.5">
                  {Object.entries(msg.reactions).map(([emoji, users]) => {
                    if (!users || users.length === 0) return null;
                    const mine = users.includes(actorId);
                    return (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => void renderHandlersRef.current.onToggleReaction(msg, emoji)}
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

              {/* Timestamp + Edited + Seen Read Receipt */}
              <span className="mt-0.5 inline-flex items-center gap-1 px-1 text-[11px] text-[var(--text-muted)]">
                <span>{formatMsgTime(msg.created_at)}</span>
                {msg.edited_at && <span className="italic opacity-75">edited</span>}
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
          </React.Fragment>
        );
      }),
    [
      actionSheetMsg,
      activeSearchMsgId,
      actorId,
      currentSenderName,
      currentUserId,
      mediaUrls,
      messageById,
      msgSearchQuery,
      myAvatarUrl,
      myNicknameFromPartner,
      partnerAvatarUrl,
      partnerNickname,
      reactionPickerForMsg,
      swipeOffset,
      swipingId,
      visibleMessages,
    ]
  );

  // Memoized horizontal single-row strip for WhatsApp-exact compact emoji search mode
  const renderedEmojiSearchStrip = useMemo(() => {
    const q = emojiSearch.trim().toLowerCase();
    const matchedEmojis = q
      ? EMOJI_CATEGORIES.flatMap((c) => c.items).filter(
          (it) => it.tags.includes(q) || it.char.includes(q)
        )
      : EMOJI_CATEGORIES.flatMap((c) => c.items).slice(0, 60);

    const matchedStickers =
      !reactionPickerForMsg && q
        ? ALL_STICKERS.filter(
            (s) => s.label.toLowerCase().includes(q) || s.pack.toLowerCase().includes(q)
          ).slice(0, 8)
        : [];

    if (matchedEmojis.length === 0 && matchedStickers.length === 0) {
      return (
        <span className="px-2 py-2 text-[12px] text-[var(--text-muted)]">
          No emoji or sticker matches “{emojiSearch}”
        </span>
      );
    }

    return (
      <>
        {matchedEmojis.map((it, idx) => (
          <button
            key={`strip-${it.char}-${idx}`}
            type="button"
            onClick={() => {
              if (reactionPickerForMsg) {
                void renderHandlersRef.current.onToggleReaction(reactionPickerForMsg, it.char);
                setReactionPickerForMsg(null);
                setActionSheetMsg(null);
                setEmojiSearch('');
                setEmojiSearchOpen(false);
                setShowEmojiPicker(false);
              } else {
                setText((prev) => prev + it.char);
              }
            }}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[27px] transition hover:bg-[var(--accent-soft)] active:scale-90"
          >
            {it.char}
          </button>
        ))}
        {matchedStickers.map((s) => (
          <button
            key={`strip-st-${s.id}`}
            type="button"
            onClick={async () => {
              await onSendText(s.label, 'sticker', replyingTo?.id ?? null);
              setReplyingTo(null);
              setEmojiSearch('');
              setEmojiSearchOpen(false);
              setShowEmojiPicker(false);
            }}
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[11.5px] font-semibold"
            style={{
              background: s.bg,
              borderColor: s.border,
              color: s.text,
            }}
          >
            <span className="text-[16px]">{s.emoji}</span>
            <span className="whitespace-nowrap">{s.label}</span>
          </button>
        ))}
      </>
    );
  }, [emojiSearch, onSendText, reactionPickerForMsg, replyingTo]);

  // Memoize emoji grid so tapping emojis / typing doesn't re-create 260+ buttons every render
  const renderedEmojiContent = useMemo(() => {
    const q = emojiSearch.trim().toLowerCase();
    if (q) {
      const matched = EMOJI_CATEGORIES.flatMap((c) => c.items).filter(
        (it) => it.tags.includes(q) || it.char.includes(q)
      );
      if (matched.length === 0) {
        return (
          <p className="py-4 text-center text-[12px] text-[var(--text-muted)]">
            No emojis match “{emojiSearch}”
          </p>
        );
      }
      return (
        <div className="grid grid-cols-8 gap-0.5">
          {matched.map((it, idx) => (
            <button
              key={`s-${it.char}-${idx}`}
              type="button"
              onClick={() => {
                if (reactionPickerForMsg) {
                  void renderHandlersRef.current.onToggleReaction(reactionPickerForMsg, it.char);
                  setReactionPickerForMsg(null);
                  setActionSheetMsg(null);
                  setEmojiSearch('');
                  setEmojiSearchOpen(false);
                  setShowEmojiPicker(false);
                } else {
                  setText((prev) => prev + it.char);
                }
              }}
              className="flex h-9 items-center justify-center rounded-[10px] text-[21px] transition hover:bg-[var(--accent-soft)]"
            >
              {it.char}
            </button>
          ))}
        </div>
      );
    }

    return EMOJI_CATEGORIES.map((cat) => (
      <div key={cat.id} id={`emoji-sec-${cat.id}`} className="scroll-mt-1">
        <div className="sticky top-0 z-10 mb-1 bg-[var(--bg)]/95 px-1 py-0.5 text-[10.5px] font-bold uppercase tracking-wider text-[var(--text-muted)] backdrop-blur-sm">
          {cat.icon} {cat.label}
        </div>
        <div className="grid grid-cols-8 gap-0.5">
          {cat.items.map((it, idx) => (
            <button
              key={`${cat.id}-${it.char}-${idx}`}
              type="button"
              onClick={() => {
                if (reactionPickerForMsg) {
                  void renderHandlersRef.current.onToggleReaction(reactionPickerForMsg, it.char);
                  setReactionPickerForMsg(null);
                  setActionSheetMsg(null);
                  setEmojiSearch('');
                  setEmojiSearchOpen(false);
                  setShowEmojiPicker(false);
                } else {
                  setText((prev) => prev + it.char);
                }
              }}
              className="flex h-9 items-center justify-center rounded-[10px] text-[21px] transition hover:bg-[var(--accent-soft)]"
            >
              {it.char}
            </button>
          ))}
        </div>
      </div>
    ));
  }, [emojiSearch, reactionPickerForMsg]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    setError(null);
    const body = text;

    if (editingMsg) {
      const target = editingMsg;
      setEditingMsg(null);
      setText('');
      onTypingChange(false);
      const err = await onEditMessage(target, body);
      if (err) setError(err);
      return;
    }

    const replyId = replyingTo?.id ?? null;
    setText('');
    setReplyingTo(null);
    onTypingChange(false);
    const err = await onSendText(body, isQuestionMode ? 'question' : 'text', replyId);
    if (err) setError(err);
    else setIsQuestionMode(false);
  };

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>, kind: 'photo' | 'video') => {
    const picked = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (picked.length === 0) return;
    setError(null);

    if (kind === 'photo' && picked.length > 1) {
      const caption = text;
      setText('');
      const err = await onSendMultiplePhotos(picked, caption);
      if (err) setError(err);
      return;
    }

    const err = await onSendMedia(picked[0], kind, text);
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

      {/* Chat Wallpaper Picker Modal */}
      <ChatWallpaperModal
        open={showWallpaperModal}
        prefs={wallpaperPrefs}
        customUrl={customWallpaperUrl}
        onSelect={(id: WallpaperId) => updateWallpaperPrefs({ ...wallpaperPrefs, id })}
        onChangeDim={(dim) => updateWallpaperPrefs({ ...wallpaperPrefs, dim })}
        onUploadCustom={async (file) => {
          const url = await saveCustomWallpaper(file);
          if (url) {
            setCustomWallpaperUrl(url);
            updateWallpaperPrefs({ ...wallpaperPrefs, id: 'custom' });
          }
        }}
        onClearCustom={() => {
          setCustomWallpaperUrl(null);
          updateWallpaperPrefs({ ...wallpaperPrefs, id: 'default' });
        }}
        onClose={() => setShowWallpaperModal(false)}
      />

      {/* Dismiss WhatsApp selection mode when tapping backdrop */}
      {actionSheetMsg && !reactionPickerForMsg && (
        <div
          aria-hidden="true"
          onClick={() => {
            setShowSelectionMenu(false);
            setReactionPickerForMsg(null);
            setActionSheetMsg(null);
          }}
          className="fixed inset-0 z-10 bg-transparent"
        />
      )}

      {/* Upgraded Swipeable Fullscreen Photo Gallery Lightbox */}
      <MediaLightbox
        items={lightboxIndex !== null ? galleryPhotos : []}
        activeIndex={lightboxIndex ?? 0}
        savingLabel={savingNotice}
        onChangeIndex={setLightboxIndex}
        onSave={(item) =>
          void handleSaveCrossOriginPhoto(item.url, `journey-photo-${item.id.slice(0, 8)}.jpg`)
        }
        onClose={() => setLightboxIndex(null)}
      />

      {/* Partner Avatar Fullscreen Preview */}
      {avatarLightboxUrl && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setAvatarLightboxUrl(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/92 p-5"
        >
          <button
            type="button"
            onClick={() => setAvatarLightboxUrl(null)}
            aria-label="Close photo"
            className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-white"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={avatarLightboxUrl}
            alt="Profile photo"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[80dvh] max-w-full rounded-[20px] object-contain"
          />
        </div>
      )}

      {/* Compact WhatsApp-style Top Bar -> seamlessly becomes Contextual Selection Bar on Long-Press! */}
      {(() => {
        const displayPartner = partnerNickname?.trim() || partnerStatus.name || 'Partner';
        if (actionSheetMsg) {
          const selIsMine =
            (currentUserId && actionSheetMsg.sender_id === currentUserId) ||
            (!actionSheetMsg.sender_id && actionSheetMsg.sender_name === currentSenderName);
          const selCanEdit =
            selIsMine && (actionSheetMsg.kind === 'text' || actionSheetMsg.kind === 'question');
          const selIsStarred = (actionSheetMsg.starred_by ?? []).includes(actorId);
          return (
            <div className="relative z-30 shrink-0 border-b border-[var(--border)] bg-[#14201A] px-2 pt-[max(0.5rem,var(--safe-top))] pb-2 text-[#EEE9DB] shadow-md">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Cancel selection"
                    onClick={() => {
                      setShowSelectionMenu(false);
                      setReactionPickerForMsg(null);
                      setShowEmojiPicker(false);
                      setEmojiSearchOpen(false);
                      setEmojiSearch('');
                      setActionSheetMsg(null);
                    }}
                    className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-white/10"
                  >
                    <ArrowLeft className="h-5 w-5" />
                  </button>
                  <span className="font-display text-[19px] tabular-nums">1</span>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label="Reply to selected message"
                    onClick={() => {
                      const target = actionSheetMsg;
                      setActionSheetMsg(null);
                      setShowSelectionMenu(false);
                      triggerReply(target);
                    }}
                    className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-white/10"
                  >
                    <Reply className="h-5 w-5" />
                  </button>
                  {selCanEdit && (
                    <button
                      type="button"
                      aria-label="Edit selected message"
                      onClick={() => {
                        const target = actionSheetMsg;
                        setActionSheetMsg(null);
                        setShowSelectionMenu(false);
                        setReplyingTo(null);
                        setEditingMsg(target);
                        setText(target.body || '');
                        window.setTimeout(() => inputRef.current?.focus(), 60);
                      }}
                      className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-white/10"
                    >
                      <Pencil className="h-4.5 w-4.5" />
                    </button>
                  )}
                  {selIsMine && (
                    <button
                      type="button"
                      aria-label="Delete selected message"
                      onClick={() => {
                        const target = actionSheetMsg;
                        setActionSheetMsg(null);
                        setShowSelectionMenu(false);
                        setDeleteTarget(target);
                      }}
                      className="flex h-9 w-9 items-center justify-center rounded-full text-rose-300 hover:bg-white/10"
                    >
                      <Trash2 className="h-5 w-5" />
                    </button>
                  )}
                  <div className="relative">
                    <button
                      type="button"
                      aria-label="More message options"
                      onClick={() => setShowSelectionMenu((v) => !v)}
                      className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-white/10"
                    >
                      <MoreVertical className="h-5 w-5" />
                    </button>
                    {showSelectionMenu && (
                      <div className="absolute right-0 top-10 z-40 min-w-[180px] overflow-hidden rounded-[16px] border border-[var(--border)] bg-[var(--surface)] py-1 text-[var(--text)] shadow-2xl">
                        {actionSheetMsg.body?.trim() && (
                          <button
                            type="button"
                            onClick={() => {
                              if (navigator.clipboard) {
                                void navigator.clipboard.writeText(actionSheetMsg.body);
                                setSavingNotice('Copied');
                                window.setTimeout(() => setSavingNotice(null), 1500);
                              }
                              setShowSelectionMenu(false);
                              setActionSheetMsg(null);
                            }}
                            className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-[13.5px] font-semibold hover:bg-[var(--accent-soft)]"
                          >
                            <Copy className="h-4 w-4 text-[var(--text-muted)]" />
                            Copy
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            void onTogglePin(actionSheetMsg);
                            setShowSelectionMenu(false);
                            setActionSheetMsg(null);
                          }}
                          className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-[13.5px] font-semibold hover:bg-[var(--accent-soft)]"
                        >
                          {actionSheetMsg.is_pinned ? (
                            <PinOff className="h-4 w-4 text-[var(--gold)]" />
                          ) : (
                            <Pin className="h-4 w-4 text-[var(--gold)]" />
                          )}
                          {actionSheetMsg.is_pinned ? 'Unpin' : 'Pin'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            void onToggleStar(actionSheetMsg);
                            setShowSelectionMenu(false);
                            setActionSheetMsg(null);
                          }}
                          className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-[13.5px] font-semibold hover:bg-[var(--accent-soft)]"
                        >
                          <Bookmark
                            className="h-4 w-4 text-[var(--gold)]"
                            fill={selIsStarred ? 'currentColor' : 'none'}
                          />
                          {selIsStarred ? 'Unsave' : 'Save'}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        }
        return (
          <div className="relative z-20 shrink-0 border-b border-[var(--border)] bg-[var(--surface)] px-2.5 pt-[max(0.5rem,var(--safe-top))] pb-2">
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
                  onClick={() => partnerAvatarUrl && setAvatarLightboxUrl(partnerAvatarUrl)}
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

              {/* Compact filter chips + Wallpaper button right in the header */}
              <div className="flex shrink-0 items-center gap-1">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'questions', label: 'Qs' },
                    { id: 'media', label: 'Media' },
                    { id: 'saved', label: 'Saved' },
                  ] as const
                ).map((f) => {
                  const active = filter === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setFilter(f.id)}
                      className="rounded-full border px-2 py-1 text-[11px] font-semibold transition"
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
                <button
                  type="button"
                  onClick={() => {
                    setMsgSearchOpen(true);
                    window.setTimeout(() => msgSearchInputRef.current?.focus(), 40);
                  }}
                  title="Search messages"
                  aria-label="Search messages"
                  className="flex h-7 w-7 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
                >
                  <Search className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowWallpaperModal(true)}
                  title="Chat wallpaper"
                  aria-label="Change chat wallpaper"
                  className="flex h-7 w-7 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
                >
                  <Palette className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
            {msgSearchOpen && (
              <div className="mt-1.5 flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--bg)] px-2 py-1">
                <button
                  type="button"
                  aria-label="Close message search"
                  onClick={() => {
                    setMsgSearchOpen(false);
                    setMsgSearchQuery('');
                    setMsgSearchIdx(0);
                  }}
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--surface)] hover:text-[var(--text)]"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <input
                  ref={msgSearchInputRef}
                  type="text"
                  autoFocus
                  value={msgSearchQuery}
                  onChange={(e) => setMsgSearchQuery(e.target.value)}
                  placeholder="Search messages…"
                  className="min-w-0 flex-1 bg-transparent text-[13px] text-[var(--text)] outline-none placeholder:text-[var(--text-muted)]"
                />
                {msgSearchQuery.trim() && (
                  <span className="shrink-0 text-[11px] font-semibold tabular-nums text-[var(--text-muted)]">
                    {searchMatches.length > 0
                      ? `${(msgSearchIdx % searchMatches.length) + 1}/${searchMatches.length}`
                      : '0'}
                  </span>
                )}
                {searchMatches.length > 1 && (
                  <>
                    <button
                      type="button"
                      aria-label="Previous match"
                      onClick={() =>
                        setMsgSearchIdx((i) => (i - 1 + searchMatches.length) % searchMatches.length)
                      }
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--surface)] hover:text-[var(--text)]"
                    >
                      <ChevronUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label="Next match"
                      onClick={() => setMsgSearchIdx((i) => (i + 1) % searchMatches.length)}
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--surface)] hover:text-[var(--text)]"
                    >
                      <ChevronDown className="h-4 w-4" />
                    </button>
                  </>
                )}
                {msgSearchQuery && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => {
                      setMsgSearchQuery('');
                      msgSearchInputRef.current?.focus();
                    }}
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[var(--text-muted)] hover:text-[var(--text)]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            )}
            {activePinned && (
              <div className="mt-1.5 flex items-center justify-between gap-2 rounded-[12px] border border-[var(--gold)]/45 bg-[var(--gold-soft)]/70 px-2.5 py-1.5">
                <button
                  type="button"
                  onClick={() => {
                    document
                      .getElementById(`msg-${activePinned.id}`)
                      ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    if (pinnedMessages.length > 1) {
                      setPinnedCycleIdx((i) => (i + 1) % pinnedMessages.length);
                    }
                  }}
                  className="flex min-w-0 flex-1 items-center gap-2 text-left"
                >
                  <Pin className="h-3.5 w-3.5 shrink-0 text-[var(--gold)]" />
                  <span className="min-w-0 flex-1 truncate text-[12px] font-semibold text-[var(--text)]">
                    {previewSnippet(activePinned)}
                  </span>
                  {pinnedMessages.length > 1 && (
                    <span className="shrink-0 text-[10px] font-bold tabular-nums text-[var(--gold)]">
                      {(pinnedCycleIdx % pinnedMessages.length) + 1}/{pinnedMessages.length}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  aria-label="Unpin message"
                  onClick={() => void onTogglePin(activePinned)}
                  className="shrink-0 p-0.5 text-[var(--text-muted)] hover:text-[var(--text)]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
            {syncing && (
              <div className="mt-1 flex items-center justify-center gap-1.5 text-[10.5px] font-semibold text-[var(--text-muted)]">
                <Loader2 className="h-3 w-3 animate-spin text-[var(--accent)]" />
                <span>Syncing latest messages…</span>
              </div>
            )}
          </div>
        );
      })()}

      {/* Single Inner Scrollable Messages List with Wallpaper + Floating ↓ Button */}
      <div
        className="relative flex-1 min-h-0 overflow-hidden"
        style={{ background: activeWallpaperBg }}
      >
        {wallpaperPrefs.id !== 'default' && wallpaperPrefs.dim > 0 && (
          <div
            className="pointer-events-none absolute inset-0"
            style={{ backgroundColor: `rgba(0, 0, 0, ${wallpaperPrefs.dim})` }}
            aria-hidden="true"
          />
        )}
        <div
          ref={listRef}
          className="relative z-10 h-full space-y-2.5 overflow-x-hidden overflow-y-auto px-3.5 py-2.5"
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
              : filter === 'saved'
              ? 'No saved messages yet. Long-press any message and tap “Save message”.'
              : 'No messages yet. Say Assalamu Alaikum, ask a question, or send a voice note.'}
          </div>
        ) : (
          renderedMessages
        )}
        {/* WhatsApp / Instagram style Partner DP + Animated Typing / Recording Dots Bubble */}
        {partnerStatus.online && (partnerStatus.typing || partnerStatus.recording) && (
          <div className="flex items-end gap-2 pt-0.5 pb-1 animate-[fadeIn_160ms_ease-out]">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[var(--border)] bg-[var(--accent-soft)] text-[11px] font-bold text-[var(--accent)] shadow-sm">
              {partnerAvatarUrl ? (
                <img
                  src={partnerAvatarUrl}
                  alt={partnerNickname?.trim() || partnerStatus.name || 'Partner'}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span>
                  {(partnerNickname?.trim() || partnerStatus.name || 'P')[0]?.toUpperCase()}
                </span>
              )}
            </div>
            <div className="inline-flex items-center gap-2 rounded-[18px] rounded-bl-[6px] border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 shadow-sm">
              {partnerStatus.recording ? (
                <>
                  <span className="h-2 w-2 rounded-full bg-red-500 animate-pulse" />
                  <span className="text-[12px] font-semibold text-red-500">
                    recording voice note…
                  </span>
                </>
              ) : (
                <div className="flex items-center gap-1 py-0.5" aria-label="Partner is typing">
                  <span className="typing-dot h-2 w-2 rounded-full bg-[var(--accent)]" />
                  <span className="typing-dot h-2 w-2 rounded-full bg-[var(--accent)]" />
                  <span className="typing-dot h-2 w-2 rounded-full bg-[var(--accent)]" />
                </div>
              )}
            </div>
          </div>
        )}
        <div ref={bottomRef} />
        </div>

        {/* Floating Jump-to-Bottom Button (like WhatsApp) */}
        {showJumpBottom && (
          <button
            type="button"
            aria-label="Scroll to latest messages"
            onClick={() => {
              const el = listRef.current;
              if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
            }}
            className="absolute bottom-3 right-3 z-20 flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] shadow-xl transition hover:border-[var(--accent)]"
          >
            <ArrowDown className="h-4.5 w-4.5" />
          </button>
        )}
      </div>

      {/* Subtle Photo Download / Copy Notice */}
      {savingNotice && lightboxIndex === null && (
        <div className="mx-2.5 mb-1 shrink-0 rounded-full bg-[var(--accent-soft)] px-3 py-1 text-center text-[11.5px] font-semibold text-[var(--accent)]">
          {savingNotice}
        </div>
      )}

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
              {uploadStatusText
                ? uploadStatusText
                : uploadProgress !== null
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
            {/* Editing Message Strip */}
            {editingMsg && (
              <div className="flex items-center justify-between gap-2 rounded-[12px] border-l-2 border-[var(--accent)] bg-[var(--accent-soft)]/60 px-3 py-1.5 text-[12px]">
                <div className="min-w-0">
                  <div className="font-semibold text-[var(--accent)]">Editing message</div>
                  <div className="truncate text-[var(--text-muted)]">{editingMsg.body}</div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEditingMsg(null);
                    setText('');
                  }}
                  aria-label="Cancel edit"
                  className="shrink-0 p-1 text-[var(--text-muted)] hover:text-[var(--text)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            {/* Replying-to preview strip */}
            {replyingTo && !editingMsg && (
              <div className="flex items-center justify-between gap-2 rounded-[12px] border-l-2 border-[var(--gold)] bg-[var(--bg)] px-3 py-1.5 text-[12px]">
                <div className="min-w-0">
                  <div className="font-semibold text-[var(--gold)]">
                    Replying to {getMsgSenderLabel(replyingTo)}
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
              multiple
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

            {/* Single Sleek WhatsApp-style Auto-Growing Textarea Pill + Mic/Send Circle */}
            <div className="flex items-end gap-1.5">
              <div
                className="relative flex min-h-[44px] flex-1 items-end rounded-[24px] border bg-[var(--bg)] pl-1 pr-1 py-0.5 transition-colors"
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
                  className="mb-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition"
                  style={
                    showEmojiPicker
                      ? { backgroundColor: 'var(--gold-soft)', color: 'var(--gold)' }
                      : { color: 'var(--text-muted)' }
                  }
                >
                  <Smile className="h-[19px] w-[19px]" />
                </button>

                <textarea
                  ref={inputRef}
                  rows={1}
                  value={text}
                  onChange={(e) => {
                    const val = e.target.value;
                    setText(val);
                    onTypingChange(val.trim().length > 0);
                  }}
                  onKeyDown={(e) => {
                    if (
                      e.key === 'Enter' &&
                      !e.shiftKey &&
                      typeof window !== 'undefined' &&
                      window.innerWidth >= 640
                    ) {
                      e.preventDefault();
                      if (text.trim() && !uploading) {
                        void handleSend(e as unknown as React.FormEvent);
                      }
                    }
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
                      ? `Reply to ${getMsgSenderLabel(replyingTo)}…`
                      : isQuestionMode
                      ? 'Ask a Deen question…'
                      : 'Message'
                  }
                  className="max-h-[96px] min-h-[38px] min-w-0 flex-1 resize-none overflow-y-auto bg-transparent px-1.5 py-2 text-[15px] leading-snug text-[var(--text)] placeholder:text-[var(--text-muted)] focus:outline-none"
                />

                <button
                  type="button"
                  onClick={() => setIsQuestionMode((v) => !v)}
                  title="Ask a Deen Question"
                  aria-label="Toggle Deen question mode"
                  className="mb-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition"
                  style={
                    isQuestionMode
                      ? { backgroundColor: 'var(--gold-soft)', color: 'var(--gold)' }
                      : { color: 'var(--text-muted)' }
                  }
                >
                  <HelpCircle className="h-[18px] w-[18px]" />
                </button>

                <div ref={attachMenuRef} className="relative mb-1">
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
                  className="btn-primary flex h-11 w-11 shrink-0 items-center justify-center p-0"
                  style={{ borderRadius: '9999px' }}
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
                  className="btn-primary flex h-11 w-11 shrink-0 items-center justify-center p-0"
                  style={{ borderRadius: '9999px' }}
                >
                  <Mic className="h-[19px] w-[19px]" />
                </button>
              )}
            </div>

            {/* WhatsApp-clean Emoji & All-Moods Sticker Drawer */}
            {showEmojiPicker &&
              (emojiSearchOpen && (pickerTab === 'emoji' || reactionPickerForMsg) ? (
                /* WhatsApp-exact compact search: single horizontal emoji strip + slim ← Search bar so chat stays wide open! */
                <div className="space-y-1 pt-0.5">
                  <div className="flex items-center gap-1 overflow-x-auto px-0.5 py-0.5">
                    {renderedEmojiSearchStrip}
                  </div>
                  <div className="flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--bg)] px-2 py-1">
                    <button
                      type="button"
                      aria-label="Back to all emojis"
                      onClick={() => {
                        setEmojiSearch('');
                        setEmojiSearchOpen(false);
                      }}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--text-muted)] transition hover:bg-[var(--surface)] hover:text-[var(--text)]"
                    >
                      <ArrowLeft className="h-4.5 w-4.5" />
                    </button>
                    <input
                      ref={emojiSearchInputRef}
                      type="text"
                      autoFocus
                      value={emojiSearch}
                      onChange={(e) => setEmojiSearch(e.target.value)}
                      placeholder="Search emoji and stickers"
                      className="w-full bg-transparent text-[14px] text-[var(--text)] outline-none placeholder:text-[var(--text-muted)]"
                    />
                    {emojiSearch && (
                      <button
                        type="button"
                        aria-label="Clear search"
                        onClick={() => {
                          setEmojiSearch('');
                          emojiSearchInputRef.current?.focus();
                        }}
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--surface)] hover:text-[var(--text)]"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="rounded-[16px] border border-[var(--border)] bg-[var(--bg)] p-2.5">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      {(pickerTab === 'emoji' || reactionPickerForMsg) && (
                        <button
                          type="button"
                          aria-label="Search emojis"
                          onClick={() => {
                            setEmojiSearchOpen(true);
                            window.setTimeout(() => emojiSearchInputRef.current?.focus(), 40);
                          }}
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--surface)] text-[var(--text-muted)] transition hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]"
                        >
                          <Search className="h-4 w-4" />
                        </button>
                      )}
                      {reactionPickerForMsg ? (
                        <span className="rounded-full bg-[var(--gold-soft)] px-3 py-1 text-[11.5px] font-semibold text-[var(--gold)]">
                          React to {getMsgSenderLabel(reactionPickerForMsg)}
                        </span>
                      ) : (
                        (['emoji', 'sticker'] as const).map((t) => (
                          <button
                            key={t}
                            type="button"
                            onClick={() => {
                              setPickerTab(t);
                              setEmojiSearchOpen(false);
                              setEmojiSearch('');
                            }}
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
                    <div className="flex items-center gap-1">
                      {!reactionPickerForMsg && text.length > 0 && (
                        <button
                          type="button"
                          aria-label="Delete last character"
                          onClick={() =>
                            setText((prev) => Array.from(prev).slice(0, -1).join(''))
                          }
                          className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-[var(--surface)] hover:text-[var(--text)]"
                        >
                          <Delete className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        aria-label="Close picker"
                        onClick={() => {
                          setShowEmojiPicker(false);
                          setEmojiSearchOpen(false);
                          setEmojiSearch('');
                          if (reactionPickerForMsg) {
                            setReactionPickerForMsg(null);
                            setActionSheetMsg(null);
                          }
                        }}
                        className="p-1 text-[var(--text-muted)] hover:text-[var(--text)]"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {pickerTab === 'emoji' || reactionPickerForMsg ? (
                    /* Continuous Scrollable Emoji Grid — zero bulky category pills! */
                    <div className="max-h-[245px] space-y-2 overflow-y-auto pr-0.5">
                      {renderedEmojiContent}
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
              ))}

          </form>
        )}
      </div>
    </div>
  );
};

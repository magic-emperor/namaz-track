import { useCallback, useEffect, useRef, useState } from 'react';
import type { RealtimeChannel, User } from '@supabase/supabase-js';
import { MEDIA_LIMITS, type ChatKind, type ChatMessage, type NotificationPrefs, type SharedQuote } from '../types';
import { supabase } from '../lib/supabase';
import {
  compressImage,
  deleteChatMedia,
  formatBytes,
  getSignedMediaUrl,
  uploadChatMedia,
  validateMediaFile,
} from '../lib/media';
import {
  isSafeRelayChunkPath,
  purgeSafeVideoRelayChunks,
  uploadVideoRelay,
} from '../lib/videoRelay';
import { saveVideoToVault } from '../lib/videoVault';
import { playGentleAlarmChime, sendBrowserNotification } from '../lib/times';

const DEMO_CHAT_KEY = 'journey-demo-chat-v1';
const CHAT_CACHE_KEY = 'journey-chat-cache-v1';
const TOAST_FADE_MS = 650;
const PAGE_SIZE = 500;
const MAX_CACHED_MESSAGES = 300;
const PARTNER_ALIVE_MS = 45_000;

interface ToastNotice {
  id: string;
  title: string;
  body: string;
  closing?: boolean;
}

interface UseChatParams {
  user: User | null;
  senderName: string;
  demoMode: boolean;
  isChatOpen: boolean;
  notifPrefs: NotificationPrefs;
}

function readChatCache(): { messages: ChatMessage[]; sharedQuotes: SharedQuote[] } {
  try {
    const raw = localStorage.getItem(CHAT_CACHE_KEY);
    if (!raw) return { messages: [], sharedQuotes: [] };
    const parsed = JSON.parse(raw) as {
      messages?: ChatMessage[];
      sharedQuotes?: SharedQuote[];
    };
    return {
      messages: Array.isArray(parsed.messages) ? parsed.messages : [],
      sharedQuotes: Array.isArray(parsed.sharedQuotes) ? parsed.sharedQuotes : [],
    };
  } catch {
    return { messages: [], sharedQuotes: [] };
  }
}

function writeChatCache(messages: ChatMessage[], sharedQuotes: SharedQuote[]): void {
  try {
    const trimmed = messages.slice(-MAX_CACHED_MESSAGES);
    localStorage.setItem(
      CHAT_CACHE_KEY,
      JSON.stringify({ messages: trimmed, sharedQuotes: sharedQuotes.slice(0, 150) })
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function useChat({ user, senderName, demoMode, isChatOpen, notifPrefs }: UseChatParams) {
  const [messages, setMessages] = useState<ChatMessage[]>(() =>
    demoMode ? [] : readChatCache().messages
  );
  const [sharedQuotes, setSharedQuotes] = useState<SharedQuote[]>(() =>
    demoMode ? [] : readChatCache().sharedQuotes
  );
  const [hasMoreOlder, setHasMoreOlder] = useState<boolean>(false);
  const [loadingOlder, setLoadingOlder] = useState<boolean>(false);
  const [mediaUrls, setMediaUrls] = useState<Record<string, string>>({});
  const [unreadChat, setUnreadChat] = useState<number>(0);
  const [unreadQuotes, setUnreadQuotes] = useState<number>(0);
  const [toast, setToast] = useState<ToastNotice | null>(null);
  const [uploading, setUploading] = useState<boolean>(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadStatusText, setUploadStatusText] = useState<string | null>(null);
  const uploadQueueRef = useRef<boolean>(false);

  const [partnerStatus, setPartnerStatus] = useState<{
    online: boolean;
    name: string;
    typing: boolean;
    recording: boolean;
  }>({ online: false, name: '', typing: false, recording: false });

  const presenceChannelRef = useRef<RealtimeChannel | null>(null);
  const partnerLastSeenMsRef = useRef<number>(0);
  const partnerPresenceOnlineRef = useRef<boolean>(false);
  const activityClearTimerRef = useRef<number | null>(null);
  const toastHideTimerRef = useRef<number | null>(null);
  const toastRemoveTimerRef = useRef<number | null>(null);

  // Refs prevent Realtime WebSocket teardown when opening Chat or toggling preferences!
  const isChatOpenRef = useRef<boolean>(isChatOpen);
  const notifPrefsRef = useRef<NotificationPrefs>(notifPrefs);
  const lastTypingSentAtRef = useRef<number>(0);
  const lastTypingStateRef = useRef<boolean>(false);
  const typingIdleTimerRef = useRef<number | null>(null);
  const [syncing, setSyncing] = useState<boolean>(false);

  useEffect(() => {
    isChatOpenRef.current = isChatOpen;
  }, [isChatOpen]);

  useEffect(() => {
    notifPrefsRef.current = notifPrefs;
  }, [notifPrefs]);

  // Keep offline cache fresh whenever messages/quotes change
  useEffect(() => {
    if (demoMode || messages.length === 0) return;
    writeChatCache(messages, sharedQuotes);
  }, [demoMode, messages, sharedQuotes]);

  const markPartnerAlive = useCallback((name?: string, typing?: boolean, recording?: boolean) => {
    partnerLastSeenMsRef.current = Date.now();
    setPartnerStatus((prev) => ({
      online: true,
      name: name || prev.name,
      typing: typing !== undefined ? typing : prev.typing,
      recording: recording !== undefined ? recording : prev.recording,
    }));

    if (typing || recording) {
      if (activityClearTimerRef.current !== null) {
        window.clearTimeout(activityClearTimerRef.current);
      }
      activityClearTimerRef.current = window.setTimeout(() => {
        setPartnerStatus((prev) => ({ ...prev, typing: false, recording: false }));
        activityClearTimerRef.current = null;
      }, 4500);
    }
  }, []);

  const clearToastTimers = useCallback(() => {
    if (toastHideTimerRef.current !== null) {
      window.clearTimeout(toastHideTimerRef.current);
      toastHideTimerRef.current = null;
    }
    if (toastRemoveTimerRef.current !== null) {
      window.clearTimeout(toastRemoveTimerRef.current);
      toastRemoveTimerRef.current = null;
    }
  }, []);

  const dismissToast = useCallback(() => {
    if (toastHideTimerRef.current !== null) {
      window.clearTimeout(toastHideTimerRef.current);
      toastHideTimerRef.current = null;
    }
    setToast((prev) => (prev ? { ...prev, closing: true } : null));
    if (toastRemoveTimerRef.current !== null) {
      window.clearTimeout(toastRemoveTimerRef.current);
    }
    toastRemoveTimerRef.current = window.setTimeout(() => {
      setToast((prev) => (prev?.closing ? null : prev));
      toastRemoveTimerRef.current = null;
    }, TOAST_FADE_MS);
  }, []);

  const showToast = useCallback(
    (title: string, body: string, durationSec?: number) => {
      clearToastTimers();
      const notice: ToastNotice = { id: String(Date.now()), title, body, closing: false };
      setToast(notice);
      toastHideTimerRef.current = window.setTimeout(() => {
        setToast((prev) => (prev?.id === notice.id ? { ...prev, closing: true } : prev));
        toastRemoveTimerRef.current = window.setTimeout(() => {
          setToast((prev) => (prev?.id === notice.id ? null : prev));
          toastRemoveTimerRef.current = null;
        }, TOAST_FADE_MS);
        toastHideTimerRef.current = null;
      }, (durationSec ?? notifPrefs.durationSec) * 1000);
    },
    [clearToastTimers, notifPrefs.durationSec]
  );

  useEffect(() => () => clearToastTimers(), [clearToastTimers]);

  const loadSignedUrlsFor = useCallback(async (items: ChatMessage[]) => {
    const paths = new Set<string>();
    for (const m of items) {
      if (m.media_path && !isSafeRelayChunkPath(m.media_path)) paths.add(m.media_path);
      if (m.video_relay?.thumbPath) paths.add(m.video_relay.thumbPath);
    }
    if (paths.size === 0) return;

    const updates: Record<string, string> = {};
    await Promise.all(
      Array.from(paths).map(async (p) => {
        const url = await getSignedMediaUrl(p);
        if (url) updates[p] = url;
      })
    );

    if (Object.keys(updates).length > 0) {
      setMediaUrls((prev) => ({ ...prev, ...updates }));
    }
  }, []);

  const loadAll = useCallback(async () => {
    if (demoMode) {
      try {
        const raw = localStorage.getItem(DEMO_CHAT_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as {
            messages: ChatMessage[];
            sharedQuotes: SharedQuote[];
          };
          setMessages(parsed.messages ?? []);
          setSharedQuotes(parsed.sharedQuotes ?? []);
          return;
        }
      } catch {
        // Ignore
      }
      setMessages([
        {
          id: 'demo-chat-1',
          sender_name: 'Mehnaz',
          kind: 'question',
          body: 'Assalamu Alaikum! Should we read Surah Al-Mulk together every night at 9:30 PM?',
          created_at: new Date(Date.now() - 3600 * 1000 * 2).toISOString(),
        },
        {
          id: 'demo-chat-2',
          sender_name: 'Faizan',
          kind: 'text',
          body: 'Wa Alaikum Assalam! Yes, inshaAllah — I set a daily alarm for 9:30 PM.',
          created_at: new Date(Date.now() - 3600 * 1000).toISOString(),
        },
      ]);
      return;
    }

    if (!user || !supabase) return;
    setSyncing(true);
    try {
      // Fetch NEWEST messages first (descending) then reverse so NO recent chats are ever cut off!
      const [mRes, qRes] = await Promise.all([
        supabase
          .from('chat_messages')
          .select('*')
          .order('created_at', { ascending: false })
          .range(0, PAGE_SIZE - 1),
        supabase.from('shared_quotes').select('*').order('created_at', { ascending: false }).limit(150),
      ]);

      if (!mRes.error && mRes.data) {
        const descList = mRes.data as ChatMessage[];
        setHasMoreOlder(descList.length === PAGE_SIZE);
        const chronList = [...descList].reverse();
        setMessages((prev) => {
          // Merge by id so live incoming messages during fetch are never lost
          const byId = new Map<string, ChatMessage>();
          for (const m of prev) byId.set(m.id, m);
          for (const m of chronList) byId.set(m.id, m);
          return Array.from(byId.values()).sort((a, b) =>
            a.created_at.localeCompare(b.created_at)
          );
        });
        void loadSignedUrlsFor(chronList);
      }
      if (!qRes.error && qRes.data) {
        setSharedQuotes(qRes.data as SharedQuote[]);
      }
    } finally {
      setSyncing(false);
    }
  }, [demoMode, loadSignedUrlsFor, user]);

  const loadOlderMessages = useCallback(async () => {
    if (demoMode || !user || !supabase || loadingOlder || messages.length === 0) return;
    const oldest = messages[0]?.created_at;
    if (!oldest) return;
    setLoadingOlder(true);
    try {
      const { data, error } = await supabase
        .from('chat_messages')
        .select('*')
        .lt('created_at', oldest)
        .order('created_at', { ascending: false })
        .range(0, PAGE_SIZE - 1);
      if (!error && data) {
        const descOlder = data as ChatMessage[];
        setHasMoreOlder(descOlder.length === PAGE_SIZE);
        if (descOlder.length > 0) {
          const olderChron = [...descOlder].reverse();
          setMessages((prev) => {
            const seenIds = new Set(prev.map((m) => m.id));
            return [...olderChron.filter((m) => !seenIds.has(m.id)), ...prev];
          });
          void loadSignedUrlsFor(olderChron);
        }
      }
    } finally {
      setLoadingOlder(false);
    }
  }, [demoMode, loadSignedUrlsFor, loadingOlder, messages, user]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (isChatOpen) setUnreadChat(0);
  }, [isChatOpen]);

  // Periodically check partner heartbeat timeout so offline accurately reflects inactivity
  useEffect(() => {
    const interval = window.setInterval(() => {
      const recentlyAlive = Date.now() - partnerLastSeenMsRef.current < PARTNER_ALIVE_MS;
      if (!partnerPresenceOnlineRef.current && !recentlyAlive) {
        setPartnerStatus((prev) =>
          prev.online ? { ...prev, online: false, typing: false, recording: false } : prev
        );
      }
    }, 10_000);
    return () => window.clearInterval(interval);
  }, []);

  // Mark all incoming partner messages as "seen" atomically via Postgres RPC
  const markUnseenAsRead = useCallback(async () => {
    if (!isChatOpen || demoMode || !user || !supabase) return;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;

    const unseen = messages.filter(
      (m) => m.sender_id && m.sender_id !== user.id && !(m.seen_by ?? []).includes(user.id)
    );
    if (unseen.length === 0) return;

    const client = supabase;
    const ids = new Set(unseen.map((m) => m.id));
    setMessages((prev) =>
      prev.map((x) =>
        ids.has(x.id)
          ? { ...x, seen_by: Array.from(new Set([...(x.seen_by ?? []), user.id])) }
          : x
      )
    );

    const { error } = await client.rpc('mark_all_chat_seen');
    if (error) {
      await Promise.all(
        unseen.map(async (m) => {
          const nextSeen = Array.from(new Set([...(m.seen_by ?? []), user.id]));
          await client.from('chat_messages').update({ seen_by: nextSeen }).eq('id', m.id);
        })
      );
    }
  }, [demoMode, isChatOpen, messages, user]);

  useEffect(() => {
    void markUnseenAsRead();
  }, [markUnseenAsRead]);

  // Refresh silently when tab wakes up or regains network (even if Chat was already open)
  useEffect(() => {
    if (demoMode || !user) return;
    const onWake = () => {
      if (document.visibilityState === 'hidden') return;
      void loadAll();
      if (isChatOpenRef.current) void markUnseenAsRead();
    };
    window.addEventListener('focus', onWake);
    window.addEventListener('online', onWake);
    document.addEventListener('visibilitychange', onWake);
    return () => {
      window.removeEventListener('focus', onWake);
      window.removeEventListener('online', onWake);
      document.removeEventListener('visibilitychange', onWake);
    };
  }, [demoMode, loadAll, markUnseenAsRead, user]);

  // Combined Realtime Presence + Broadcast (instant typing, recording & heartbeat!)
  useEffect(() => {
    if (demoMode || !user || !supabase) return;
    const client = supabase;

    const channel = client.channel('journey-presence', {
      config: { presence: { key: user.id }, broadcast: { self: false } },
    });
    presenceChannelRef.current = channel;

    const syncPresence = () => {
      const state = channel.presenceState<{
        name?: string;
        typing?: boolean;
        recording?: boolean;
      }>();
      let foundOnline = false;
      let foundName = '';
      let foundTyping = false;
      let foundRecording = false;

      for (const [key, metas] of Object.entries(state)) {
        if (key === user.id || !Array.isArray(metas) || metas.length === 0) continue;
        foundOnline = true;
        const latest = metas[metas.length - 1];
        if (latest?.name) foundName = latest.name;
        if (latest?.typing) foundTyping = true;
        if (latest?.recording) foundRecording = true;
      }

      partnerPresenceOnlineRef.current = foundOnline;
      if (foundOnline) {
        markPartnerAlive(foundName, foundTyping, foundRecording);
      } else if (Date.now() - partnerLastSeenMsRef.current >= PARTNER_ALIVE_MS) {
        setPartnerStatus((prev) => ({
          ...prev,
          online: false,
          typing: false,
          recording: false,
        }));
      }
    };

    channel
      .on('presence', { event: 'sync' }, syncPresence)
      .on('presence', { event: 'join' }, syncPresence)
      .on('presence', { event: 'leave' }, syncPresence)
      .on('broadcast', { event: 'activity' }, (msg) => {
        const payload = msg.payload as {
          userId?: string;
          name?: string;
          typing?: boolean;
          recording?: boolean;
        };
        if (!payload || payload.userId === user.id) return;
        markPartnerAlive(payload.name, Boolean(payload.typing), Boolean(payload.recording));
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          void channel.track({
            name: senderName,
            typing: false,
            recording: false,
            at: Date.now(),
          });
          void channel.send({
            type: 'broadcast',
            event: 'activity',
            payload: { userId: user.id, name: senderName, typing: false, recording: false },
          });
        }
      });

    // Heartbeat broadcast every 15s while app is active so presence never falsely shows offline
    const hb = window.setInterval(() => {
      if (document.visibilityState === 'hidden') return;
      void channel.send({
        type: 'broadcast',
        event: 'activity',
        payload: { userId: user.id, name: senderName },
      });
    }, 15_000);

    return () => {
      window.clearInterval(hb);
      if (activityClearTimerRef.current !== null) {
        window.clearTimeout(activityClearTimerRef.current);
      }
      presenceChannelRef.current = null;
      void client.removeChannel(channel);
    };
  }, [demoMode, markPartnerAlive, senderName, user]);

  // Throttled typing/recording signal — eliminates network spam on every keystroke!
  const sendActivitySignal = useCallback(
    (typing: boolean, recording: boolean) => {
      const ch = presenceChannelRef.current;
      if (!ch || demoMode || !user) return;

      const now = Date.now();
      if (typing && !recording) {
        if (typingIdleTimerRef.current !== null) {
          window.clearTimeout(typingIdleTimerRef.current);
        }
        typingIdleTimerRef.current = window.setTimeout(() => {
          lastTypingStateRef.current = false;
          typingIdleTimerRef.current = null;
          void ch.send({
            type: 'broadcast',
            event: 'activity',
            payload: { userId: user.id, name: senderName, typing: false, recording: false },
          });
        }, 2200);

        if (lastTypingStateRef.current && now - lastTypingSentAtRef.current < 2500) {
          return;
        }
        lastTypingStateRef.current = true;
        lastTypingSentAtRef.current = now;
        void ch.send({
          type: 'broadcast',
          event: 'activity',
          payload: { userId: user.id, name: senderName, typing: true, recording: false },
        });
        return;
      }

      if (!typing && !recording && !lastTypingStateRef.current) return;
      if (!typing && typingIdleTimerRef.current !== null) {
        window.clearTimeout(typingIdleTimerRef.current);
        typingIdleTimerRef.current = null;
      }
      lastTypingStateRef.current = typing;
      lastTypingSentAtRef.current = now;
      void ch.send({
        type: 'broadcast',
        event: 'activity',
        payload: { userId: user.id, name: senderName, typing, recording },
      });
    },
    [demoMode, senderName, user]
  );

  const setTyping = useCallback(
    (isTyping: boolean) => sendActivitySignal(isTyping, false),
    [sendActivitySignal]
  );

  const setRecordingStatus = useCallback(
    (isRecording: boolean) => sendActivitySignal(false, isRecording),
    [sendActivitySignal]
  );

  // Supabase Realtime subscriptions — stays connected PERMANENTLY (no teardown on tab/pref changes!)
  useEffect(() => {
    if (demoMode || !user || !supabase) return;
    const client = supabase;

    const channel = client
      .channel('journey-live-updates')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'chat_messages' },
        (payload) => {
          const msg = payload.new as ChatMessage;
          setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
          const pathToSign =
            msg.media_path && !isSafeRelayChunkPath(msg.media_path)
              ? msg.media_path
              : msg.video_relay?.thumbPath ?? null;
          if (pathToSign) {
            void getSignedMediaUrl(pathToSign).then((url) => {
              if (url) {
                setMediaUrls((prev) => ({ ...prev, [pathToSign]: url }));
              }
            });
          }
          if (msg.sender_id !== user.id) {
            markPartnerAlive(msg.sender_name, false, false);
            if (!isChatOpenRef.current) setUnreadChat((c) => c + 1);
            const prefs = notifPrefsRef.current;
            const isQ = msg.kind === 'question';
            const shouldNotify = isQ ? prefs.deenQuestions : prefs.chatMessages;
            if (shouldNotify) {
              const rawPreview =
                msg.kind === 'photo'
                  ? 'Sent a photo'
                  : msg.kind === 'video'
                  ? 'Sent a video'
                  : msg.kind === 'voice'
                  ? 'Sent a voice note'
                  : msg.kind === 'sticker'
                  ? `Sent a sticker: ${msg.body}`
                  : msg.body;
              const preview = prefs.showPreview ? rawPreview : 'Open to view';
              const title = isQ ? `New question from ${msg.sender_name}` : `${msg.sender_name}`;
              showToast(title, preview);
              if (prefs.soundEnabled) playGentleAlarmChime(prefs.soundTone);
              sendBrowserNotification(title, preview, `chat-${msg.id}`);
            }
          }
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'chat_messages' },
        (payload) => {
          const updated = payload.new as ChatMessage;
          setMessages((prev) =>
            prev.map((m) => (m.id === updated.id ? { ...m, ...updated } : m))
          );
        }
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'chat_messages' },
        (payload) => {
          const oldId = (payload.old as { id?: string })?.id;
          if (oldId) setMessages((prev) => prev.filter((m) => m.id !== oldId));
        }
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'shared_quotes' },
        (payload) => {
          const q = payload.new as SharedQuote;
          setSharedQuotes((prev) => (prev.some((x) => x.id === q.id) ? prev : [q, ...prev]));
          if (q.author_id !== user.id) {
            setUnreadQuotes((c) => c + 1);
            const prefs = notifPrefsRef.current;
            if (prefs.newQuotes) {
              const body = prefs.showPreview ? q.text : 'Tap to read';
              showToast(`New quote from ${q.author_name}`, body);
              if (prefs.soundEnabled) playGentleAlarmChime(prefs.soundTone);
              sendBrowserNotification(`New quote from ${q.author_name}`, body, `quote-${q.id}`);
            }
          }
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          void loadAll();
        }
      });

    return () => {
      if (typingIdleTimerRef.current !== null) {
        window.clearTimeout(typingIdleTimerRef.current);
        typingIdleTimerRef.current = null;
      }
      void client.removeChannel(channel);
    };
  }, [demoMode, loadAll, markPartnerAlive, showToast, user]);

  const persistDemo = (nextMsgs: ChatMessage[], nextQuotes: SharedQuote[]) => {
    if (!demoMode) return;
    try {
      localStorage.setItem(
        DEMO_CHAT_KEY,
        JSON.stringify({ messages: nextMsgs, sharedQuotes: nextQuotes })
      );
    } catch {
      // Ignore
    }
  };

  const sendTextMessage = useCallback(
    async (
      body: string,
      kind: Extract<ChatKind, 'text' | 'question' | 'sticker'> = 'text',
      replyToId?: string | null
    ): Promise<string | null> => {
      const clean = body.trim();
      if (!clean) return null;

      if (demoMode) {
        const created: ChatMessage = {
          id: `demo-chat-${Date.now()}`,
          sender_name: senderName,
          kind,
          body: clean,
          reply_to_id: replyToId ?? null,
          reactions: {},
          seen_by: [],
          created_at: new Date().toISOString(),
        };
        const next = [...messages, created];
        setMessages(next);
        persistDemo(next, sharedQuotes);
        return null;
      }

      if (!supabase || !user) return 'Not signed in.';
      const { data, error } = await supabase
        .from('chat_messages')
        .insert({
          sender_name: senderName,
          kind,
          body: clean,
          reply_to_id: replyToId ?? null,
        })
        .select()
        .single();
      if (error || !data) return error?.message ?? 'Could not send message.';
      const msg = data as ChatMessage;
      setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
      return null;
    },
    [demoMode, messages, senderName, sharedQuotes, user]
  );

  const sendMediaMessage = useCallback(
    async (
      rawFile: File | Blob,
      kind: 'photo' | 'video' | 'voice',
      caption = '',
      durationSec?: number
    ): Promise<string | null> => {
      // Video uses temporary chunked relay (up to 250 MB, auto-deleted ONLY after download).
      // Photos & voice notes stay strictly unchanged and permanent in Supabase Storage!
      if (kind === 'video') {
        if (rawFile.size > MEDIA_LIMITS.relayVideoBytes) {
          return `Video is too large (${formatBytes(rawFile.size)}). Max relay size is 250 MB.`;
        }
      } else {
        const sizeErr = validateMediaFile(rawFile, kind);
        if (sizeErr) return sizeErr;
      }

      if (demoMode) {
        const objectUrl = URL.createObjectURL(rawFile);
        const fakePath = `demo-${Date.now()}`;
        setMediaUrls((prev) => ({ ...prev, [fakePath]: objectUrl }));
        const created: ChatMessage = {
          id: `demo-chat-${Date.now()}`,
          sender_name: senderName,
          kind,
          body: caption.trim(),
          media_path: fakePath,
          media_mime: rawFile.type || (kind === 'voice' ? 'audio/webm' : 'application/octet-stream'),
          media_size: rawFile.size,
          duration_sec: durationSec ?? null,
          created_at: new Date().toISOString(),
        };
        const next = [...messages, created];
        setMessages(next);
        persistDemo(next, sharedQuotes);
        return null;
      }

      if (!supabase || !user) return 'Not signed in.';
      setUploading(true);
      setUploadProgress(kind === 'video' ? 0 : null);
      try {
        // Video-only chunked temporary relay path
        if (kind === 'video') {
          const uploaded = await uploadVideoRelay(user.id, rawFile, (pct) => {
            setUploadProgress(pct);
          });
          if (uploaded.error || !uploaded.relay) {
            return uploaded.error ?? 'Could not upload video.';
          }

          const { data, error } = await supabase
            .from('chat_messages')
            .insert({
              sender_name: senderName,
              kind: 'video',
              body: caption.trim(),
              media_path: uploaded.thumbPath,
              media_mime: uploaded.mime,
              media_size: rawFile.size,
              duration_sec: durationSec ?? null,
              video_relay: uploaded.relay,
            })
            .select()
            .single();

          if (error || !data) {
            await purgeSafeVideoRelayChunks(uploaded.relay.chunks);
            return error?.message ?? 'Could not save video message.';
          }

          const msg = data as ChatMessage;
          // Save sender's own copy immediately in local IndexedDB so sender replays offline!
          void saveVideoToVault(msg.id, rawFile, uploaded.mime);
          setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
          if (uploaded.thumbPath) {
            const signedThumb = await getSignedMediaUrl(uploaded.thumbPath);
            if (signedThumb) {
              setMediaUrls((prev) => ({ ...prev, [uploaded.thumbPath!]: signedThumb }));
            }
          }
          return null;
        }

        // Photos & voice notes — STRICTLY permanent direct uploads (never auto-deleted!)
        const blobToUpload =
          kind === 'photo' && rawFile instanceof File ? await compressImage(rawFile) : rawFile;
        const mime =
          kind === 'photo' && blobToUpload.type === 'image/jpeg'
            ? 'image/jpeg'
            : rawFile.type || (kind === 'voice' ? 'audio/webm' : 'image/jpeg');
        const ext =
          mime.includes('jpeg') || mime.includes('jpg')
            ? 'jpg'
            : mime.includes('png')
            ? 'png'
            : mime.includes('webp')
            ? 'webp'
            : mime.includes('ogg')
            ? 'ogg'
            : mime.includes('mpeg')
            ? 'mp3'
            : 'webm';

        const uploaded = await uploadChatMedia(user.id, blobToUpload, ext, mime);
        if (uploaded.error) return uploaded.error;

        const { data, error } = await supabase
          .from('chat_messages')
          .insert({
            sender_name: senderName,
            kind,
            body: caption.trim(),
            media_path: uploaded.path,
            media_mime: mime,
            media_size: uploaded.size,
            duration_sec: durationSec ?? null,
          })
          .select()
          .single();

        if (error || !data) {
          await deleteChatMedia(uploaded.path);
          return error?.message ?? 'Could not save message.';
        }

        const msg = data as ChatMessage;
        setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
        const signed = await getSignedMediaUrl(uploaded.path);
        if (signed) {
          setMediaUrls((prev) => ({ ...prev, [uploaded.path]: signed }));
        }
        return null;
      } finally {
        if (!uploadQueueRef.current) {
          setUploading(false);
          setUploadProgress(null);
        }
      }
    },
    [demoMode, messages, senderName, sharedQuotes, user]
  );

  const markVideoRelayPurged = useCallback((msgId: string) => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId && m.video_relay
          ? {
              ...m,
              video_relay: {
                ...m.video_relay,
                status: 'purged',
                purgedAt: new Date().toISOString(),
              },
            }
          : m
      )
    );
  }, []);

  const deleteMessage = useCallback(
    async (msg: ChatMessage) => {
      if (demoMode) {
        const next = messages.filter((m) => m.id !== msg.id);
        setMessages(next);
        persistDemo(next, sharedQuotes);
        return;
      }
      if (!supabase) return;
      const { error } = await supabase.from('chat_messages').delete().eq('id', msg.id);
      if (!error) {
        setMessages((prev) => prev.filter((m) => m.id !== msg.id));
        if (msg.video_relay?.chunks?.length) {
          await purgeSafeVideoRelayChunks(msg.video_relay.chunks);
        }
        if (msg.media_path) {
          await deleteChatMedia(msg.media_path);
        }
      }
    },
    [demoMode, messages, sharedQuotes]
  );

  const editMessage = useCallback(
    async (msg: ChatMessage, newBody: string): Promise<string | null> => {
      const clean = newBody.trim();
      if (!clean) return 'Message cannot be empty.';
      const editedAt = new Date().toISOString();

      setMessages((prev) =>
        prev.map((m) => (m.id === msg.id ? { ...m, body: clean, edited_at: editedAt } : m))
      );

      if (demoMode) {
        persistDemo(
          messages.map((m) => (m.id === msg.id ? { ...m, body: clean, edited_at: editedAt } : m)),
          sharedQuotes
        );
        return null;
      }
      if (!supabase) return 'Not signed in.';
      const { error } = await supabase
        .from('chat_messages')
        .update({ body: clean, edited_at: editedAt })
        .eq('id', msg.id);
      if (error) return error.message;
      return null;
    },
    [demoMode, messages, sharedQuotes]
  );

  const togglePinMessage = useCallback(
    async (msg: ChatMessage) => {
      const nextPinned = !msg.is_pinned;
      const pinnedAt = nextPinned ? new Date().toISOString() : null;
      setMessages((prev) =>
        prev.map((m) =>
          m.id === msg.id ? { ...m, is_pinned: nextPinned, pinned_at: pinnedAt } : m
        )
      );
      if (demoMode) {
        persistDemo(
          messages.map((m) =>
            m.id === msg.id ? { ...m, is_pinned: nextPinned, pinned_at: pinnedAt } : m
          ),
          sharedQuotes
        );
        return;
      }
      if (!supabase) return;
      await supabase
        .from('chat_messages')
        .update({ is_pinned: nextPinned, pinned_at: pinnedAt })
        .eq('id', msg.id);
    },
    [demoMode, messages, sharedQuotes]
  );

  const toggleStarMessage = useCallback(
    async (msg: ChatMessage) => {
      const actorId = user?.id ?? senderName;
      const current = Array.isArray(msg.starred_by) ? msg.starred_by : [];
      const exists = current.includes(actorId);
      const next = exists ? current.filter((id) => id !== actorId) : [...current, actorId];

      setMessages((prev) =>
        prev.map((m) => (m.id === msg.id ? { ...m, starred_by: next } : m))
      );
      if (demoMode) {
        persistDemo(
          messages.map((m) => (m.id === msg.id ? { ...m, starred_by: next } : m)),
          sharedQuotes
        );
        return;
      }
      if (!supabase) return;
      await supabase.from('chat_messages').update({ starred_by: next }).eq('id', msg.id);
    },
    [demoMode, messages, senderName, sharedQuotes, user?.id]
  );

  const sendMultiplePhotos = useCallback(
    async (files: File[], caption = ''): Promise<string | null> => {
      if (files.length === 0) return null;
      uploadQueueRef.current = true;
      setUploading(true);
      try {
        let failed = 0;
        let lastErr: string | null = null;
        for (let i = 0; i < files.length; i++) {
          setUploadStatusText(
            files.length > 1 ? `Uploading photo ${i + 1} of ${files.length}…` : 'Uploading photo…'
          );
          setUploadProgress(Math.round(((i + 0.15) / files.length) * 100));
          const err = await sendMediaMessage(files[i], 'photo', i === 0 ? caption : '');
          if (err) {
            failed++;
            lastErr = err;
          }
          setUploadProgress(Math.round(((i + 1) / files.length) * 100));
        }
        if (failed > 0) {
          return `${failed} of ${files.length} photo(s) failed: ${lastErr ?? 'Please retry.'}`;
        }
        return null;
      } finally {
        uploadQueueRef.current = false;
        setUploading(false);
        setUploadProgress(null);
        setUploadStatusText(null);
      }
    },
    [sendMediaMessage]
  );

  const toggleReaction = useCallback(
    async (msg: ChatMessage, emoji: string) => {
      const actorId = user?.id ?? senderName;
      const currentMap: Record<string, string[]> = { ...(msg.reactions ?? {}) };
      const existing = currentMap[emoji] ?? [];
      const hasReacted = existing.includes(actorId);
      const nextList = hasReacted ? existing.filter((id) => id !== actorId) : [...existing, actorId];
      if (nextList.length === 0) {
        delete currentMap[emoji];
      } else {
        currentMap[emoji] = nextList;
      }

      setMessages((prev) =>
        prev.map((m) => (m.id === msg.id ? { ...m, reactions: currentMap } : m))
      );

      if (demoMode) {
        persistDemo(
          messages.map((m) => (m.id === msg.id ? { ...m, reactions: currentMap } : m)),
          sharedQuotes
        );
        return;
      }
      if (!supabase) return;
      await supabase.from('chat_messages').update({ reactions: currentMap }).eq('id', msg.id);
    },
    [demoMode, messages, senderName, sharedQuotes, user?.id]
  );

  const addSharedQuote = useCallback(
    async (input: {
      text: string;
      source: string;
      theme: string;
      arabic?: string;
      kind?: 'quote' | 'verse';
    }): Promise<string | null> => {
      if (!input.text.trim()) return 'Please write a quote.';

      const clean = {
        author_name: senderName,
        kind: input.kind ?? 'quote',
        arabic: input.arabic?.trim() || null,
        text: input.text.trim(),
        source: input.source.trim() || 'Shared reminder',
        theme: input.theme.trim() || 'Reminder',
      };

      if (demoMode) {
        const created: SharedQuote = {
          id: `demo-sq-${Date.now()}`,
          ...clean,
          created_at: new Date().toISOString(),
        };
        const next = [created, ...sharedQuotes];
        setSharedQuotes(next);
        persistDemo(messages, next);
        return null;
      }

      if (!supabase || !user) return 'Not signed in.';
      const { data, error } = await supabase.from('shared_quotes').insert(clean).select().single();
      if (error || !data) return error?.message ?? 'Could not share quote.';
      const q = data as SharedQuote;
      setSharedQuotes((prev) => (prev.some((x) => x.id === q.id) ? prev : [q, ...prev]));
      return null;
    },
    [demoMode, messages, senderName, sharedQuotes, user]
  );

  const totalStorageBytes = messages.reduce((sum, m) => {
    if (m.video_relay?.status === 'purged') return sum;
    return sum + (m.media_size ?? 0);
  }, 0);

  return {
    messages,
    sharedQuotes,
    hasMoreOlder,
    loadingOlder,
    loadOlderMessages,
    mediaUrls,
    unreadChat,
    unreadQuotes,
    clearUnreadQuotes: () => setUnreadQuotes(0),
    toast,
    showToast,
    dismissToast,
    uploading,
    uploadProgress,
    uploadStatusText,
    syncing,
    totalStorageBytes,
    partnerStatus,
    setTyping,
    setRecordingStatus,
    reload: loadAll,
    sendTextMessage,
    sendMediaMessage,
    sendMultiplePhotos,
    markVideoRelayPurged,
    editMessage,
    togglePinMessage,
    toggleStarMessage,
    toggleReaction,
    deleteMessage,
    addSharedQuote,
  };
}

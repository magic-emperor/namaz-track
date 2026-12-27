import { useCallback, useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import type {
  ActivityKind,
  ActivityNotification,
  DuaItem,
  NotificationPrefs,
} from '../types';
import { supabase } from '../lib/supabase';
import {
  compressImage,
  deleteChatMedia,
  getSignedMediaUrl,
  uploadChatMedia,
  validateMediaFile,
} from '../lib/media';
import { playGentleAlarmChime, sendBrowserNotification } from '../lib/times';

const DEMO_DUAS_KEY = 'journey-demo-duas-v1';

interface UseDuasParams {
  user: User | null;
  senderName: string;
  demoMode: boolean;
  isDuasOpen: boolean;
  notifPrefs: NotificationPrefs;
  onToast: (title: string, body: string) => void;
}

const STARTER_DEMO_DUAS: DuaItem[] = [
  {
    id: 'demo-dua-1',
    author_name: 'Faizan',
    kind: 'text',
    title: 'Ease through hardship',
    arabic: 'اللَّهُمَّ لَا سَهْلَ إِلَّا مَا جَعَلْتَهُ سَهْلًا وَأَنْتَ تَجْعَلُ الْحَزْنَ إِذَا شِئْتَ سَهْلًا',
    body: 'O Allah, there is no ease except in what You make easy, and You make the difficulty easy whenever You will.',
    category: 'For Ease',
    is_pinned: true,
    ameen_count: 2,
    created_at: new Date().toISOString(),
  },
  {
    id: 'demo-dua-2',
    author_name: 'Mehnaz',
    kind: 'text',
    title: 'Good in this world & Hereafter',
    arabic: 'رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ',
    body: 'Our Lord, grant us good in this world and good in the Hereafter, and protect us from the punishment of the Fire.',
    category: 'General',
    is_pinned: false,
    ameen_count: 1,
    created_at: new Date(Date.now() - 3600 * 1000).toISOString(),
  },
];

function sortDuas(list: DuaItem[]): DuaItem[] {
  return [...list].sort((a, b) => {
    if (a.is_pinned !== b.is_pinned) return a.is_pinned ? -1 : 1;
    return a.created_at < b.created_at ? 1 : -1;
  });
}

export function useDuas({
  user,
  senderName,
  demoMode,
  isDuasOpen,
  notifPrefs,
  onToast,
}: UseDuasParams) {
  const [duas, setDuas] = useState<DuaItem[]>([]);
  const [mediaUrls, setMediaUrls] = useState<Record<string, string>>({});
  const [uploading, setUploading] = useState(false);
  const [unreadDuas, setUnreadDuas] = useState(0);

  const loadSignedUrlsFor = useCallback(async (items: DuaItem[]) => {
    const missing = items.filter((d) => d.media_path);
    if (missing.length === 0) return;

    const updates: Record<string, string> = {};
    await Promise.all(
      missing.map(async (d) => {
        if (!d.media_path) return;
        const url = await getSignedMediaUrl(d.media_path);
        if (url) updates[d.media_path] = url;
      })
    );
    if (Object.keys(updates).length > 0) {
      setMediaUrls((prev) => ({ ...prev, ...updates }));
    }
  }, []);

  const loadAll = useCallback(async () => {
    if (demoMode) {
      try {
        const raw = localStorage.getItem(DEMO_DUAS_KEY);
        if (raw) {
          setDuas(sortDuas(JSON.parse(raw) as DuaItem[]));
          return;
        }
      } catch {
        // Ignore
      }
      setDuas(STARTER_DEMO_DUAS);
      return;
    }
    if (!user || !supabase) return;

    const { data, error } = await supabase
      .from('duas')
      .select('*')
      .order('is_pinned', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(200);

    if (!error && data) {
      const list = data as DuaItem[];
      setDuas(list);
      void loadSignedUrlsFor(list);
    }
  }, [demoMode, loadSignedUrlsFor, user]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (isDuasOpen) setUnreadDuas(0);
  }, [isDuasOpen]);

  const emitActivity = useCallback(
    async (kind: ActivityKind, title: string, body: string) => {
      if (demoMode || !supabase || !user) return;
      try {
        await supabase.from('activity_notifications').insert({
          actor_name: senderName,
          kind,
          title,
          body,
        });
      } catch {
        // Non-blocking best-effort alert
      }
    },
    [demoMode, senderName, user]
  );

  // Realtime listener for shared Duas AND partner completion updates
  useEffect(() => {
    if (demoMode || !user || !supabase) return;
    const client = supabase;

    const channel = client
      .channel('journey-duas-and-activity')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'duas' },
        (payload) => {
          const item = payload.new as DuaItem;
          setDuas((prev) => (prev.some((d) => d.id === item.id) ? prev : sortDuas([item, ...prev])));
          if (item.media_path) {
            void getSignedMediaUrl(item.media_path).then((url) => {
              if (url && item.media_path) {
                setMediaUrls((prev) => ({ ...prev, [item.media_path!]: url }));
              }
            });
          }
          if (item.author_id !== user.id) {
            if (!isDuasOpen) setUnreadDuas((c) => c + 1);
            if (notifPrefs.partnerUpdates) {
              const label =
                item.kind === 'photo'
                  ? 'Shared a Dua photo'
                  : item.kind === 'video'
                  ? 'Shared a Dua video'
                  : item.title || item.body;
              const preview = notifPrefs.showPreview ? label : 'Tap to view in Dua’s';
              onToast(`New Dua from ${item.author_name}`, preview);
              if (notifPrefs.soundEnabled) playGentleAlarmChime(notifPrefs.soundTone);
              sendBrowserNotification(
                `New Dua from ${item.author_name}`,
                preview,
                `dua-${item.id}`
              );
            }
          }
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'duas' },
        (payload) => {
          const updated = payload.new as DuaItem;
          setDuas((prev) => sortDuas(prev.map((d) => (d.id === updated.id ? updated : d))));
        }
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'duas' },
        (payload) => {
          const oldId = (payload.old as { id?: string })?.id;
          if (oldId) setDuas((prev) => prev.filter((d) => d.id !== oldId));
        }
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'activity_notifications' },
        (payload) => {
          const evt = payload.new as ActivityNotification;
          if (evt.actor_id === user.id) return;
          // Skip duplicate popup for duas because the `duas` channel already alerted
          if (evt.kind === 'dua') return;
          if (!notifPrefs.partnerUpdates) return;

          const body = notifPrefs.showPreview ? evt.body : 'Open Journey to see progress';
          onToast(evt.title, body);
          if (notifPrefs.soundEnabled) playGentleAlarmChime(notifPrefs.soundTone);
          sendBrowserNotification(evt.title, body, `activity-${evt.kind}`);
        }
      )
      .subscribe();

    return () => {
      void client.removeChannel(channel);
    };
  }, [demoMode, isDuasOpen, notifPrefs, onToast, user]);

  const persistDemo = (next: DuaItem[]) => {
    if (!demoMode) return;
    try {
      localStorage.setItem(DEMO_DUAS_KEY, JSON.stringify(next));
    } catch {
      // Ignore
    }
  };

  const addTextDua = useCallback(
    async (input: {
      title?: string;
      arabic?: string;
      body: string;
      category: string;
    }): Promise<string | null> => {
      if (!input.body.trim()) return 'Please type the Dua text.';
      const clean = {
        author_name: senderName,
        kind: 'text' as const,
        title: input.title?.trim() || null,
        arabic: input.arabic?.trim() || null,
        body: input.body.trim(),
        category: input.category || 'General',
        is_pinned: false,
        ameen_count: 0,
      };

      if (demoMode) {
        const created: DuaItem = {
          id: `demo-dua-${Date.now()}`,
          ...clean,
          created_at: new Date().toISOString(),
        };
        const next = sortDuas([created, ...duas]);
        setDuas(next);
        persistDemo(next);
        return null;
      }

      if (!supabase || !user) return 'Not signed in.';
      const { data, error } = await supabase.from('duas').insert(clean).select().single();
      if (error || !data) return error?.message ?? 'Could not post Dua.';
      setDuas((prev) => (prev.some((d) => d.id === data.id) ? prev : sortDuas([data as DuaItem, ...prev])));
      return null;
    },
    [demoMode, duas, senderName, user]
  );

  const addMediaDuas = useCallback(
    async (
      files: File[],
      kind: 'photo' | 'video',
      meta: { title?: string; body?: string; category: string }
    ): Promise<string | null> => {
      if (files.length === 0) return 'Please choose a file.';
      for (const f of files) {
        const err = validateMediaFile(f, kind);
        if (err) return err;
      }

      if (demoMode) {
        const createdItems: DuaItem[] = files.map((file, idx) => {
          const fakePath = `demo-dua-${Date.now()}-${idx}`;
          const objUrl = URL.createObjectURL(file);
          setMediaUrls((prev) => ({ ...prev, [fakePath]: objUrl }));
          return {
            id: `demo-dua-${Date.now()}-${idx}`,
            author_name: senderName,
            kind,
            title: meta.title?.trim() || null,
            body: meta.body?.trim() || '',
            category: meta.category || 'General',
            media_path: fakePath,
            media_mime: file.type,
            media_size: file.size,
            is_pinned: false,
            ameen_count: 0,
            created_at: new Date(Date.now() + idx).toISOString(),
          };
        });
        const next = sortDuas([...createdItems, ...duas]);
        setDuas(next);
        persistDemo(next);
        return null;
      }

      if (!supabase || !user) return 'Not signed in.';
      setUploading(true);
      try {
        for (const file of files) {
          const blob = kind === 'photo' ? await compressImage(file) : file;
          const mime =
            kind === 'photo' && blob.type === 'image/jpeg'
              ? 'image/jpeg'
              : file.type || (kind === 'video' ? 'video/mp4' : 'image/jpeg');
          const ext = mime.includes('png')
            ? 'png'
            : mime.includes('webp')
            ? 'webp'
            : mime.includes('mp4')
            ? 'mp4'
            : mime.includes('quicktime')
            ? 'mov'
            : mime.includes('webm')
            ? 'webm'
            : 'jpg';

          const uploaded = await uploadChatMedia(user.id, blob, ext, mime);
          if (uploaded.error) return uploaded.error;

          const { data, error } = await supabase
            .from('duas')
            .insert({
              author_name: senderName,
              kind,
              title: meta.title?.trim() || null,
              body: meta.body?.trim() || '',
              category: meta.category || 'General',
              media_path: uploaded.path,
              media_mime: mime,
              media_size: uploaded.size,
              is_pinned: false,
              ameen_count: 0,
            })
            .select()
            .single();

          if (error || !data) {
            await deleteChatMedia(uploaded.path);
            return error?.message ?? 'Could not save Dua.';
          }

          const created = data as DuaItem;
          setDuas((prev) => (prev.some((d) => d.id === created.id) ? prev : sortDuas([created, ...prev])));
          const signed = await getSignedMediaUrl(uploaded.path);
          if (signed) {
            setMediaUrls((prev) => ({ ...prev, [uploaded.path]: signed }));
          }
        }
        return null;
      } finally {
        setUploading(false);
      }
    },
    [demoMode, duas, senderName, user]
  );

  const togglePin = useCallback(
    async (item: DuaItem) => {
      const nextVal = !item.is_pinned;
      setDuas((prev) =>
        sortDuas(prev.map((d) => (d.id === item.id ? { ...d, is_pinned: nextVal } : d)))
      );
      if (demoMode) {
        persistDemo(
          sortDuas(duas.map((d) => (d.id === item.id ? { ...d, is_pinned: nextVal } : d)))
        );
        return;
      }
      if (!supabase) return;
      await supabase.from('duas').update({ is_pinned: nextVal }).eq('id', item.id);
    },
    [demoMode, duas]
  );

  const sayAmeen = useCallback(
    async (item: DuaItem) => {
      const nextCount = (item.ameen_count ?? 0) + 1;
      setDuas((prev) =>
        prev.map((d) => (d.id === item.id ? { ...d, ameen_count: nextCount } : d))
      );
      if (demoMode) {
        persistDemo(
          duas.map((d) => (d.id === item.id ? { ...d, ameen_count: nextCount } : d))
        );
        return;
      }
      if (!supabase) return;
      await supabase.from('duas').update({ ameen_count: nextCount }).eq('id', item.id);
    },
    [demoMode, duas]
  );

  const deleteDua = useCallback(
    async (item: DuaItem) => {
      const next = duas.filter((d) => d.id !== item.id);
      setDuas(next);
      if (demoMode) {
        persistDemo(next);
        return;
      }
      if (!supabase) return;
      const { error } = await supabase.from('duas').delete().eq('id', item.id);
      if (!error && item.media_path) {
        await deleteChatMedia(item.media_path);
      }
    },
    [demoMode, duas]
  );

  const duaStorageBytes = duas.reduce((sum, d) => sum + (d.media_size ?? 0), 0);

  return {
    duas,
    mediaUrls,
    uploading,
    unreadDuas,
    duaStorageBytes,
    addTextDua,
    addMediaDuas,
    togglePin,
    sayAmeen,
    deleteDua,
    emitActivity,
  };
}

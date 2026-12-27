import { useCallback, useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import type {
  Discussion,
  DiscussionCategory,
  DiscussionMessage,
  QuranLog,
  SavedQuote,
} from '../types';
import { supabase } from '../lib/supabase';
import { toLocalISO } from '../lib/dates';

const DEMO_DEEN_KEY = 'journey-demo-deen-v1';

interface UseDeenParams {
  user: User | null;
  displayName: string | null;
  demoMode: boolean;
}

interface DemoDeenState {
  quranLogs: QuranLog[];
  savedQuotes: SavedQuote[];
  discussions: Discussion[];
  messages: DiscussionMessage[];
}

function seedDemoDeen(): DemoDeenState {
  const today = toLocalISO();
  return {
    quranLogs: [
      {
        id: 'demo-q-1',
        day: today,
        surah: 'Al-Mulk',
        ayah_range: '1–15',
        pages: 2,
        minutes: 10,
        note: 'Read gently before sleep.',
        created_at: new Date().toISOString(),
      },
    ],
    savedQuotes: [
      {
        id: 'demo-sq-1',
        ref_key: 'v-94-5-6',
        kind: 'verse',
        arabic: 'فَإِنَّ مَعَ الْعُسْرِ يُسْرًا ۝ إِنَّ مَعَ الْعُسْرِ يُسْرًا',
        text: 'For indeed, with hardship comes ease. Indeed, with hardship comes ease.',
        source: 'Surah Ash-Sharh · 94:5–6',
        created_at: new Date().toISOString(),
      },
    ],
    discussions: [
      {
        id: 'demo-d-1',
        author_name: 'Faizan',
        category: 'question',
        title: 'Best habit to stay consistent with Fajr?',
        body: 'What small routine helped you wake up calmly without hitting snooze?',
        is_resolved: false,
        created_at: new Date(Date.now() - 3600 * 1000 * 6).toISOString(),
      },
      {
        id: 'demo-d-2',
        author_name: 'Mehnaz',
        category: 'reminder',
        title: 'Surah Al-Kahf on Fridays',
        body: 'A gentle reminder for both of us to read a few pages even on busy Fridays.',
        is_resolved: false,
        created_at: new Date(Date.now() - 3600 * 1000 * 24).toISOString(),
      },
    ],
    messages: [
      {
        id: 'demo-m-1',
        discussion_id: 'demo-d-1',
        author_name: 'Mehnaz',
        body: 'Sleeping 30 minutes earlier and putting the phone across the room really helps!',
        created_at: new Date(Date.now() - 3600 * 1000 * 4).toISOString(),
      },
    ],
  };
}

function loadDemoDeen(): DemoDeenState {
  try {
    const raw = localStorage.getItem(DEMO_DEEN_KEY);
    if (raw) return JSON.parse(raw) as DemoDeenState;
  } catch {
    // Fall through
  }
  const seeded = seedDemoDeen();
  try {
    localStorage.setItem(DEMO_DEEN_KEY, JSON.stringify(seeded));
  } catch {
    // Ignore
  }
  return seeded;
}

function saveDemoDeen(state: DemoDeenState) {
  try {
    localStorage.setItem(DEMO_DEEN_KEY, JSON.stringify(state));
  } catch {
    // Ignore
  }
}

export function useDeen({ user, displayName, demoMode }: UseDeenParams) {
  const [quranLogs, setQuranLogs] = useState<QuranLog[]>([]);
  const [savedQuotes, setSavedQuotes] = useState<SavedQuote[]>([]);
  const [discussions, setDiscussions] = useState<Discussion[]>([]);
  const [messages, setMessages] = useState<DiscussionMessage[]>([]);
  const [loading, setLoading] = useState<boolean>(false);

  const authorName = displayName || user?.email?.split('@')[0] || 'Member';

  const loadAll = useCallback(async () => {
    if (demoMode) {
      const demo = loadDemoDeen();
      setQuranLogs(demo.quranLogs);
      setSavedQuotes(demo.savedQuotes);
      setDiscussions(demo.discussions);
      setMessages(demo.messages);
      return;
    }

    if (!user || !supabase) return;
    setLoading(true);
    try {
      const [qRes, sRes, dRes, mRes] = await Promise.all([
        supabase.from('quran_logs').select('*').order('day', { ascending: false }).limit(100),
        supabase.from('saved_quotes').select('*').order('created_at', { ascending: false }).limit(200),
        supabase.from('discussions').select('*').order('created_at', { ascending: false }).limit(100),
        supabase.from('discussion_messages').select('*').order('created_at', { ascending: true }).limit(500),
      ]);

      if (!qRes.error && qRes.data) setQuranLogs(qRes.data as QuranLog[]);
      if (!sRes.error && sRes.data) setSavedQuotes(sRes.data as SavedQuote[]);
      if (!dRes.error && dRes.data) setDiscussions(dRes.data as Discussion[]);
      if (!mRes.error && mRes.data) setMessages(mRes.data as DiscussionMessage[]);
    } finally {
      setLoading(false);
    }
  }, [demoMode, user]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const addQuranLog = useCallback(
    async (input: {
      day: string;
      surah: string;
      ayah_range?: string;
      pages?: number;
      minutes?: number;
      note?: string;
    }): Promise<string | null> => {
      if (!input.surah.trim()) return 'Please enter a Surah name.';

      const clean = {
        day: input.day,
        surah: input.surah.trim(),
        ayah_range: input.ayah_range?.trim() || null,
        pages: input.pages && input.pages > 0 ? Math.floor(input.pages) : null,
        minutes: input.minutes && input.minutes > 0 ? Math.floor(input.minutes) : null,
        note: input.note?.trim() || null,
      };

      if (demoMode) {
        const created: QuranLog = {
          id: `demo-q-${Date.now()}`,
          ...clean,
          created_at: new Date().toISOString(),
        };
        const next = [created, ...quranLogs];
        setQuranLogs(next);
        saveDemoDeen({ quranLogs: next, savedQuotes, discussions, messages });
        return null;
      }

      if (!supabase || !user) return 'Not signed in.';
      const { data, error } = await supabase
        .from('quran_logs')
        .insert(clean)
        .select()
        .single();
      if (error || !data) return error?.message ?? 'Could not save reading log.';
      setQuranLogs((prev) => [data as QuranLog, ...prev]);
      return null;
    },
    [demoMode, discussions, messages, quranLogs, savedQuotes, user]
  );

  const deleteQuranLog = useCallback(
    async (id: string) => {
      if (demoMode) {
        const next = quranLogs.filter((q) => q.id !== id);
        setQuranLogs(next);
        saveDemoDeen({ quranLogs: next, savedQuotes, discussions, messages });
        return;
      }
      if (!supabase) return;
      const { error } = await supabase.from('quran_logs').delete().eq('id', id);
      if (!error) setQuranLogs((prev) => prev.filter((q) => q.id !== id));
    },
    [demoMode, discussions, messages, quranLogs, savedQuotes]
  );

  const toggleSaveItem = useCallback(
    async (item: {
      ref_key?: string;
      kind: 'quote' | 'verse';
      arabic?: string;
      text: string;
      source: string;
    }): Promise<string | null> => {
      const existing = item.ref_key
        ? savedQuotes.find((s) => s.ref_key === item.ref_key)
        : undefined;

      if (existing) {
        if (demoMode) {
          const next = savedQuotes.filter((s) => s.id !== existing.id);
          setSavedQuotes(next);
          saveDemoDeen({ quranLogs, savedQuotes: next, discussions, messages });
          return null;
        }
        if (!supabase) return null;
        const { error } = await supabase.from('saved_quotes').delete().eq('id', existing.id);
        if (error) return error.message;
        setSavedQuotes((prev) => prev.filter((s) => s.id !== existing.id));
        return null;
      }

      const clean = {
        ref_key: item.ref_key ?? null,
        kind: item.kind,
        arabic: item.arabic ?? null,
        text: item.text.trim(),
        source: item.source.trim(),
      };

      if (demoMode) {
        const created: SavedQuote = {
          id: `demo-sq-${Date.now()}`,
          ...clean,
          created_at: new Date().toISOString(),
        };
        const next = [created, ...savedQuotes];
        setSavedQuotes(next);
        saveDemoDeen({ quranLogs, savedQuotes: next, discussions, messages });
        return null;
      }

      if (!supabase || !user) return 'Not signed in.';
      const { data, error } = await supabase
        .from('saved_quotes')
        .insert(clean)
        .select()
        .single();
      if (error || !data) return error?.message ?? 'Could not save.';
      setSavedQuotes((prev) => [data as SavedQuote, ...prev]);
      return null;
    },
    [demoMode, discussions, messages, quranLogs, savedQuotes, user]
  );

  const deleteSavedQuote = useCallback(
    async (id: string) => {
      if (demoMode) {
        const next = savedQuotes.filter((s) => s.id !== id);
        setSavedQuotes(next);
        saveDemoDeen({ quranLogs, savedQuotes: next, discussions, messages });
        return;
      }
      if (!supabase) return;
      const { error } = await supabase.from('saved_quotes').delete().eq('id', id);
      if (!error) setSavedQuotes((prev) => prev.filter((s) => s.id !== id));
    },
    [demoMode, discussions, messages, quranLogs, savedQuotes]
  );

  const createDiscussion = useCallback(
    async (input: {
      title: string;
      body: string;
      category: DiscussionCategory;
    }): Promise<string | null> => {
      if (!input.title.trim()) return 'Please add a short title.';

      const clean = {
        author_name: authorName,
        category: input.category,
        title: input.title.trim(),
        body: input.body.trim(),
        is_resolved: false,
      };

      if (demoMode) {
        const created: Discussion = {
          id: `demo-d-${Date.now()}`,
          ...clean,
          created_at: new Date().toISOString(),
        };
        const next = [created, ...discussions];
        setDiscussions(next);
        saveDemoDeen({ quranLogs, savedQuotes, discussions: next, messages });
        return null;
      }

      if (!supabase || !user) return 'Not signed in.';
      const { data, error } = await supabase
        .from('discussions')
        .insert(clean)
        .select()
        .single();
      if (error || !data) return error?.message ?? 'Could not post topic.';
      setDiscussions((prev) => [data as Discussion, ...prev]);
      return null;
    },
    [authorName, demoMode, discussions, messages, quranLogs, savedQuotes, user]
  );

  const addMessage = useCallback(
    async (discussionId: string, body: string): Promise<string | null> => {
      const cleanBody = body.trim();
      if (!cleanBody) return null;

      if (demoMode) {
        const created: DiscussionMessage = {
          id: `demo-m-${Date.now()}`,
          discussion_id: discussionId,
          author_name: authorName,
          body: cleanBody,
          created_at: new Date().toISOString(),
        };
        const next = [...messages, created];
        setMessages(next);
        saveDemoDeen({ quranLogs, savedQuotes, discussions, messages: next });
        return null;
      }

      if (!supabase || !user) return 'Not signed in.';
      const { data, error } = await supabase
        .from('discussion_messages')
        .insert({
          discussion_id: discussionId,
          author_name: authorName,
          body: cleanBody,
        })
        .select()
        .single();
      if (error || !data) return error?.message ?? 'Could not send reply.';
      setMessages((prev) => [...prev, data as DiscussionMessage]);
      return null;
    },
    [authorName, demoMode, discussions, messages, quranLogs, savedQuotes, user]
  );

  const toggleDiscussionResolved = useCallback(
    async (discussion: Discussion) => {
      const nextVal = !discussion.is_resolved;
      if (demoMode) {
        const next = discussions.map((d) =>
          d.id === discussion.id ? { ...d, is_resolved: nextVal } : d
        );
        setDiscussions(next);
        saveDemoDeen({ quranLogs, savedQuotes, discussions: next, messages });
        return;
      }
      if (!supabase) return;
      const { error } = await supabase
        .from('discussions')
        .update({ is_resolved: nextVal })
        .eq('id', discussion.id);
      if (!error) {
        setDiscussions((prev) =>
          prev.map((d) => (d.id === discussion.id ? { ...d, is_resolved: nextVal } : d))
        );
      }
    },
    [demoMode, discussions, messages, quranLogs, savedQuotes]
  );

  return {
    quranLogs,
    savedQuotes,
    discussions,
    messages,
    loading,
    reload: loadAll,
    addQuranLog,
    deleteQuranLog,
    toggleSaveItem,
    deleteSavedQuote,
    createDiscussion,
    addMessage,
    toggleDiscussionResolved,
  };
}

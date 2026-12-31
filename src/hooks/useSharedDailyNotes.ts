import { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import type { SharedDailyNote } from '../types';
import { supabase } from '../lib/supabase';

const DEMO_NOTES_KEY = 'journey-demo-shared-notes-v1';

export function useSharedDailyNotes(
  user: User | null,
  senderName: string,
  demoMode: boolean,
  onPartnerNote?: (note: SharedDailyNote) => void
) {
  const [notes, setNotes] = useState<SharedDailyNote[]>([]);
  const onPartnerNoteRef = useRef(onPartnerNote);
  onPartnerNoteRef.current = onPartnerNote;

  const loadNotes = useCallback(async () => {
    if (demoMode) {
      try {
        const raw = localStorage.getItem(DEMO_NOTES_KEY);
        if (raw) {
          setNotes(JSON.parse(raw) as SharedDailyNote[]);
          return;
        }
      } catch {
        // Ignore
      }
      setNotes([]);
      return;
    }
    if (!user || !supabase) return;
    const { data, error } = await supabase
      .from('shared_daily_notes')
      .select('*')
      .order('day', { ascending: false })
      .limit(90);
    if (!error && data) {
      setNotes(data as SharedDailyNote[]);
    }
  }, [demoMode, user]);

  useEffect(() => {
    void loadNotes();
  }, [loadNotes]);

  useEffect(() => {
    if (demoMode || !user || !supabase) return;
    const client = supabase;
    const channel = client
      .channel('journey-shared-daily-notes')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'shared_daily_notes' },
        (payload) => {
          if (payload.eventType === 'DELETE') {
            const oldId = (payload.old as { id?: string })?.id;
            if (oldId) setNotes((prev) => prev.filter((n) => n.id !== oldId));
            return;
          }
          const row = payload.new as SharedDailyNote;
          if (!row?.id) return;
          if (row.author_id && row.author_id !== user.id) {
            onPartnerNoteRef.current?.(row);
          }
          setNotes((prev) => {
            const exists = prev.some((n) => n.id === row.id);
            return exists
              ? prev.map((n) => (n.id === row.id ? row : n))
              : [row, ...prev];
          });
        }
      )
      .subscribe();

    return () => {
      void client.removeChannel(channel);
    };
  }, [demoMode, user]);

  const saveNote = useCallback(
    async (day: string, rawBody: string): Promise<string | null> => {
      const clean = rawBody.trim().slice(0, 800);
      if (!clean) return 'Please write a short note first.';

      if (demoMode) {
        const now = new Date().toISOString();
        setNotes((prev) => {
          const existing = prev.find((n) => n.day === day && n.author_id === 'demo-me');
          const next = existing
            ? prev.map((n) =>
                n.id === existing.id ? { ...n, body: clean, updated_at: now } : n
              )
            : [
                {
                  id: `demo-note-${Date.now()}`,
                  day,
                  author_id: 'demo-me',
                  author_name: senderName,
                  body: clean,
                  created_at: now,
                  updated_at: now,
                },
                ...prev,
              ];
          try {
            localStorage.setItem(DEMO_NOTES_KEY, JSON.stringify(next));
          } catch {
            // Ignore
          }
          return next;
        });
        return null;
      }

      if (!supabase || !user) return 'Not signed in.';
      const { data, error } = await supabase
        .from('shared_daily_notes')
        .upsert(
          {
            day,
            author_id: user.id,
            author_name: senderName,
            body: clean,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'day,author_id' }
        )
        .select()
        .single();

      if (error || !data) return error?.message ?? 'Could not save note.';
      const row = data as SharedDailyNote;
      setNotes((prev) => {
        const exists = prev.some((n) => n.id === row.id);
        return exists ? prev.map((n) => (n.id === row.id ? row : n)) : [row, ...prev];
      });
      return null;
    },
    [demoMode, senderName, user]
  );

  const deleteNote = useCallback(
    async (id: string) => {
      if (demoMode) {
        setNotes((prev) => {
          const next = prev.filter((n) => n.id !== id);
          try {
            localStorage.setItem(DEMO_NOTES_KEY, JSON.stringify(next));
          } catch {
            // Ignore
          }
          return next;
        });
        return;
      }
      if (!supabase) return;
      const { error } = await supabase.from('shared_daily_notes').delete().eq('id', id);
      if (!error) {
        setNotes((prev) => prev.filter((n) => n.id !== id));
      }
    },
    [demoMode]
  );

  return { notes, saveNote, deleteNote, reload: loadNotes };
}

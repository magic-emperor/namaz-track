import React, { useEffect, useState } from 'react';
import { Heart, MessageSquareHeart, Pencil, Trash2 } from 'lucide-react';
import type { SharedDailyNote } from '../types';

interface SharedDailyNoteCardProps {
  selectedDay: string;
  isSelectedToday: boolean;
  currentUserId?: string;
  partnerNickname?: string | null;
  notes: SharedDailyNote[];
  onSaveNote: (day: string, body: string) => Promise<string | null>;
  onDeleteNote: (id: string) => Promise<void>;
}

export const SharedDailyNoteCard: React.FC<SharedDailyNoteCardProps> = ({
  selectedDay,
  isSelectedToday,
  currentUserId,
  partnerNickname,
  notes,
  onSaveNote,
  onDeleteNote,
}) => {
  const dayNotes = notes.filter((n) => n.day === selectedDay);
  const myNote = dayNotes.find(
    (n) => (currentUserId && n.author_id === currentUserId) || n.author_id === 'demo-me'
  );
  const partnerNote = dayNotes.find((n) => n.id !== myNote?.id);

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(myNote?.body ?? '');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    setDraft(myNote?.body ?? '');
    setEditing(false);
    setErr(null);
  }, [myNote?.body, selectedDay]);

  const handleSave = async () => {
    setErr(null);
    setSaving(true);
    const res = await onSaveNote(selectedDay, draft);
    setSaving(false);
    if (res) {
      setErr(res);
      return;
    }
    setEditing(false);
  };

  return (
    <section className="card p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className="flex h-8 w-8 items-center justify-center rounded-xl"
            style={{ backgroundColor: 'var(--gold-soft)', color: 'var(--gold)' }}
          >
            <MessageSquareHeart className="h-4 w-4" />
          </span>
          <div>
            <h2 className="font-display text-[19px] leading-tight text-[var(--text)]">
              Shared daily note
            </h2>
            <p className="text-[11.5px] text-[var(--text-muted)]">
              {isSelectedToday
                ? 'Leave a warm note for each other today'
                : 'Notes shared on this day'}
            </p>
          </div>
        </div>
        {!editing && (
          <button
            type="button"
            onClick={() => {
              setDraft(myNote?.body ?? '');
              setEditing(true);
            }}
            className="inline-flex items-center gap-1 rounded-full border border-[var(--accent)] px-3 py-1.5 text-[11.5px] font-semibold text-[var(--accent)] transition hover:bg-[var(--accent-soft)]"
          >
            <Pencil className="h-3 w-3" />
            {myNote ? 'Edit' : 'Write'}
          </button>
        )}
      </div>

      {/* Partner's Note */}
      {partnerNote && (
        <div
          className="rounded-[14px] border px-3.5 py-2.5"
          style={{ borderColor: 'var(--gold)', backgroundColor: 'var(--gold-soft)' }}
        >
          <div className="mb-1 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--gold)]">
            <Heart className="h-3 w-3 fill-current" />
            <span>From {partnerNickname?.trim() || partnerNote.author_name}</span>
          </div>
          <p className="whitespace-pre-wrap text-[13.5px] leading-relaxed text-[var(--text)]">
            {partnerNote.body}
          </p>
        </div>
      )}

      {/* My Note or Editor */}
      {editing ? (
        <div className="space-y-2">
          <textarea
            rows={3}
            maxLength={800}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Write a kind reminder, dua, or something from your heart for them today…"
            className="field resize-none text-[13.5px] leading-relaxed"
          />
          {err && (
            <p className="text-[12px]" style={{ color: 'var(--danger)' }}>
              {err}
            </p>
          )}
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] tabular-nums text-[var(--text-muted)]">
              {draft.length}/800
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="btn-outline min-h-[38px] px-3.5 text-[12.5px]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving || !draft.trim()}
                onClick={() => void handleSave()}
                className="btn-primary min-h-[38px] px-4 text-[12.5px]"
              >
                {saving ? 'Sharing…' : 'Share note'}
              </button>
            </div>
          </div>
        </div>
      ) : myNote ? (
        <div className="rounded-[14px] border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5">
          <div className="mb-1 flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--accent)]">
              Your note
            </span>
            <button
              type="button"
              aria-label="Delete your daily note"
              onClick={() => void onDeleteNote(myNote.id)}
              className="text-[var(--text-muted)] transition hover:text-[var(--danger)]"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
          <p className="whitespace-pre-wrap text-[13.5px] leading-relaxed text-[var(--text)]">
            {myNote.body}
          </p>
        </div>
      ) : (
        !partnerNote && (
          <p className="rounded-[12px] border border-dashed border-[var(--border)] px-3.5 py-3 text-center text-[12.5px] text-[var(--text-muted)]">
            No shared note yet for this day. Tap <strong>Write</strong> to leave a message on their
            Home screen.
          </p>
        )
      )}
    </section>
  );
};

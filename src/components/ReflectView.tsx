import React from 'react';
import { ArrowLeft } from 'lucide-react';
import type { DayEntry, EntriesMap, SyncState } from '../types';
import { getEntry } from '../lib/calculations';
import { formatDate } from '../lib/dates';

interface ReflectViewProps {
  today: string;
  selectedDay: string;
  entries: EntriesMap;
  syncState: SyncState;
  demoMode: boolean;
  onBack: () => void;
  onSelectDay: (day: string) => void;
  onUpdateEntry: (day: string, updater: (draft: DayEntry) => void) => void;
}

export const ReflectView: React.FC<ReflectViewProps> = ({
  today,
  selectedDay,
  entries,
  syncState,
  demoMode,
  onBack,
  onSelectDay,
  onUpdateEntry,
}) => {
  const entry = getEntry(entries, selectedDay);
  const isSelectedToday = selectedDay === today;

  const setReflection = (
    field: 'grateful' | 'dua' | 'learned' | 'intention',
    value: string
  ) => {
    onUpdateEntry(selectedDay, (draft) => {
      draft[field] = value;
    });
  };

  const setRating = (rating: number) => {
    onUpdateEntry(selectedDay, (draft) => {
      draft.r = draft.r === rating ? undefined : rating;
    });
  };

  const subtitle = (() => {
    if (syncState === 'saving') return 'Saving…';
    if (syncState === 'offline') return 'Saved locally · will sync online';
    if (syncState === 'error') return 'Not synced yet · retrying';
    if (demoMode) return 'Saved as you type (preview)';
    return 'Saved as you type';
  })();

  return (
    <div className="flex flex-col gap-3 px-5 pt-2 pb-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex w-fit items-center gap-1.5 text-[13px] font-semibold text-[var(--text-muted)] hover:text-[var(--text)]"
      >
        <ArrowLeft className="h-4 w-4" />
        More
      </button>

      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-[26px] leading-tight text-[var(--text)]">Reflect</h1>
          <span className="text-[13px] text-[var(--text-muted)]">
            {isSelectedToday
              ? subtitle
              : `${formatDate(selectedDay, { weekday: 'short', day: 'numeric', month: 'short' })} · ${subtitle}`}
          </span>
        </div>

        {!isSelectedToday && (
          <button
            type="button"
            onClick={() => onSelectDay(today)}
            className="mt-1 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-[12px] font-semibold text-[var(--accent)]"
          >
            Today
          </button>
        )}
      </div>

      <label className="block">
        <span className="font-semibold text-[15px] text-[var(--text)]">
          One thing I am grateful for
        </span>
        <textarea
          value={entry.grateful ?? ''}
          onChange={(e) => setReflection('grateful', e.target.value)}
          placeholder="Today I am thankful for…"
          className="field mt-1.5 block h-[96px] resize-none text-[15px] leading-[1.45]"
        />
      </label>

      <label className="block">
        <span className="font-semibold text-[15px] text-[var(--text)]">
          What I learned today
        </span>
        <textarea
          value={entry.learned ?? ''}
          onChange={(e) => setReflection('learned', e.target.value)}
          placeholder="An ayah, hadith, or gentle lesson from today…"
          className="field mt-1.5 block h-[96px] resize-none text-[15px] leading-[1.45]"
        />
      </label>

      <label className="block">
        <span className="font-semibold text-[15px] text-[var(--text)]">A dua I am making</span>
        <textarea
          value={entry.dua ?? ''}
          onChange={(e) => setReflection('dua', e.target.value)}
          placeholder="O Allah…"
          className="field mt-1.5 block h-[96px] resize-none text-[15px] leading-[1.45]"
        />
      </label>

      <div>
        <div className="mb-1.5 font-semibold text-[15px] text-[var(--text)]">
          How connected did I feel to Allah?
        </div>
        <div className="grid grid-cols-5 gap-2">
          {[1, 2, 3, 4, 5].map((rating) => {
            const active = entry.r === rating;
            return (
              <button
                key={rating}
                type="button"
                aria-pressed={active}
                onClick={() => setRating(rating)}
                className="min-h-[48px] rounded-[14px] border border-[var(--accent)] font-semibold transition-colors"
                style={
                  active
                    ? { backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }
                    : { backgroundColor: 'var(--surface)', color: 'var(--text)' }
                }
              >
                {rating}
              </button>
            );
          })}
        </div>
        <div className="mt-1.5 flex items-center justify-between gap-2 text-[13px] text-[var(--text-muted)]">
          <span>1: distant</span>
          <span>5: very close</span>
        </div>
      </div>

      <label className="block">
        <span className="font-semibold text-[15px] text-[var(--text)]">
          One intention for tomorrow
        </span>
        <textarea
          value={entry.intention ?? ''}
          onChange={(e) => setReflection('intention', e.target.value)}
          placeholder="Tomorrow I will…"
          className="field mt-1.5 block h-[96px] resize-none text-[15px] leading-[1.45]"
        />
      </label>
    </div>
  );
};

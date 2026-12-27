import React from 'react';
import type { TabId } from '../types';

interface BottomNavProps {
  activeTab: TabId;
  onSelect: (tab: TabId) => void;
  sadqahDue: number;
}

const ITEMS: Array<{ id: Exclude<TabId, 'settings'>; label: string }> = [
  { id: 'today', label: 'Today' },
  { id: 'progress', label: 'Progress' },
  { id: 'reflect', label: 'Reflect' },
  { id: 'sadqah', label: 'Sadqah' },
  { id: 'deen', label: 'Deen' },
];

export const BottomNav: React.FC<BottomNavProps> = ({ activeTab, onSelect, sadqahDue }) => (
  <nav
    aria-label="Main navigation"
    className="fixed bottom-0 left-0 right-0 z-30 border-t border-[var(--border)] bg-[var(--surface)] safe-pb"
  >
    <div className="mx-auto flex max-w-[430px] gap-1 px-2.5 pt-2">
      {ITEMS.map(({ id, label }) => {
        const active = activeTab === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => onSelect(id)}
            aria-current={active ? 'page' : undefined}
            className="flex-1 min-h-[48px] rounded-[14px] text-[12.5px] font-semibold transition-colors"
            style={
              active
                ? { backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }
                : { backgroundColor: 'transparent', color: 'var(--text-muted)' }
            }
          >
            {label}
            {id === 'sadqah' && sadqahDue > 0 && !active && (
              <span
                aria-label="Pending Sadqah"
                className="ml-1 inline-block h-1.5 w-1.5 rounded-full align-middle"
                style={{ backgroundColor: 'var(--gold)' }}
              />
            )}
          </button>
        );
      })}
    </div>
  </nav>
);

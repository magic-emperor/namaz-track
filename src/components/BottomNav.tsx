import React from 'react';
import type { TabId } from '../types';

interface BottomNavProps {
  activeTab: TabId;
  onSelect: (tab: TabId) => void;
  unreadChat: number;
  unreadMore: number;
  hidden?: boolean;
}

const ITEMS: Array<{ id: 'today' | 'progress' | 'quran' | 'chat' | 'more'; label: string }> = [
  { id: 'today', label: 'Today' },
  { id: 'progress', label: 'Progress' },
  { id: 'quran', label: 'Quran' },
  { id: 'chat', label: 'Chat' },
  { id: 'more', label: 'More' },
];

function isMoreSection(tab: TabId): boolean {
  return (
    tab === 'more' ||
    tab === 'reflect' ||
    tab === 'sadqah' ||
    tab === 'quotes' ||
    tab === 'duas' ||
    tab === 'tasbih' ||
    tab === 'notifications' ||
    tab === 'settings'
  );
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  onSelect,
  unreadChat,
  unreadMore,
  hidden = false,
}) => {
  if (hidden) return null;
  return (
  <nav
    aria-label="Main navigation"
    className="fixed bottom-0 left-0 right-0 z-30 border-t border-[var(--border)] bg-[var(--surface)] safe-pb"
  >
    <div className="mx-auto flex max-w-[430px] gap-1 px-2.5 pt-2">
      {ITEMS.map(({ id, label }) => {
        const active = id === 'more' ? isMoreSection(activeTab) : activeTab === id;
        const badgeCount = id === 'chat' ? unreadChat : id === 'more' ? unreadMore : 0;

        return (
          <button
            key={id}
            type="button"
            onClick={() => onSelect(id)}
            aria-current={active ? 'page' : undefined}
            className="relative flex-1 min-h-[48px] rounded-[14px] text-[12.5px] font-semibold transition-colors"
            style={
              active
                ? { backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }
                : { backgroundColor: 'transparent', color: 'var(--text-muted)' }
            }
          >
            <span>{label}</span>
            {badgeCount > 0 && !active && (
              <span
                className="ml-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold"
                style={{ backgroundColor: 'var(--gold)', color: '#0F1612' }}
              >
                {badgeCount > 9 ? '9+' : badgeCount}
              </span>
            )}
          </button>
        );
      })}
    </div>
  </nav>
);
};

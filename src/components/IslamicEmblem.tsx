import React from 'react';

export const CrescentEmblem: React.FC<{ className?: string }> = ({ className = 'w-12 h-12' }) => (
  <svg
    viewBox="0 0 64 64"
    fill="none"
    aria-hidden="true"
    className={className}
  >
    <path
      d="M38.5 8A24 24 0 1 0 56 44.8 20.5 20.5 0 0 1 38.5 8Z"
      fill="var(--gold)"
    />
    <path
      d="m46.5 18.5 2.4 6.1 6.1 2.4-6.1 2.4-2.4 6.1-2.4-6.1-6.1-2.4 6.1-2.4 2.4-6.1Z"
      fill="var(--gold)"
    />
    <circle cx="54" cy="14" r="1.7" fill="var(--gold)" opacity="0.7" />
  </svg>
);

export const ArchDivider: React.FC<{ className?: string }> = ({ className = 'w-24 h-3' }) => (
  <svg viewBox="0 0 120 12" fill="none" aria-hidden="true" className={className}>
    <path d="M2 6h46M72 6h46" stroke="var(--gold)" strokeOpacity="0.45" strokeWidth="1" />
    <path d="M60 1.5 64.5 6 60 10.5 55.5 6 60 1.5Z" fill="var(--gold)" fillOpacity="0.75" />
  </svg>
);

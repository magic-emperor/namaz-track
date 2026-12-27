import React from 'react';
import { PRAYERS, type DayEntry } from '../types';

interface DayArcProps {
  entry: DayEntry;
  isToday: boolean;
  labelDate?: string;
  onTogglePrayer: (index: number) => void;
}

/**
 * Coordinates along a clean semicircle sun-path arc (viewBox 0 0 320 185).
 * Center: (160, 146), Radius: 118.
 */
const ARC_POINTS = [
  { angleDeg: 180, labelDy: 24, dxOffset: 0 }, // Fajr (left base)
  { angleDeg: 135, labelDy: -18, dxOffset: -6 }, // Dhuhr (upper left — above node so 100% never overlaps)
  { angleDeg: 90, labelDy: -18, dxOffset: 0 },  // Asr (apex — above node)
  { angleDeg: 45, labelDy: -18, dxOffset: 8 },  // Maghrib (upper right — above node)
  { angleDeg: 0, labelDy: 24, dxOffset: 0 },   // Isha (right base)
];

const CX = 160;
const CY = 152;
const R = 112;

export const DayArc: React.FC<DayArcProps> = ({ entry, isToday, labelDate, onTogglePrayer }) => {
  const excused = !!entry.x;
  const completedCount = PRAYERS.filter((_, idx) => !!entry.p?.[idx]).length;
  const percent = completedCount * 20;

  return (
    <section className="card px-3 pt-4 pb-3" aria-label="Daily prayer progress arc">
      <svg
        viewBox="0 0 320 194"
        className="mx-auto block w-full max-w-[330px] overflow-visible"
        role="img"
        aria-label={excused ? 'Excused day' : `${percent}% — ${completedCount} of 5 prayers done`}
      >
        {/* Dashed baseline */}
        <line
          x1={CX - R}
          y1={CY}
          x2={CX + R}
          y2={CY}
          stroke="var(--border)"
          strokeWidth="1.5"
          strokeDasharray="3 5"
        />

        {/* Sun path arc */}
        <path
          d={`M ${CX - R} ${CY} A ${R} ${R} 0 0 1 ${CX + R} ${CY}`}
          fill="none"
          stroke="var(--border)"
          strokeWidth="4.5"
          strokeLinecap="round"
        />

        {/* Center total */}
        <text
          x={CX}
          y={excused ? CY - 24 : CY - 28}
          textAnchor="middle"
          fill="var(--text)"
          style={{
            fontFamily: 'Marcellus, Georgia, serif',
            fontSize: excused ? '34px' : '48px',
            fontWeight: 400,
          }}
        >
          {excused ? 'Excused' : `${percent}%`}
        </text>
        <text
          x={CX}
          y={CY - 2}
          textAnchor="middle"
          fill="var(--text-muted)"
          style={{ fontFamily: 'Figtree, sans-serif', fontSize: '13px', fontWeight: 500 }}
        >
          {excused
            ? 'Period / exempt day'
            : completedCount === 5
            ? 'All 5 completed today ✨'
            : `${completedCount} of 5 ${isToday ? 'today' : labelDate ?? 'prayed'}`}
        </text>

        {/* Five prayer nodes */}
        {PRAYERS.map((name, idx) => {
          const { angleDeg, labelDy, dxOffset } = ARC_POINTS[idx];
          const rad = (angleDeg * Math.PI) / 180;
          const x = CX + R * Math.cos(rad);
          const y = CY - R * Math.sin(rad);
          const done = !!entry.p?.[idx];

          return (
            <g
              key={name}
              onClick={() => !excused && onTogglePrayer(idx)}
              style={{ cursor: excused ? 'default' : 'pointer' }}
            >
              {/* Larger touch target */}
              <circle cx={x} cy={y} r="22" fill="transparent" />
              <circle
                cx={x}
                cy={y}
                r="10"
                fill={done && !excused ? 'var(--gold)' : 'var(--surface)'}
                stroke={excused ? 'var(--border)' : 'var(--gold)'}
                strokeWidth="2.5"
                strokeDasharray={excused ? '3 3' : undefined}
              />
              <text
                x={x + dxOffset}
                y={y + labelDy}
                textAnchor="middle"
                fill="var(--text-muted)"
                style={{ fontFamily: 'Figtree, sans-serif', fontSize: '12.5px', fontWeight: 500 }}
              >
                {name}
              </text>
            </g>
          );
        })}
      </svg>
    </section>
  );
};

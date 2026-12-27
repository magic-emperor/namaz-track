import React, { useState } from 'react';
import { ArrowLeft, RotateCcw } from 'lucide-react';

interface TasbihViewProps {
  onBack: () => void;
}

const PRESETS = [
  { id: 'subhanallah', label: 'SubhanAllah', arabic: 'سُبْحَانَ اللَّهِ', target: 33 },
  { id: 'alhamdulillah', label: 'Alhamdulillah', arabic: 'الْحَمْدُ لِلَّهِ', target: 33 },
  { id: 'allahuakbar', label: 'Allahu Akbar', arabic: 'اللَّهُ أَكْبَرُ', target: 34 },
  { id: 'astaghfirullah', label: 'Astaghfirullah', arabic: 'أَسْتَغْفِرُ اللَّهَ', target: 100 },
];

export const TasbihView: React.FC<TasbihViewProps> = ({ onBack }) => {
  const [presetIdx, setPresetIdx] = useState(0);
  const [count, setCount] = useState(0);
  const [rounds, setRounds] = useState(0);

  const preset = PRESETS[presetIdx];

  const handleTap = () => {
    const next = count + 1;
    if ('vibrate' in navigator) {
      navigator.vibrate(next >= preset.target ? [30, 40, 30] : 18);
    }
    if (next >= preset.target) {
      setCount(0);
      setRounds((r) => r + 1);
    } else {
      setCount(next);
    }
  };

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

      <div>
        <h1 className="font-display text-[26px] leading-tight text-[var(--text)]">Tasbih</h1>
        <span className="text-[13px] text-[var(--text-muted)]">
          Quiet dhikr counter with gentle vibration
        </span>
      </div>

      {/* Preset Pills */}
      <div className="grid grid-cols-2 gap-2">
        {PRESETS.map((p, idx) => {
          const active = idx === presetIdx;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setPresetIdx(idx);
                setCount(0);
                setRounds(0);
              }}
              className="rounded-[14px] border px-3 py-2.5 text-left transition"
              style={
                active
                  ? {
                      backgroundColor: 'var(--accent)',
                      borderColor: 'var(--accent)',
                      color: 'var(--accent-contrast)',
                    }
                  : {
                      backgroundColor: 'var(--surface)',
                      borderColor: 'var(--border)',
                      color: 'var(--text)',
                    }
              }
            >
              <div className="text-[13px] font-semibold">{p.label}</div>
              <div className="text-[11px] opacity-75">Goal: {p.target}</div>
            </button>
          );
        })}
      </div>

      {/* Tap Circle */}
      <section className="night-card flex flex-col items-center px-5 py-8 text-center">
        <div dir="rtl" className="text-[28px] leading-relaxed" style={{ color: 'var(--gold)' }}>
          {preset.arabic}
        </div>
        <div className="mt-1 text-[13px]" style={{ color: 'var(--night-muted)' }}>
          {preset.label} · {rounds} {rounds === 1 ? 'round' : 'rounds'} done
        </div>

        <button
          type="button"
          onClick={handleTap}
          className="mt-6 flex h-44 w-44 flex-col items-center justify-center rounded-full border-4 transition active:scale-95"
          style={{
            borderColor: 'var(--gold)',
            backgroundColor: 'rgba(255, 255, 255, 0.04)',
            color: 'var(--night-text)',
          }}
        >
          <span className="font-display tabular-nums text-[56px] leading-none">{count}</span>
          <span className="mt-1.5 text-[12px]" style={{ color: 'var(--night-muted)' }}>
            of {preset.target}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setCount(0);
            setRounds(0);
          }}
          className="mt-5 inline-flex items-center gap-1.5 rounded-[12px] border px-3.5 py-2 text-[13px] font-semibold"
          style={{ borderColor: 'var(--night-border)', color: 'var(--night-text)' }}
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset
        </button>
      </section>
    </div>
  );
};

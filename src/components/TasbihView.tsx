import React, { useEffect, useState } from 'react';
import { ArrowLeft, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { ConfirmModal } from './ConfirmModal';

interface TasbihItem {
  id: string;
  label: string;
  arabic?: string;
  target: number;
  custom?: boolean;
}

interface TasbihViewProps {
  onBack: () => void;
}

const CUSTOM_KEY = 'journey-custom-tasbih-v1';

const DEFAULT_PRESETS: TasbihItem[] = [
  { id: 'subhanallah', label: 'SubhanAllah', arabic: 'سُبْحَانَ اللَّهِ', target: 33 },
  { id: 'alhamdulillah', label: 'Alhamdulillah', arabic: 'الْحَمْدُ لِلَّهِ', target: 33 },
  { id: 'allahuakbar', label: 'Allahu Akbar', arabic: 'اللَّهُ أَكْبَرُ', target: 34 },
  { id: 'astaghfirullah', label: 'Astaghfirullah', arabic: 'أَسْتَغْفِرُ اللَّهَ', target: 100 },
];

export const TasbihView: React.FC<TasbihViewProps> = ({ onBack }) => {
  const [customItems, setCustomItems] = useState<TasbihItem[]>(() => {
    try {
      const raw = localStorage.getItem(CUSTOM_KEY);
      return raw ? (JSON.parse(raw) as TasbihItem[]) : [];
    } catch {
      return [];
    }
  });
  const [selectedId, setSelectedId] = useState<string>(DEFAULT_PRESETS[0].id);
  const [count, setCount] = useState(0);
  const [rounds, setRounds] = useState(0);
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState('');
  const [newArabic, setNewArabic] = useState('');
  const [newTarget, setNewTarget] = useState('33');
  const [deleteTarget, setDeleteTarget] = useState<TasbihItem | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(CUSTOM_KEY, JSON.stringify(customItems));
    } catch {
      // Ignore
    }
  }, [customItems]);

  const allItems = [...DEFAULT_PRESETS, ...customItems];
  const preset = allItems.find((i) => i.id === selectedId) ?? DEFAULT_PRESETS[0];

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

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const targetNum = Math.max(1, Math.min(10000, Math.floor(Number(newTarget) || 33)));
    if (!newName.trim()) return;
    const item: TasbihItem = {
      id: `custom-${Date.now()}`,
      label: newName.trim(),
      arabic: newArabic.trim() || undefined,
      target: targetNum,
      custom: true,
    };
    setCustomItems((prev) => [...prev, item]);
    setSelectedId(item.id);
    setCount(0);
    setRounds(0);
    setNewName('');
    setNewArabic('');
    setNewTarget('33');
    setShowAdd(false);
  };

  return (
    <div className="flex flex-col gap-3 px-5 pt-2 pb-6">
      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete custom Tasbih?"
        description={`Remove "${deleteTarget?.label}" from your list?`}
        confirmLabel="Delete"
        onConfirm={() => {
          const id = deleteTarget?.id;
          setDeleteTarget(null);
          if (id) {
            setCustomItems((prev) => prev.filter((c) => c.id !== id));
            if (selectedId === id) {
              setSelectedId(DEFAULT_PRESETS[0].id);
              setCount(0);
              setRounds(0);
            }
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />

      <button
        type="button"
        onClick={onBack}
        className="inline-flex w-fit items-center gap-1.5 text-[13px] font-semibold text-[var(--text-muted)] hover:text-[var(--text)]"
      >
        <ArrowLeft className="h-4 w-4" />
        More
      </button>

      <div className="flex items-start justify-between gap-2">
        <div>
          <h1 className="font-display text-[26px] leading-tight text-[var(--text)]">Tasbih</h1>
          <span className="text-[13px] text-[var(--text-muted)]">
            Quiet dhikr counter with gentle vibration
          </span>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="btn-primary flex min-h-[40px] shrink-0 items-center gap-1 px-3 text-[13px]"
        >
          <Plus className="h-4 w-4" />
          Add Tasbih
        </button>
      </div>

      {showAdd && (
        <form onSubmit={handleCreate} className="card p-4 space-y-2.5">
          <h2 className="font-display text-[20px] text-[var(--text)]">Create custom Tasbih</h2>
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            required
            placeholder="Dhikr name (e.g., Durood Sharif)"
            className="field text-[14px]"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              value={newArabic}
              onChange={(e) => setNewArabic(e.target.value)}
              dir="rtl"
              placeholder="Arabic (optional)"
              className="field text-right text-[15px]"
            />
            <input
              type="number"
              min={1}
              max={10000}
              required
              value={newTarget}
              onChange={(e) => setNewTarget(e.target.value)}
              placeholder="Repeat count"
              className="field tabular-nums text-[14px]"
            />
          </div>
          <button type="submit" className="btn-primary w-full">
            Save Tasbih
          </button>
        </form>
      )}

      {/* Preset + Custom Grid */}
      <div className="grid grid-cols-2 gap-2">
        {allItems.map((p) => {
          const active = p.id === preset.id;
          return (
            <div
              key={p.id}
              role="button"
              tabIndex={0}
              onClick={() => {
                setSelectedId(p.id);
                setCount(0);
                setRounds(0);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setSelectedId(p.id);
                  setCount(0);
                  setRounds(0);
                }
              }}
              className="flex cursor-pointer items-center justify-between gap-2 rounded-[14px] border px-3 py-2.5 text-left transition"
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
              <div className="min-w-0">
                <div className="truncate text-[13px] font-semibold">{p.label}</div>
                <div className="text-[11px] opacity-75">Goal: {p.target}</div>
              </div>
              {p.custom && (
                <button
                  type="button"
                  aria-label={`Delete ${p.label}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setDeleteTarget(p);
                  }}
                  className="shrink-0 p-1 opacity-75 hover:opacity-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Tap Circle */}
      <section className="night-card flex flex-col items-center px-5 py-8 text-center">
        {preset.arabic && (
          <div dir="rtl" className="text-[28px] leading-relaxed" style={{ color: 'var(--gold)' }}>
            {preset.arabic}
          </div>
        )}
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

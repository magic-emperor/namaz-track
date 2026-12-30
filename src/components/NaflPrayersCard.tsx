import React, { useState } from 'react';
import { Check, ChevronDown, ChevronUp, Sparkles } from 'lucide-react';
import type { DayEntry } from '../types';
import { NAFL_PRAYERS, type NaflPrayerInfo } from '../lib/naflPrayers';

interface NaflPrayersCardProps {
  entry: DayEntry;
  onSetTahajjud: (value: boolean) => void;
  onToggleNafl: (id: NaflPrayerInfo['id']) => void;
}

export const NaflPrayersCard: React.FC<NaflPrayersCardProps> = ({
  entry,
  onSetTahajjud,
  onToggleNafl,
}) => {
  const [expanded, setExpanded] = useState(false);
  const tahajjud = NAFL_PRAYERS[0];
  const otherPrayers = NAFL_PRAYERS.slice(1);
  const extraDoneCount = otherPrayers.filter((p) => Boolean(entry.nafl?.[p.id])).length;

  return (
    <section className="night-card p-4 space-y-3.5">
      {/* Primary: Tahajjud */}
      <div>
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <h2
                className="font-display text-[21px] leading-snug"
                style={{ color: 'var(--night-text)' }}
              >
                {tahajjud.name}
              </h2>
              <span
                dir="rtl"
                className="text-[14px] opacity-80"
                style={{ color: 'var(--gold)', fontFamily: 'Amiri, Georgia, serif' }}
              >
                {tahajjud.arabic}
              </span>
            </div>
            <p className="mt-0.5 text-[12px] leading-relaxed" style={{ color: 'var(--night-muted)' }}>
              {tahajjud.virtue}
            </p>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => onSetTahajjud(true)}
            className="min-h-[46px] rounded-[14px] border text-[14.5px] font-semibold transition-colors"
            style={
              entry.t === true
                ? {
                    backgroundColor: 'var(--night-active-bg)',
                    borderColor: 'var(--night-active-bg)',
                    color: 'var(--night-active-text)',
                  }
                : {
                    backgroundColor: 'transparent',
                    borderColor: 'var(--night-border)',
                    color: 'var(--night-text)',
                  }
            }
          >
            I prayed it
          </button>
          <button
            type="button"
            onClick={() => onSetTahajjud(false)}
            className="min-h-[46px] rounded-[14px] border text-[14.5px] font-semibold transition-colors"
            style={
              entry.t === false
                ? {
                    backgroundColor: 'var(--night-active-bg)',
                    borderColor: 'var(--night-active-bg)',
                    color: 'var(--night-active-text)',
                  }
                : {
                    backgroundColor: 'transparent',
                    borderColor: 'var(--night-border)',
                    color: 'var(--night-text)',
                  }
            }
          >
            I missed it
          </button>
        </div>
      </div>

      {/* Expandable Authentic Voluntary / Sunnah Prayers */}
      <div className="border-t pt-3" style={{ borderColor: 'var(--night-border)' }}>
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="flex w-full items-center justify-between gap-2 text-left"
        >
          <span
            className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold"
            style={{ color: 'var(--gold)' }}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Other Sunnah &amp; Nafl prayers
            {extraDoneCount > 0 && (
              <span
                className="rounded-full px-2 py-0.5 text-[10.5px] font-bold"
                style={{ backgroundColor: 'rgba(217,180,95,0.2)', color: 'var(--gold)' }}
              >
                {extraDoneCount} done
              </span>
            )}
          </span>
          {expanded ? (
            <ChevronUp className="h-4 w-4" style={{ color: 'var(--night-muted)' }} />
          ) : (
            <ChevronDown className="h-4 w-4" style={{ color: 'var(--night-muted)' }} />
          )}
        </button>

        {expanded && (
          <div className="mt-2.5 space-y-2">
            {otherPrayers.map((prayer) => {
              const done = Boolean(entry.nafl?.[prayer.id]);
              return (
                <button
                  key={prayer.id}
                  type="button"
                  onClick={() => onToggleNafl(prayer.id)}
                  className="flex w-full items-start gap-3 rounded-[14px] border px-3 py-2.5 text-left transition"
                  style={
                    done
                      ? {
                          borderColor: 'var(--gold)',
                          backgroundColor: 'rgba(217,180,95,0.12)',
                        }
                      : {
                          borderColor: 'var(--night-border)',
                          backgroundColor: 'rgba(255,255,255,0.03)',
                        }
                  }
                >
                  <span
                    className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition"
                    style={
                      done
                        ? {
                            borderColor: 'var(--gold)',
                            backgroundColor: 'var(--gold)',
                            color: '#0F1612',
                          }
                        : {
                            borderColor: 'var(--night-muted)',
                            color: 'transparent',
                          }
                    }
                  >
                    <Check className="h-3 w-3 stroke-[3]" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-1.5">
                      <span
                        className="text-[13.5px] font-semibold"
                        style={{ color: 'var(--night-text)' }}
                      >
                        {prayer.name}
                      </span>
                      <span
                        className="text-[10.5px] font-semibold"
                        style={{ color: 'var(--gold)' }}
                      >
                        {prayer.when}
                      </span>
                    </div>
                    <p
                      className="mt-0.5 text-[11.5px] leading-snug"
                      style={{ color: 'var(--night-muted)' }}
                    >
                      {prayer.virtue}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};

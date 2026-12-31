import React from 'react';
import { Flame, HeartHandshake, Moon } from 'lucide-react';

export interface PartnerTodaySummary {
  found: boolean;
  done: number;
  excused: boolean;
  tahajjud: boolean;
  streak: number;
}

interface TogetherTodayCardProps {
  myName: string;
  myAvatarUrl?: string | null;
  myDone: number;
  myExcused: boolean;
  myTahajjud: boolean;
  myStreak: number;
  partnerName: string;
  partnerAvatarUrl?: string | null;
  partner: PartnerTodaySummary | null;
}

const PersonRing: React.FC<{
  name: string;
  avatarUrl?: string | null;
  done: number;
  excused: boolean;
  tahajjud: boolean;
  streak: number;
  accentColor: string;
}> = ({ name, avatarUrl, done, excused, tahajjud, streak, accentColor }) => {
  const pct = excused ? 100 : Math.min(100, Math.round((done / 5) * 100));
  const r = 24;
  const circ = 2 * Math.PI * r;
  const dash = circ - (pct / 100) * circ;

  return (
    <div className="flex flex-1 flex-col items-center gap-1.5 rounded-[16px] border border-[var(--border)] bg-[var(--bg)]/60 px-2.5 py-3">
      <div className="relative flex h-14 w-14 items-center justify-center">
        <svg className="h-14 w-14 -rotate-90" viewBox="0 0 56 56" aria-hidden="true">
          <circle
            cx="28"
            cy="28"
            r={r}
            fill="none"
            stroke="var(--border)"
            strokeWidth="3.5"
          />
          <circle
            cx="28"
            cy="28"
            r={r}
            fill="none"
            stroke={excused ? 'var(--gold)' : accentColor}
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeDasharray={circ}
            strokeDashoffset={dash}
            style={{ transition: 'stroke-dashoffset 450ms ease' }}
          />
        </svg>
        <div className="absolute flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-[var(--accent-soft)] text-[14px] font-bold text-[var(--accent)]">
          {avatarUrl ? (
            <img src={avatarUrl} alt={name} className="h-full w-full object-cover" />
          ) : (
            <span>{(name || 'M')[0]?.toUpperCase()}</span>
          )}
        </div>
      </div>

      <div className="max-w-full truncate text-[13px] font-semibold text-[var(--text)]">
        {name}
      </div>

      <div className="text-[12px] font-bold tabular-nums" style={{ color: excused ? 'var(--gold)' : accentColor }}>
        {excused ? 'Excused' : `${done} of 5`}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-1.5 text-[10.5px] font-semibold text-[var(--text-muted)]">
        {streak > 0 && (
          <span className="inline-flex items-center gap-0.5 text-[var(--gold)]">
            <Flame className="h-3 w-3" />
            {streak}d
          </span>
        )}
        {tahajjud && (
          <span className="inline-flex items-center gap-0.5 text-[var(--accent)]">
            <Moon className="h-3 w-3" />
            Tahajjud
          </span>
        )}
        {streak === 0 && !tahajjud && <span>Keep going</span>}
      </div>
    </div>
  );
};

export const TogetherTodayCard: React.FC<TogetherTodayCardProps> = ({
  myName,
  myAvatarUrl,
  myDone,
  myExcused,
  myTahajjud,
  myStreak,
  partnerName,
  partnerAvatarUrl,
  partner,
}) => {
  if (!partner || !partner.found) return null;

  const bothComplete =
    (myExcused || myDone >= 5) && (partner.excused || partner.done >= 5);
  const message = bothComplete
    ? 'MashAllah — both of you kept your Salah today.'
    : myDone > partner.done && !partner.excused
    ? `Send ${partnerName} a gentle reminder & dua.`
    : partner.done > myDone && !myExcused
    ? `${partnerName} is ahead today — catch up with ease.`
    : 'Walking toward Allah together, one Salah at a time.';

  return (
    <section className="card p-3.5" aria-label="Together Today">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5">
          <HeartHandshake className="h-4 w-4 text-[var(--gold)]" />
          <h2 className="font-display text-[16px] text-[var(--text)]">Together Today</h2>
        </div>
        {(myDone === 5 && partner.done === 5) && (
          <span className="rounded-full bg-[var(--gold-soft)] px-2.5 py-0.5 text-[10.5px] font-bold text-[var(--gold)]">
            Alhamdulillah 10/10
          </span>
        )}
      </div>

      <div className="flex items-stretch gap-2.5">
        <PersonRing
          name={myName}
          avatarUrl={myAvatarUrl}
          done={myDone}
          excused={myExcused}
          tahajjud={myTahajjud}
          streak={myStreak}
          accentColor="var(--accent)"
        />
        <PersonRing
          name={partnerName}
          avatarUrl={partnerAvatarUrl}
          done={partner.done}
          excused={partner.excused}
          tahajjud={partner.tahajjud}
          streak={partner.streak}
          accentColor="var(--gold)"
        />
      </div>

      <p className="mt-2.5 text-center text-[11.5px] text-[var(--text-muted)]">{message}</p>
    </section>
  );
};

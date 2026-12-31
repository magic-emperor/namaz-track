import React, { useEffect, useState } from 'react';
import { Delete, Fingerprint, Lock } from 'lucide-react';
import type { AppLockMethod } from '../hooks/useAppLock';

interface AppLockScreenProps {
  method: AppLockMethod;
  hasPin: boolean;
  supportsBiometric: boolean;
  onVerifyPin: (pin: string) => Promise<boolean>;
  onUnlockBiometric: () => Promise<boolean>;
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'bio', '0', 'del'] as const;

export const AppLockScreen: React.FC<AppLockScreenProps> = ({
  method,
  hasPin,
  supportsBiometric,
  onVerifyPin,
  onUnlockBiometric,
}) => {
  const [digits, setDigits] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  const canBio = supportsBiometric && (method === 'biometric' || method === 'both');
  const canPin = hasPin && (method === 'pin' || method === 'both');

  useEffect(() => {
    if (canBio) {
      void onUnlockBiometric();
    }
    // Prompt automatically once when lock screen mounts
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleDigit = async (d: string) => {
    if (!canPin || checking || digits.length >= 4) return;
    setError(null);
    const next = digits + d;
    setDigits(next);
    if (next.length === 4) {
      setChecking(true);
      const ok = await onVerifyPin(next);
      setChecking(false);
      if (!ok) {
        if ('vibrate' in navigator) navigator.vibrate([40, 40, 40]);
        setError('Incorrect PIN. Please try again.');
        setDigits('');
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center px-6 text-center"
      style={{
        background: 'linear-gradient(160deg, #16241B 0%, #0F1612 60%, #0B100D 100%)',
        color: '#EEE9DB',
      }}
    >
      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full border border-[#D9B45F]/50 bg-[#D9B45F]/12 text-[#D9B45F] shadow-xl">
        <Lock className="h-7 w-7" />
      </div>

      <h1 className="font-display text-[26px] tracking-wide text-[#EEE9DB]">Journey is locked</h1>
      <p className="mt-1 text-[13px] text-[#A9B6AA]">
        {canPin
          ? 'Enter your 4-digit PIN to continue'
          : 'Use your fingerprint or phone screen lock to unlock'}
      </p>

      {canPin && (
        <>
          <div className="my-6 flex items-center justify-center gap-4">
            {[0, 1, 2, 3].map((idx) => (
              <span
                key={idx}
                className="h-3.5 w-3.5 rounded-full border-2 transition-all duration-150"
                style={
                  idx < digits.length
                    ? { backgroundColor: '#D9B45F', borderColor: '#D9B45F', transform: 'scale(1.1)' }
                    : { backgroundColor: 'transparent', borderColor: 'rgba(217,180,95,0.45)' }
                }
              />
            ))}
          </div>

          {error && (
            <p className="mb-3 text-[12.5px] font-semibold text-[#E87E72]">{error}</p>
          )}

          <div className="grid w-full max-w-[270px] grid-cols-3 gap-3">
            {KEYS.map((k) => {
              if (k === 'bio') {
                return canBio ? (
                  <button
                    key={k}
                    type="button"
                    aria-label="Unlock with fingerprint"
                    onClick={() => void onUnlockBiometric()}
                    className="flex h-16 items-center justify-center rounded-full border border-[#D9B45F]/40 bg-white/5 text-[#D9B45F] transition active:scale-95"
                  >
                    <Fingerprint className="h-6 w-6" />
                  </button>
                ) : (
                  <span key={k} />
                );
              }
              if (k === 'del') {
                return (
                  <button
                    key={k}
                    type="button"
                    aria-label="Delete digit"
                    onClick={() => {
                      setError(null);
                      setDigits((p) => p.slice(0, -1));
                    }}
                    className="flex h-16 items-center justify-center rounded-full bg-white/5 text-[#A9B6AA] transition active:scale-95"
                  >
                    <Delete className="h-5 w-5" />
                  </button>
                );
              }
              return (
                <button
                  key={k}
                  type="button"
                  disabled={checking}
                  onClick={() => void handleDigit(k)}
                  className="flex h-16 items-center justify-center rounded-full border border-white/10 bg-white/8 text-[22px] font-semibold text-[#EEE9DB] transition hover:bg-white/14 active:scale-95"
                >
                  {k}
                </button>
              );
            })}
          </div>
        </>
      )}

      {!canPin && canBio && (
        <button
          type="button"
          onClick={() => void onUnlockBiometric()}
          className="mt-7 inline-flex items-center gap-2 rounded-full px-6 py-3 text-[14px] font-bold text-[#0F1612] shadow-lg transition active:scale-95"
          style={{ backgroundColor: '#D9B45F' }}
        >
          <Fingerprint className="h-5 w-5" />
          Unlock with Fingerprint
        </button>
      )}
    </div>
  );
};

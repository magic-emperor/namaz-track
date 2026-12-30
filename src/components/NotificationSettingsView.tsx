import React, { useEffect, useState } from 'react';
import { ArrowLeft, Bell, Volume2 } from 'lucide-react';
import type { NotifAccent, NotifSound, NotificationPrefs } from '../types';
import { NOTIF_ACCENT_HEX, NOTIF_SOUND_OPTIONS } from '../hooks/useNotificationPrefs';
import {
  canUseBrowserNotifications,
  playGentleAlarmChime,
  requestNotificationPermission,
} from '../lib/times';
import {
  isNativeAndroid,
  requestNativeNotificationPermissions,
  showNativeStyledNotification,
} from '../lib/nativeBridge';

interface NotificationSettingsViewProps {
  prefs: NotificationPrefs;
  pushSubscribed: boolean;
  onEnablePush: () => Promise<void>;
  onUpdate: (patch: Partial<NotificationPrefs>) => void;
  onBack: () => void;
}

export const NotificationSettingsView: React.FC<NotificationSettingsViewProps> = ({
  prefs,
  pushSubscribed,
  onEnablePush,
  onUpdate,
  onBack,
}) => {
  const nativeApp = isNativeAndroid();
  const [browserPerm, setBrowserPerm] = useState<string>(() => {
    if (nativeApp) return 'prompt';
    if (!canUseBrowserNotifications()) return 'unsupported';
    try {
      return typeof Notification !== 'undefined' ? Notification.permission : 'unsupported';
    } catch {
      return 'unsupported';
    }
  });

  useEffect(() => {
    if (!nativeApp) return;
    void requestNativeNotificationPermissions().then((granted) => {
      setBrowserPerm(granted ? 'granted' : 'default');
    });
  }, [nativeApp]);

  const accentInfo = NOTIF_ACCENT_HEX[prefs.accent];

  const toggleRow = (key: keyof NotificationPrefs, title: string, desc: string) => {
    const val = Boolean(prefs[key]);
    return (
      <label className="flex cursor-pointer items-center justify-between gap-3 py-3">
        <div>
          <div className="text-[14px] font-semibold text-[var(--text)]">{title}</div>
          <div className="text-[12px] text-[var(--text-muted)]">{desc}</div>
        </div>
        <input
          type="checkbox"
          checked={val}
          onChange={(e) => onUpdate({ [key]: e.target.checked })}
          className="h-5 w-5 shrink-0 rounded accent-[var(--accent)]"
        />
      </label>
    );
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
        <h1 className="font-display text-[26px] leading-tight text-[var(--text)]">Notifications</h1>
        <span className="text-[13px] text-[var(--text-muted)]">
          Customize what notifies you, how it looks &amp; its color
        </span>
      </div>

      {/* Browser Permission */}
      <section className="card p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Bell className="h-5 w-5 text-[var(--gold)]" />
            <div>
              <div className="text-[14px] font-semibold text-[var(--text)]">Device alerts</div>
              <div className="text-[12px] text-[var(--text-muted)]">
                {nativeApp
                  ? browserPerm === 'granted'
                    ? 'Native Forest-Green & Gold banners + offline prayer alarms active ✓'
                    : 'Tap Enable to allow native alerts & prayer alarms'
                  : browserPerm === 'granted'
                  ? pushSubscribed
                    ? 'Closed-app Web Push active ✓'
                    : 'Allowed — tap Sync Push to register'
                  : browserPerm === 'denied'
                  ? 'Blocked in browser settings'
                  : browserPerm === 'unsupported'
                  ? 'Not supported here'
                  : 'Tap Enable for closed-app alerts'}
              </div>
            </div>
          </div>
          {nativeApp ? (
            <button
              type="button"
              onClick={async () => {
                const granted = await requestNativeNotificationPermissions();
                setBrowserPerm(granted ? 'granted' : 'denied');
                if (granted) {
                  await showNativeStyledNotification({
                    title: 'Journey · Banner Active',
                    body: 'Your custom Forest-Green & Gold notifications and offline prayer alarms are ready.',
                    tag: 'journey-test',
                    targetTab: 'today',
                  });
                }
              }}
              className="btn-primary min-h-[38px] shrink-0 px-3.5 text-[13px]"
            >
              {browserPerm === 'granted' ? 'Preview' : 'Enable'}
            </button>
          ) : (
            browserPerm !== 'unsupported' &&
            (browserPerm !== 'granted' || !pushSubscribed) && (
              <button
                type="button"
                onClick={async () => {
                  const next = await requestNotificationPermission();
                  setBrowserPerm(next);
                  if (next === 'granted') await onEnablePush();
                }}
                className="btn-primary min-h-[38px] shrink-0 px-3.5 text-[13px]"
              >
                {browserPerm === 'granted' ? 'Sync Push' : 'Enable'}
              </button>
            )
          )}
        </div>
      </section>

      {/* What should notify you */}
      <section className="card divide-y divide-[var(--border)] px-4 py-1">
        {toggleRow('prayerTimes', 'Prayer time alerts', 'Ring when Fajr, Dhuhr, Asr, Maghrib, or Isha starts')}
        {toggleRow('dailyAlarms', 'Daily plan alarms', 'Alarms for your Nafl, Quran, or work notes')}
        {toggleRow(
          'partnerUpdates',
          'Partner progress & Dua updates',
          'Notify when Faizan/Mehnaz completes a prayer, Tahajjud, task, or posts a Dua'
        )}
        {toggleRow('newQuotes', 'New Quran quotes', 'Alert when a new quote or ayah is shared')}
        {toggleRow('deenQuestions', 'Deen questions', 'Alert when a Question is asked in chat')}
        {toggleRow('chatMessages', 'Regular chat messages', 'Turn off if you only want prayers & quotes')}
      </section>

      {/* Content & Sound */}
      <section className="card divide-y divide-[var(--border)] px-4 py-1">
        {toggleRow('showPreview', 'Show message preview', 'Display quote/chat text inside the banner')}
        <div className="py-3">
          <label className="flex cursor-pointer items-center justify-between gap-3">
            <div>
              <div className="text-[14px] font-semibold text-[var(--text)]">Play notification sound</div>
              <div className="text-[12px] text-[var(--text-muted)]">Choose from 3 gentle tones for alarms &amp; alerts</div>
            </div>
            <input
              type="checkbox"
              checked={prefs.soundEnabled}
              onChange={(e) => onUpdate({ soundEnabled: e.target.checked })}
              className="h-5 w-5 shrink-0 rounded accent-[var(--accent)]"
            />
          </label>

          {prefs.soundEnabled && (
            <div className="mt-3 space-y-2">
              {NOTIF_SOUND_OPTIONS.map((opt) => {
                const active = prefs.soundTone === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      onUpdate({ soundTone: opt.id as NotifSound });
                      playGentleAlarmChime(opt.id);
                    }}
                    className="flex w-full items-center justify-between gap-3 rounded-[12px] border px-3 py-2.5 text-left transition"
                    style={
                      active
                        ? {
                            borderColor: 'var(--accent)',
                            backgroundColor: 'var(--accent-soft)',
                          }
                        : {
                            borderColor: 'var(--border)',
                            backgroundColor: 'var(--bg)',
                          }
                    }
                  >
                    <div>
                      <div className="text-[13px] font-semibold text-[var(--text)]">{opt.label}</div>
                      <div className="text-[11.5px] text-[var(--text-muted)]">{opt.desc}</div>
                    </div>
                    <span
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
                      style={{
                        backgroundColor: active ? 'var(--accent)' : 'var(--surface)',
                        color: active ? 'var(--accent-contrast)' : 'var(--text-muted)',
                      }}
                      aria-hidden="true"
                    >
                      <Volume2 className="h-4 w-4" />
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Appearance & Color Customizer */}
      <section className="card p-4 space-y-4">
        <h2 className="font-display text-[20px] text-[var(--text)]">Banner appearance</h2>

        <div>
          <div className="mb-2 text-[13px] font-semibold text-[var(--text)]">Accent color</div>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(NOTIF_ACCENT_HEX) as NotifAccent[]).map((key) => {
              const info = NOTIF_ACCENT_HEX[key];
              const active = prefs.accent === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => onUpdate({ accent: key })}
                  className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12.5px] font-semibold"
                  style={{
                    borderColor: active ? info.border : 'var(--border)',
                    backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg)',
                  }}
                >
                  <span
                    className="h-3.5 w-3.5 rounded-full border border-black/15"
                    style={{ backgroundColor: info.bg }}
                  />
                  {info.label}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <div className="mb-2 text-[13px] font-semibold text-[var(--text)]">Banner style</div>
          <div className="grid grid-cols-2 gap-2">
            {(['compact', 'detailed'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => onUpdate({ style: st })}
                className="min-h-[40px] rounded-[12px] border text-[13px] font-semibold capitalize"
                style={
                  prefs.style === st
                    ? {
                        backgroundColor: 'var(--accent)',
                        borderColor: 'var(--accent)',
                        color: 'var(--accent-contrast)',
                      }
                    : {
                        backgroundColor: 'var(--bg)',
                        borderColor: 'var(--border)',
                        color: 'var(--text-muted)',
                      }
                }
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="mb-2 text-[13px] font-semibold text-[var(--text)]">Display duration</div>
          <div className="grid grid-cols-3 gap-2">
            {([3, 5, 8] as const).map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => onUpdate({ durationSec: sec })}
                className="min-h-[40px] rounded-[12px] border text-[13px] font-semibold tabular-nums"
                style={
                  prefs.durationSec === sec
                    ? {
                        backgroundColor: 'var(--accent)',
                        borderColor: 'var(--accent)',
                        color: 'var(--accent-contrast)',
                      }
                    : {
                        backgroundColor: 'var(--bg)',
                        borderColor: 'var(--border)',
                        color: 'var(--text-muted)',
                      }
                }
              >
                {sec}s
              </button>
            ))}
          </div>
        </div>

        {/* Live Preview (upgraded sleek notification look) */}
        <div
          className="overflow-hidden rounded-[20px] border shadow-lg"
          style={{
            background: 'linear-gradient(145deg, #18261E, #0F1813)',
            borderColor: `${accentInfo.bg}66`,
          }}
        >
          <div className="flex items-center gap-3 px-3.5 py-3">
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
              style={{
                backgroundColor: `${accentInfo.bg}24`,
                border: `1px solid ${accentInfo.bg}66`,
                color: accentInfo.bg,
              }}
              aria-hidden="true"
            >
              <Bell className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <div
                className="text-[11px] font-bold uppercase tracking-wider"
                style={{ color: accentInfo.bg }}
              >
                Live preview · Asr Prayer
              </div>
              {prefs.style === 'detailed' && prefs.showPreview && (
                <div className="mt-0.5 text-[13px] text-[#EEE9DB]">
                  For indeed, with hardship comes ease. (94:6)
                </div>
              )}
            </div>
          </div>
          <div
            className="h-[3px] w-full"
            style={{ backgroundColor: `${accentInfo.bg}AA` }}
            aria-hidden="true"
          />
        </div>
      </section>
    </div>
  );
};

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bell, Loader2, Pause, Play, SkipForward, X } from 'lucide-react';
import { PRAYERS, type ChatMessage, type DailyPlan, type DayEntry, type PlanCategory, type PrayerSchedule, type TabId } from './types';
import { useAuth } from './hooks/useAuth';
import { useTheme } from './hooks/useTheme';
import { useTracker } from './hooks/useTracker';
import { useDeen } from './hooks/useDeen';
import { usePlanner } from './hooks/usePlanner';
import { useChat } from './hooks/useChat';
import { useDuas } from './hooks/useDuas';
import { usePushSubscription } from './hooks/usePushSubscription';
import { useUserProfiles } from './hooks/useUserProfiles';
import { useSharedDailyNotes } from './hooks/useSharedDailyNotes';
import { useOtaUpdater } from './hooks/useOtaUpdater';
import { useQuranProgress } from './hooks/useQuranProgress';
import { useQuranAudio } from './hooks/useQuranAudio';
import { useAppLock } from './hooks/useAppLock';
import { AppLockScreen } from './components/AppLockScreen';
import type { PartnerTodaySummary } from './components/TogetherTodayCard';
import { NOTIF_ACCENT_HEX, useNotificationPrefs } from './hooks/useNotificationPrefs';
import { calculateSadqah, calculateStreaks, formatMoney } from './lib/calculations';
import { isDisplayNameLocked, resolveDisplayName } from './lib/profiles';
import { Header } from './components/Header';
import { BottomNav } from './components/BottomNav';
import { AuthView } from './components/AuthView';
import { TodayView } from './components/TodayView';
import { HistoryView } from './components/HistoryView';
import { QuranView } from './components/QuranView';
import { ChatView } from './components/ChatView';
import { MoreView } from './components/MoreView';
import { ReflectView } from './components/ReflectView';
import { SadqahView } from './components/SadqahView';
import { QuotesView } from './components/QuotesView';
import { DuasView } from './components/DuasView';
import { TasbihView } from './components/TasbihView';
import { NotificationSettingsView } from './components/NotificationSettingsView';
import { SettingsView } from './components/SettingsView';
import { SiteFooter } from './components/SiteFooter';
import { supabase } from './lib/supabase';
import {
  showNativeStyledNotification,
  syncNativeSoundPrefs,
  syncNativeStatusBar,
} from './lib/nativeBridge';

const VALID_TABS = new Set<TabId>([
  'today',
  'progress',
  'quran',
  'chat',
  'more',
  'reflect',
  'sadqah',
  'quotes',
  'duas',
  'tasbih',
  'notifications',
  'settings',
]);

const MORE_SUB_TABS = new Set<TabId>([
  'reflect',
  'sadqah',
  'quotes',
  'duas',
  'tasbih',
  'notifications',
  'settings',
]);

function readInitialTabFromUrl(): TabId {
  try {
    const raw = new URLSearchParams(window.location.search).get('tab') as TabId | null;
    if (raw && VALID_TABS.has(raw)) return raw;
  } catch {
    // Ignore
  }
  return 'today';
}

function buildTabUrl(tab: TabId): string {
  const path = window.location.pathname || '/';
  return tab === 'today' ? path : `${path}?tab=${tab}`;
}

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabId>(readInitialTabFromUrl);
  const historyDepthRef = useRef<number>(0);
  const [vvState, setVvState] = useState<{
    height: number | null;
    offsetTop: number;
    keyboardOpen: boolean;
  }>({
    height: null,
    offsetTop: 0,
    keyboardOpen: false,
  });

  // Track mobile keyboard via VisualViewport so Chat hugs cleanly above the keyboard like WhatsApp
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const onResize = () => {
      const kbOpen = window.innerHeight - vv.height > 130;
      setVvState({ height: vv.height, offsetTop: vv.offsetTop, keyboardOpen: kbOpen });
    };
    onResize();
    vv.addEventListener('resize', onResize);
    vv.addEventListener('scroll', onResize);
    return () => {
      vv.removeEventListener('resize', onResize);
      vv.removeEventListener('scroll', onResize);
    };
  }, []);

  // Lock outer body scroll completely while inside WhatsApp-style full-screen Chat
  useEffect(() => {
    if (activeTab !== 'chat') return;
    const prevOverflow = document.body.style.overflow;
    const prevOverscroll = document.body.style.overscrollBehaviorY;
    document.body.style.overflow = 'hidden';
    document.body.style.overscrollBehaviorY = 'none';
    return () => {
      document.body.style.overflow = prevOverflow;
      document.body.style.overscrollBehaviorY = prevOverscroll;
    };
  }, [activeTab]);

  const auth = useAuth();
  const metaName =
    typeof auth.user?.user_metadata?.display_name === 'string'
      ? auth.user.user_metadata.display_name
      : null;
  const metaLocked = auth.user?.user_metadata?.name_locked === true;
  const displayName = useMemo(
    () =>
      auth.demoMode
        ? auth.demoName.name
        : resolveDisplayName(auth.user?.email, metaName),
    [auth.demoMode, auth.demoName.name, auth.user?.email, metaName]
  );
  const nameLocked = auth.demoMode
    ? auth.demoName.locked
    : isDisplayNameLocked(auth.user?.email, metaLocked);
  const senderName = displayName || auth.user?.email?.split('@')[0] || 'Member';

  const notif = useNotificationPrefs();
  const push = usePushSubscription(auth.user, auth.demoMode);
  const profiles = useUserProfiles(auth.user, displayName, auth.demoMode);
  const showNoteToastRef = useRef<((title: string, body: string) => void) | null>(null);
  const sharedDailyNotes = useSharedDailyNotes(
    auth.user,
    senderName,
    auth.demoMode,
    (note) => {
      const label = note.author_name || 'Your partner';
      showNoteToastRef.current?.(`Daily note from ${label}`, note.body);
    }
  );
  const ota = useOtaUpdater();
  const tracker = useTracker({ user: auth.user, demoMode: auth.demoMode });
  const partnerNickname = tracker.settings.partner_name ?? null;
  const [myNicknameFromPartner, setMyNicknameFromPartner] = useState<string | null>(null);
  const [partnerToday, setPartnerToday] = useState<PartnerTodaySummary | null>(null);
  const appLock = useAppLock();

  useEffect(() => {
    if (auth.demoMode || !auth.user || !supabase) {
      setMyNicknameFromPartner(null);
      setPartnerToday(null);
      return;
    }
    let cancelled = false;
    const loadPartnerData = async () => {
      if (!supabase) return;
      try {
        const [nickRes, summaryRes] = await Promise.all([
          supabase.rpc('get_my_nickname_from_partner'),
          supabase.rpc('get_partner_today_summary', { p_day: tracker.today }),
        ]);
        if (!cancelled && typeof nickRes.data === 'string' && nickRes.data.trim()) {
          setMyNicknameFromPartner(nickRes.data.trim());
        }
        if (!cancelled && summaryRes.data && typeof summaryRes.data === 'object') {
          setPartnerToday(summaryRes.data as PartnerTodaySummary);
        }
      } catch {
        // Non-blocking
      }
    };
    void loadPartnerData();
    const onVis = () => {
      if (document.visibilityState === 'visible') void loadPartnerData();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [auth.demoMode, auth.user, tracker.today]);
  const deen = useDeen({ user: auth.user, displayName, demoMode: auth.demoMode });
  const planner = usePlanner({
    user: auth.user,
    demoMode: auth.demoMode,
    notifPrefs: notif.prefs,
    entries: tracker.entries,
    entriesReady: !tracker.loading,
  });
  const chat = useChat({
    user: auth.user,
    senderName,
    demoMode: auth.demoMode,
    isChatOpen: activeTab === 'chat',
    notifPrefs: notif.prefs,
  });
  showNoteToastRef.current = (t, b) => {
    chat.showToast(t, b);
    void showNativeStyledNotification({
      title: t,
      body: b,
      tag: 'journey-daily-note',
      targetTab: 'today',
    });
  };
  const duas = useDuas({
    user: auth.user,
    senderName,
    demoMode: auth.demoMode,
    isDuasOpen: activeTab === 'duas',
    notifPrefs: notif.prefs,
    onToast: (t, b) => chat.showToast(t, b),
  });
  const quran = useQuranProgress(auth.user, auth.demoMode);
  const quranAudio = useQuranAudio({ onProgressUpdate: (p) => void quran.updateProgress(p) });
  const theme = useTheme(auth.user || auth.demoMode ? tracker.settings.theme : undefined);

  useEffect(() => {
    void syncNativeStatusBar(theme.isDark);
  }, [theme.isDark]);

  useEffect(() => {
    void syncNativeSoundPrefs(notif.prefs.soundEnabled, notif.prefs.soundTone);
  }, [notif.prefs.soundEnabled, notif.prefs.soundTone]);

  const streaks = useMemo(
    () => calculateStreaks(tracker.entries, tracker.today),
    [tracker.entries, tracker.today]
  );

  const sadqah = useMemo(
    () =>
      calculateSadqah(
        tracker.entries,
        tracker.payments,
        tracker.settings.start_date,
        tracker.settings.sadqah_rate,
        tracker.today
      ),
    [
      tracker.entries,
      tracker.payments,
      tracker.settings.start_date,
      tracker.settings.sadqah_rate,
      tracker.today,
    ]
  );

  const handleToggleTheme = () => {
    const next = theme.isDark ? 'light' : 'dark';
    theme.setPreference(next);
    if (auth.user || auth.demoMode) {
      void tracker.updateSettings({ theme: next });
    }
  };

  const navigate = useCallback(
    (tab: TabId) => {
      if (tab === 'quotes') chat.clearUnreadQuotes();
      if (tab === activeTab) return;

      const wasTop = !MORE_SUB_TABS.has(activeTab);
      const nextIsSub = MORE_SUB_TABS.has(tab);

      try {
        if (tab === 'today') {
          if (historyDepthRef.current > 0) {
            const stepsBack = historyDepthRef.current;
            historyDepthRef.current = 0;
            setActiveTab('today');
            window.scrollTo({ top: 0, behavior: 'smooth' });
            window.history.go(-stepsBack);
            return;
          }
          window.history.replaceState({ tab: 'today', depth: 0 }, '', buildTabUrl('today'));
          historyDepthRef.current = 0;
        } else if (nextIsSub) {
          if (MORE_SUB_TABS.has(activeTab)) {
            window.history.replaceState(
              { tab, depth: historyDepthRef.current },
              '',
              buildTabUrl(tab)
            );
          } else {
            const nextDepth = historyDepthRef.current + 1;
            window.history.pushState({ tab, depth: nextDepth }, '', buildTabUrl(tab));
            historyDepthRef.current = nextDepth;
          }
        } else if (activeTab === 'today') {
          window.history.pushState({ tab, depth: 1 }, '', buildTabUrl(tab));
          historyDepthRef.current = 1;
        } else if (wasTop) {
          window.history.replaceState({ tab, depth: 1 }, '', buildTabUrl(tab));
          historyDepthRef.current = 1;
        } else {
          window.history.pushState({ tab, depth: 1 }, '', buildTabUrl(tab));
          historyDepthRef.current = 1;
        }
      } catch {
        // Ignore history restrictions in sandboxed iframes
      }

      setActiveTab(tab);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [activeTab, chat]
  );

  const goBackOrFallback = useCallback(
    (fallback: TabId) => {
      if (historyDepthRef.current > 0) {
        try {
          window.history.back();
          return;
        } catch {
          // Fallback below
        }
      }
      navigate(fallback);
    },
    [navigate]
  );

  // Sync initial history entry (including push deep-links like /?tab=chat) & Android Back button
  useEffect(() => {
    const initialTab = readInitialTabFromUrl();
    try {
      if (initialTab !== 'today') {
        window.history.replaceState({ tab: 'today', depth: 0 }, '', buildTabUrl('today'));
        const nextDepth = MORE_SUB_TABS.has(initialTab) ? 2 : 1;
        if (MORE_SUB_TABS.has(initialTab)) {
          window.history.pushState({ tab: 'more', depth: 1 }, '', buildTabUrl('more'));
        }
        window.history.pushState({ tab: initialTab, depth: nextDepth }, '', buildTabUrl(initialTab));
        historyDepthRef.current = nextDepth;
      } else {
        window.history.replaceState({ tab: 'today', depth: 0 }, '', buildTabUrl('today'));
        historyDepthRef.current = 0;
      }
    } catch {
      // Ignore
    }

    const onPopState = (event: PopStateEvent) => {
      const state = event.state as { tab?: TabId; depth?: number } | null;
      const targetTab =
        state?.tab && VALID_TABS.has(state.tab) ? state.tab : readInitialTabFromUrl();
      historyDepthRef.current =
        typeof state?.depth === 'number' ? Math.max(0, state.depth) : targetTab === 'today' ? 0 : 1;
      setActiveTab(targetTab);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const handleSaveBookmark = async (item: {
    ref_key?: string;
    kind: 'quote' | 'verse';
    arabic?: string;
    text: string;
    source: string;
  }) => {
    const err = await deen.toggleSaveItem(item);
    if (!err) {
      chat.showToast('Bookmarks updated', 'View saved items in More → Quran Quotes → Bookmarks', 3);
    }
    return err;
  };

  const handleUpdateEntryWithAlert = (day: string, updater: (draft: DayEntry) => void) => {
    const prev = tracker.entries[day] ?? {};
    const prevP = prev.p ? [...prev.p] : [0, 0, 0, 0, 0];
    const prevT = prev.t;

    const draft: DayEntry = {
      ...prev,
      p: prev.p ? [...prev.p] : [0, 0, 0, 0, 0],
      pt: prev.pt ? [...prev.pt] : [null, null, null, null, null],
    };
    updater(draft);
    tracker.updateDayEntry(day, updater);

    if (day !== tracker.today || draft.x) return;

    const nextP = draft.p ?? [0, 0, 0, 0, 0];
    const newlyDoneIdx = PRAYERS.findIndex((_, i) => !prevP[i] && Boolean(nextP[i]));
    const nextDoneCount = nextP.reduce((s, v) => s + (v ? 1 : 0), 0);

    if (newlyDoneIdx >= 0) {
      if (nextDoneCount === 5) {
        const t = `${senderName} completed all 5 prayers!`;
        const b = 'Alhamdulillah — Fajr to Isha all done today.';
        void duas.emitActivity('all_prayers', t, b);
        void push.sendPushToPartner({ title: t, body: b, tag: 'all-prayers', url: '/' });
      } else {
        const pName = PRAYERS[newlyDoneIdx];
        const t = `${senderName} completed ${pName}`;
        const b = `${nextDoneCount} of 5 prayers done today.`;
        void duas.emitActivity('prayer', t, b);
        void push.sendPushToPartner({ title: t, body: b, tag: `prayer-${pName}`, url: '/' });
      }
    }

    if (prevT !== true && draft.t === true) {
      const t = `${senderName} prayed Tahajjud`;
      const b = 'MashAllah — night prayer completed.';
      void duas.emitActivity('tahajjud', t, b);
      void push.sendPushToPartner({ title: t, body: b, tag: 'tahajjud', url: '/' });
    }
  };

  const handleTogglePlanDoneWithAlert = async (plan: DailyPlan) => {
    const willComplete = !plan.completed;
    await planner.togglePlanCompleted(plan);
    if (willComplete) {
      void duas.emitActivity('plan', `${senderName} completed a plan`, plan.title);
    }
  };

  const handleAddPlanWithAlert = async (input: {
    day: string;
    title: string;
    category: PlanCategory;
    alarm_time?: string;
    alarm_enabled: boolean;
  }) => {
    const err = await planner.addPlan(input);
    if (!err) {
      void duas.emitActivity('plan_new', `${senderName} added a new plan`, input.title);
    }
    return err;
  };

  const handleSaveScheduleWithAlert = async (next: PrayerSchedule) => {
    const err = await planner.saveSchedule(next);
    if (!err) {
      void duas.emitActivity(
        'schedule',
        `${senderName} updated prayer times`,
        next.city ? `Location: ${next.city}` : 'Daily Salah schedule updated.'
      );
    }
    return err;
  };

  const handleAddQuranLogWithAlert = async (input: {
    day: string;
    surah: string;
    ayah_range?: string;
    pages?: number;
    minutes?: number;
    note?: string;
  }) => {
    const err = await deen.addQuranLog(input);
    if (!err) {
      void duas.emitActivity(
        'quran',
        `${senderName} read Quran`,
        `${input.surah}${input.ayah_range ? ` · Ayah ${input.ayah_range}` : ''}`
      );
    }
    return err;
  };

  const handleToggleReactionWithAlert = async (msg: ChatMessage, emoji: string) => {
    const already = (msg.reactions?.[emoji] ?? []).includes(auth.user?.id ?? senderName);
    await chat.toggleReaction(msg, emoji);
    if (!already && msg.sender_id && msg.sender_id !== auth.user?.id) {
      void duas.emitActivity(
        'reaction',
        `${senderName} reacted ${emoji}`,
        msg.body ? `To: ${msg.body.slice(0, 60)}` : 'To your message'
      );
    }
  };

  const handleSelectDayAndEdit = (day: string) => {
    tracker.goToDay(day);
    navigate('today');
  };

  const handleSignOut = async () => {
    await tracker.flushPending();
    quranAudio.stopAndHide();
    await auth.signOut();
    setActiveTab('today');
  };

  if (auth.loading) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-[var(--accent)]" aria-label="Loading" />
      </div>
    );
  }

  if (!auth.user && !auth.demoMode) {
    return (
      <AuthView
        isSupabaseConfigured={auth.isSupabaseConfigured}
        onSignIn={auth.signIn}
        onSwitchAccount={auth.switchToSavedAccount}
        onEnterDemo={auth.enterDemoMode}
      />
    );
  }

  const effectiveDue = tracker.settings.sadqah_enabled ? sadqah.due : 0;
  const accentInfo = NOTIF_ACCENT_HEX[notif.prefs.accent];
  const enabledNotifLabels = [
    notif.prefs.prayerTimes && 'Prayers',
    notif.prefs.dailyAlarms && 'Alarms',
    notif.prefs.partnerUpdates && 'Partner',
    notif.prefs.newQuotes && 'Quotes',
    notif.prefs.deenQuestions && 'Questions',
    notif.prefs.chatMessages && 'Chat',
  ].filter(Boolean) as string[];
  const notifSummary =
    enabledNotifLabels.length > 0
      ? `On for: ${enabledNotifLabels.join(', ')}`
      : 'All alerts paused';

  const showMiniAudio = quranAudio.hasStarted && activeTab !== 'quran';
  const isChatMode = activeTab === 'chat';

  return (
    <div
      className={
        isChatMode
          ? 'fixed inset-x-0 mx-auto flex max-w-[430px] flex-col overflow-hidden bg-[var(--bg)] pb-0'
          : `mx-auto min-h-dvh max-w-[430px] ${showMiniAudio ? 'pb-[142px]' : 'pb-[84px]'}`
      }
      style={
        isChatMode
          ? {
              top: `${Math.round(vvState.offsetTop)}px`,
              height: vvState.height ? `${Math.round(vvState.height)}px` : '100dvh',
            }
          : undefined
      }
    >
      {/* Configurable Privacy App Lock Screen (Fingerprint / Face / PIN) */}
      {appLock.isLocked && (
        <AppLockScreen
          method={appLock.prefs.method}
          hasPin={appLock.hasPin}
          supportsBiometric={appLock.supportsBiometric}
          onVerifyPin={appLock.verifyPin}
          onUnlockBiometric={appLock.unlockWithBiometric}
        />
      )}

      {/* In-App Live OTA Update Banner (zero APK reinstall needed!) */}
      {ota.available && (
        <div
          role="status"
          className="fixed inset-x-4 z-50 mx-auto max-w-[400px] overflow-hidden rounded-[20px] border shadow-2xl backdrop-blur-md"
          style={{
            top: 'calc(var(--safe-top, 0px) + 0.65rem)',
            background: 'linear-gradient(145deg, rgba(24,38,30,0.97), rgba(15,24,19,0.99))',
            borderColor: ota.hasError ? 'rgba(232,126,114,0.7)' : 'rgba(217,180,95,0.65)',
          }}
        >
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <div className="min-w-0 flex-1">
              <div
                className="text-[11px] font-bold uppercase tracking-wider"
                style={{ color: ota.hasError ? '#E87E72' : '#D9B45F' }}
              >
                Update available · v{ota.available.version}
              </div>
              <div className="mt-0.5 text-[12.5px] leading-snug text-[#EEE9DB]">
                {ota.statusMsg || ota.available.notes || 'Tap to install latest fixes without losing data.'}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                disabled={ota.downloading}
                onClick={() => void ota.applyUpdate()}
                className="rounded-full px-3.5 py-2 text-[12px] font-bold text-[#0F1612] transition disabled:opacity-60"
                style={{ backgroundColor: '#D9B45F' }}
              >
                {ota.downloading ? 'Updating…' : ota.hasError ? 'Retry' : 'Update'}
              </button>
              {!ota.downloading && (
                <button
                  type="button"
                  aria-label="Dismiss update banner"
                  onClick={ota.dismissBanner}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-[#B6C2B7]"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
          <div className="h-[3px] w-full bg-[#D9B45F]/75" aria-hidden="true" />
        </div>
      )}

      {/* Live Alarm Popup */}
      {planner.activeAlarm && (
        <div
          role="alertdialog"
          aria-modal="true"
          className={`fixed inset-x-4 z-50 mx-auto max-w-[400px] overflow-hidden rounded-[22px] border p-4 shadow-2xl backdrop-blur-md transition-all duration-[650ms] ease-out ${
            planner.alarmClosing
              ? 'pointer-events-none -translate-y-2 opacity-0'
              : 'translate-y-0 opacity-100'
          }`}
          style={{
            top: 'calc(var(--safe-top, 0px) + 0.7rem)',
            background: 'linear-gradient(145deg, rgba(28,46,36,0.97), rgba(16,26,20,0.98))',
            borderColor: accentInfo.bg,
          }}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <Bell className="mt-0.5 h-5 w-5 animate-bounce" style={{ color: accentInfo.bg }} />
              <div>
                <div
                  className="text-[11px] font-semibold uppercase tracking-wider"
                  style={{ color: accentInfo.bg }}
                >
                  {planner.activeAlarm.kind === 'prayer'
                    ? 'Salah Time'
                    : planner.activeAlarm.kind === 'overdue'
                    ? 'Gentle Check-in · Delayed'
                    : 'Reminder Alarm'}
                </div>
                <div className="font-display text-[20px]" style={{ color: 'var(--night-text)' }}>
                  {planner.activeAlarm.title}
                </div>
                <div className="text-[13px]" style={{ color: 'var(--night-muted)' }}>
                  {planner.activeAlarm.kind === 'overdue'
                    ? `It's been ${planner.activeAlarm.overdueMinutes ?? 30} min since ${planner.activeAlarm.prayerName} (${planner.activeAlarm.time12h}). Would you like another reminder or stop for today?`
                    : planner.activeAlarm.time12h}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={planner.dismissAlarm}
              aria-label="Dismiss alarm"
              className="rounded-lg p-1.5"
              style={{ color: 'var(--night-muted)' }}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          {planner.activeAlarm.kind === 'overdue' ? (
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => planner.snoozeOverduePrayer(planner.activeAlarm?.prayerName)}
                className="min-h-[42px] rounded-[12px] text-[13px] font-semibold"
                style={{ backgroundColor: accentInfo.bg, color: '#0F1612' }}
              >
                Remind in 15 min
              </button>
              <button
                type="button"
                onClick={() => planner.stopOverduePrayerToday(planner.activeAlarm?.prayerName)}
                className="min-h-[42px] rounded-[12px] border text-[13px] font-semibold"
                style={{ borderColor: 'var(--night-border)', color: 'var(--night-text)' }}
              >
                Stop for today
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={planner.dismissAlarm}
              className="mt-3 min-h-[42px] w-full rounded-[12px] text-[14px] font-semibold"
              style={{ backgroundColor: accentInfo.bg, color: '#0F1612' }}
            >
              Dismiss
            </button>
          )}
        </div>
      )}

      {/* Upgraded Sleek Live Toast Banner */}
      {chat.toast && !planner.activeAlarm && (
        <div
          role="status"
          className={`fixed inset-x-4 z-40 mx-auto max-w-[400px] overflow-hidden rounded-[20px] border shadow-2xl backdrop-blur-md transition-all duration-[650ms] ease-out ${
            chat.toast.closing
              ? 'pointer-events-none -translate-y-2 opacity-0'
              : 'translate-y-0 opacity-100'
          }`}
          style={{
            top: 'calc(var(--safe-top, 0px) + 0.65rem)',
            background: 'linear-gradient(145deg, rgba(24,38,30,0.96), rgba(15,24,19,0.98))',
            borderColor: `${accentInfo.bg}66`,
          }}
        >
          <div className="flex items-center gap-3 px-3.5 py-3">
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
              style={{
                backgroundColor: `${accentInfo.bg}24`,
                border: `1px solid ${accentInfo.bg}66`,
                color: accentInfo.bg,
              }}
              aria-hidden="true"
            >
              <Bell className="h-4.5 w-4.5" />
            </span>
            <button
              type="button"
              onClick={() => {
                const title = chat.toast?.title ?? '';
                chat.dismissToast();
                const lowerTitle = title.toLowerCase();
                if (lowerTitle.includes('bookmark') || lowerTitle.includes('quote')) {
                  navigate('quotes');
                } else if (lowerTitle.includes('dua')) {
                  navigate('duas');
                } else if (lowerTitle.includes('read quran')) {
                  navigate('quran');
                } else if (
                  lowerTitle.includes('completed') ||
                  lowerTitle.includes('tahajjud') ||
                  lowerTitle.includes('prayer times') ||
                  lowerTitle.includes('new plan')
                ) {
                  navigate('today');
                } else {
                  navigate('chat');
                }
              }}
              className="min-w-0 flex-1 text-left"
            >
              <div
                className="text-[11px] font-bold uppercase tracking-wider"
                style={{ color: accentInfo.bg }}
              >
                {chat.toast.title}
              </div>
              {notif.prefs.style === 'detailed' && (
                <div className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-[#EEE9DB]">
                  {chat.toast.body}
                </div>
              )}
            </button>
            <button
              type="button"
              onClick={chat.dismissToast}
              aria-label="Dismiss notification"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/8 text-[#B6C2B7] transition hover:bg-white/15 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div
            className="h-[3px] w-full"
            style={{ backgroundColor: `${accentInfo.bg}AA` }}
            aria-hidden="true"
          />
        </div>
      )}

      {!isChatMode && (
        <Header
          syncState={tracker.syncState}
          pendingCount={tracker.pendingCount}
          demoMode={auth.demoMode}
          currentEmail={auth.user?.email}
          displayName={displayName}
          myAvatarUrl={profiles.myAvatarUrl}
          nameLocked={nameLocked}
          savedAccounts={auth.savedAccounts}
          isDark={theme.isDark}
          isHome={activeTab === 'today'}
          isSettingsOpen={activeTab === 'settings'}
          onGoHome={() => navigate('today')}
          onToggleTheme={handleToggleTheme}
          onOpenSettings={() =>
            activeTab === 'settings' ? goBackOrFallback('more') : navigate('settings')
          }
          onGoToAddAccount={() => {
            navigate('settings');
            window.setTimeout(() => {
              document
                .getElementById('settings-switch-account')
                ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }, 120);
          }}
          onSwitchAccount={auth.switchToSavedAccount}
          onRetrySync={() => void tracker.flushPending()}
        />
      )}

      {tracker.loading ? (
        <div className="flex flex-col items-center justify-center py-20 text-[var(--text-muted)]">
          <Loader2 className="mb-3 h-6 w-6 animate-spin text-[var(--accent)]" />
          <p className="text-[14px]">Loading your journey…</p>
        </div>
      ) : (
        <main className={isChatMode ? 'flex-1 min-h-0 flex flex-col overflow-hidden' : undefined}>
          {activeTab === 'today' && (
            <TodayView
              today={tracker.today}
              userKey={auth.user?.id ?? 'demo'}
              currentUserId={auth.user?.id}
              myName={senderName}
              myAvatarUrl={profiles.myAvatarUrl}
              partnerAvatarUrl={profiles.partnerAvatarUrl}
              partnerToday={partnerToday}
              partnerNickname={partnerNickname}
              sharedNotes={sharedDailyNotes.notes}
              onSaveSharedNote={async (day, body) => {
                const err = await sharedDailyNotes.saveNote(day, body);
                if (!err) {
                  void push.sendPushToPartner({
                    title: `Daily note from ${senderName}`,
                    body: body.trim().slice(0, 140),
                    tag: 'journey-daily-note',
                    url: '/?tab=today',
                    icon:
                      profiles.myAvatarUrl && profiles.myAvatarUrl.startsWith('https://')
                        ? profiles.myAvatarUrl
                        : undefined,
                  });
                }
                return err;
              }}
              onDeleteSharedNote={sharedDailyNotes.deleteNote}
              selectedDay={tracker.selectedDay}
              entries={tracker.entries}
              settings={tracker.settings}
              streaks={streaks}
              sadqah={sadqah}
              schedule={planner.schedule}
              nextPrayer={planner.nextPrayer}
              prayerAlarmsEnabled={planner.prayerAlarmsEnabled}
              plans={planner.plans}
              onSelectDay={tracker.goToDay}
              onUpdateEntry={handleUpdateEntryWithAlert}
              onSaveSchedule={handleSaveScheduleWithAlert}
              onTogglePrayerAlarms={planner.togglePrayerAlarms}
              onAddPlan={handleAddPlanWithAlert}
              onTogglePlanDone={handleTogglePlanDoneWithAlert}
              onTogglePlanAlarm={planner.togglePlanAlarm}
              onDeletePlan={planner.deletePlan}
              onSaveQuote={handleSaveBookmark}
              onOpenSadqah={() => navigate('sadqah')}
              soundEnabled={notif.prefs.soundEnabled}
              soundTone={notif.prefs.soundTone}
            />
          )}

          {activeTab === 'progress' && (
            <HistoryView
              today={tracker.today}
              selectedDay={tracker.selectedDay}
              entries={tracker.entries}
              streaks={streaks}
              onSelectDayAndEdit={handleSelectDayAndEdit}
            />
          )}

          {activeTab === 'quran' && (
            <QuranView
              today={tracker.today}
              progress={quran.progress}
              quranLogs={deen.quranLogs}
              savedQuotes={deen.savedQuotes}
              audio={quranAudio}
              onUpdateProgress={(p) => void quran.updateProgress(p)}
              onAddQuranLog={handleAddQuranLogWithAlert}
              onDeleteQuranLog={deen.deleteQuranLog}
              onToggleSaveItem={handleSaveBookmark}
            />
          )}

          {activeTab === 'chat' && (
            <ChatView
              currentUserId={auth.user?.id}
              currentSenderName={senderName}
              partnerNickname={partnerNickname}
              myNicknameFromPartner={myNicknameFromPartner}
              myAvatarUrl={profiles.myAvatarUrl}
              partnerAvatarUrl={profiles.partnerAvatarUrl}
              messages={chat.messages}
              hasMoreOlder={chat.hasMoreOlder}
              loadingOlder={chat.loadingOlder}
              onLoadOlder={() => void chat.loadOlderMessages()}
              onGoBack={() => goBackOrFallback('today')}
              mediaUrls={chat.mediaUrls}
              uploading={chat.uploading}
              uploadProgress={chat.uploadProgress}
              uploadStatusText={chat.uploadStatusText}
              syncing={chat.syncing}
              partnerStatus={chat.partnerStatus}
              onTypingChange={chat.setTyping}
              onRecordingChange={chat.setRecordingStatus}
              onVideoRelayPurged={chat.markVideoRelayPurged}
              onSendMultiplePhotos={async (files, caption) => {
                const err = await chat.sendMultiplePhotos(files, caption);
                if (!err) {
                  void push.sendPushToPartner({
                    title: senderName,
                    body:
                      files.length > 1
                        ? `Sent ${files.length} photos`
                        : caption?.trim()
                        ? `Sent a photo: ${caption.trim()}`
                        : 'Sent a photo',
                    tag: 'journey-chat',
                    url: '/?tab=chat',
                    actions: [{ action: 'open_chat', title: 'Open Chat' }],
                    icon:
                      profiles.myAvatarUrl && profiles.myAvatarUrl.startsWith('https://')
                        ? profiles.myAvatarUrl
                        : undefined,
                  });
                }
                return err;
              }}
              onEditMessage={chat.editMessage}
              onTogglePin={chat.togglePinMessage}
              onToggleStar={chat.toggleStarMessage}
              onSendText={async (body, kind, replyId) => {
                const err = await chat.sendTextMessage(body, kind, replyId);
                if (!err) {
                  const title =
                    kind === 'question' ? `Question from ${senderName}` : senderName;
                  const preview =
                    kind === 'sticker' ? `Sent a sticker: ${body}` : body;
                  void push.sendPushToPartner({
                    title,
                    body: preview,
                    tag: 'journey-chat',
                    url: '/?tab=chat',
                    actions: [{ action: 'open_chat', title: 'Open Chat' }],
                    icon:
                      profiles.myAvatarUrl && profiles.myAvatarUrl.startsWith('https://')
                        ? profiles.myAvatarUrl
                        : undefined,
                  });
                }
                return err;
              }}
              onSendMedia={async (file, kind, caption, dur) => {
                const err = await chat.sendMediaMessage(file, kind, caption, dur);
                if (!err) {
                  const label =
                    kind === 'photo'
                      ? 'Sent a photo'
                      : kind === 'video'
                      ? 'Sent a video'
                      : 'Sent a voice note';
                  void push.sendPushToPartner({
                    title: senderName,
                    body: caption?.trim() ? `${label}: ${caption.trim()}` : label,
                    tag: 'journey-chat',
                    url: '/?tab=chat',
                    icon:
                      profiles.myAvatarUrl && profiles.myAvatarUrl.startsWith('https://')
                        ? profiles.myAvatarUrl
                        : undefined,
                  });
                }
                return err;
              }}
              onToggleReaction={handleToggleReactionWithAlert}
              onDeleteMessage={chat.deleteMessage}
            />
          )}

          {activeTab === 'more' && (
            <MoreView
              displayName={displayName}
              sadqahPendingLabel={
                effectiveDue > 0
                  ? `${formatMoney(effectiveDue, tracker.settings.currency_symbol)} pending`
                  : 'All caught up'
              }
              unreadQuotes={chat.unreadQuotes}
              unreadDuas={duas.unreadDuas}
              totalStorageBytes={chat.totalStorageBytes + duas.duaStorageBytes}
              notifSummary={notifSummary}
              onNavigate={navigate}
            />
          )}

          {activeTab === 'reflect' && (
            <ReflectView
              today={tracker.today}
              selectedDay={tracker.selectedDay}
              entries={tracker.entries}
              syncState={tracker.syncState}
              demoMode={auth.demoMode}
              onBack={() => goBackOrFallback('more')}
              onSelectDay={tracker.goToDay}
              onUpdateEntry={tracker.updateDayEntry}
            />
          )}

          {activeTab === 'sadqah' && (
            <SadqahView
              today={tracker.today}
              userEmail={auth.user?.email}
              displayName={displayName}
              demoMode={auth.demoMode}
              sadqah={sadqah}
              payments={tracker.payments}
              settings={tracker.settings}
              themePreference={theme.preference}
              onBack={() => goBackOrFallback('more')}
              onChangeTheme={theme.setPreference}
              onUpdateSettings={tracker.updateSettings}
              onAddPayment={tracker.addPayment}
              onDeletePayment={tracker.deletePayment}
              onExportJson={tracker.exportJson}
              onResetDemo={tracker.resetDemo}
              onSignOut={() => void handleSignOut()}
            />
          )}

          {activeTab === 'quotes' && (
            <QuotesView
              today={tracker.today}
              savedQuotes={deen.savedQuotes}
              sharedQuotes={chat.sharedQuotes}
              onBack={() => goBackOrFallback('more')}
              onToggleSaveItem={handleSaveBookmark}
              onDeleteSavedQuote={deen.deleteSavedQuote}
              onAddSharedQuote={chat.addSharedQuote}
            />
          )}

          {activeTab === 'duas' && (
            <DuasView
              currentUserId={auth.user?.id}
              currentSenderName={senderName}
              duas={duas.duas}
              mediaUrls={duas.mediaUrls}
              uploading={duas.uploading}
              onBack={() => goBackOrFallback('more')}
              onAddTextDua={duas.addTextDua}
              onAddMediaDuas={duas.addMediaDuas}
              onTogglePin={duas.togglePin}
              onSayAmeen={duas.sayAmeen}
              onDeleteDua={duas.deleteDua}
            />
          )}

          {activeTab === 'tasbih' && <TasbihView onBack={() => goBackOrFallback('more')} />}

          {activeTab === 'notifications' && (
            <NotificationSettingsView
              prefs={notif.prefs}
              pushSubscribed={push.pushSubscribed}
              onEnablePush={push.subscribeDevice}
              onUpdate={notif.updatePrefs}
              onBack={() => goBackOrFallback('more')}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              today={tracker.today}
              userEmail={auth.user?.email}
              displayName={displayName}
              myAvatarPath={profiles.myAvatarPath}
              myAvatarUrl={profiles.myAvatarUrl}
              uploadingAvatar={profiles.uploadingAvatar}
              onUploadAvatar={profiles.uploadAvatar}
              onSelectPresetAvatar={profiles.selectPresetAvatar}
              onRemoveAvatar={profiles.removeAvatar}
              partnerName={partnerNickname}
              nameLocked={nameLocked}
              savedAccounts={auth.savedAccounts}
              demoMode={auth.demoMode}
              settings={tracker.settings}
              themePreference={theme.preference}
              onBack={() => goBackOrFallback('more')}
              onChangeTheme={theme.setPreference}
              onUpdateDisplayName={auth.updateDisplayName}
              onUpdatePartnerName={async (nextName) => {
                const clean = nextName.trim().slice(0, 24) || null;
                return tracker.updateSettings({ partner_name: clean });
              }}
              onSwitchAccount={auth.switchToSavedAccount}
              onOpenAccountSwitcher={auth.openAccountSwitcher}
              onUpdateSettings={tracker.updateSettings}
              onExportJson={tracker.exportJson}
              onResetDemo={tracker.resetDemo}
              onSignOut={() => void handleSignOut()}
              otaVersion={ota.currentVersion}
              otaChecking={ota.checking}
              otaDownloading={ota.downloading}
              otaHasError={ota.hasError}
              otaAvailable={ota.rawAvailable}
              otaStatusMsg={ota.statusMsg}
              onCheckForUpdate={() => void ota.checkForUpdate(true)}
              onApplyUpdate={() => void ota.applyUpdate()}
              appLockPrefs={appLock.prefs}
              appLockHasPin={appLock.hasPin}
              appLockSupportsBio={appLock.supportsBiometric}
              onUpdateAppLockPrefs={appLock.updatePrefs}
              onSetAppLockPin={appLock.setPin}
              onLockNow={appLock.lockNow}
            />
          )}

          {activeTab !== 'chat' && <SiteFooter />}
        </main>
      )}

      {/* Floating Background Quran Mini Player (visible on ALL other tabs!) */}
      {showMiniAudio && (
        <div className="fixed bottom-[68px] left-1/2 z-30 w-[calc(100%-24px)] max-w-[406px] -translate-x-1/2 rounded-[16px] border border-[var(--gold)] bg-[var(--night)] px-3.5 py-2 shadow-xl">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => navigate('quran')}
              className="min-w-0 flex-1 text-left"
            >
              <div
                className="truncate text-[13px] font-semibold"
                style={{ color: 'var(--night-text)' }}
              >
                {quranAudio.surahName}
                {quranAudio.currentAyah ? ` · Ayah ${quranAudio.currentAyah.numberInSurah}` : ''}
              </div>
              <div className="text-[11px]" style={{ color: 'var(--gold)' }}>
                {quranAudio.isPlaying ? 'Playing' : 'Paused'} · {quranAudio.playingLang.toUpperCase()}
              </div>
            </button>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                aria-label={quranAudio.isPlaying ? 'Pause' : 'Play'}
                onClick={quranAudio.togglePlay}
                className="flex h-9 w-9 items-center justify-center rounded-full"
                style={{
                  backgroundColor: 'var(--night-active-bg)',
                  color: 'var(--night-active-text)',
                }}
              >
                {quranAudio.isPlaying ? (
                  <Pause className="h-4 w-4 fill-current" />
                ) : (
                  <Play className="ml-0.5 h-4 w-4 fill-current" />
                )}
              </button>
              <button
                type="button"
                aria-label="Next ayah"
                onClick={() => quranAudio.stepAyah(1)}
                className="flex h-8 w-8 items-center justify-center rounded-full"
                style={{ color: 'var(--night-text)' }}
              >
                <SkipForward className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Stop Quran player"
                onClick={quranAudio.stopAndHide}
                className="flex h-8 w-8 items-center justify-center rounded-full"
                style={{ color: 'var(--night-muted)' }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      <BottomNav
        activeTab={activeTab}
        onSelect={navigate}
        unreadChat={chat.unreadChat}
        unreadMore={chat.unreadQuotes + duas.unreadDuas}
        hidden={isChatMode}
      />
    </div>
  );
};

export default App;

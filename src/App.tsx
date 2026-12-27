import React, { useMemo, useState } from 'react';
import { Bell, Loader2, X } from 'lucide-react';
import type { TabId } from './types';
import { useAuth } from './hooks/useAuth';
import { useTheme } from './hooks/useTheme';
import { useTracker } from './hooks/useTracker';
import { useDeen } from './hooks/useDeen';
import { usePlanner } from './hooks/usePlanner';
import { useChat } from './hooks/useChat';
import { useQuranProgress } from './hooks/useQuranProgress';
import { calculateSadqah, calculateStreaks, formatMoney } from './lib/calculations';
import { resolveDisplayName } from './lib/profiles';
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
import { TasbihView } from './components/TasbihView';
import { SettingsView } from './components/SettingsView';

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabId>('today');
  const auth = useAuth();
  const displayName = useMemo(() => resolveDisplayName(auth.user?.email), [auth.user?.email]);
  const senderName = displayName || auth.user?.email?.split('@')[0] || 'Member';

  const tracker = useTracker({ user: auth.user, demoMode: auth.demoMode });
  const deen = useDeen({ user: auth.user, displayName, demoMode: auth.demoMode });
  const planner = usePlanner({ user: auth.user, demoMode: auth.demoMode });
  const chat = useChat({
    user: auth.user,
    senderName,
    demoMode: auth.demoMode,
    isChatOpen: activeTab === 'chat',
  });
  const quran = useQuranProgress(auth.user, auth.demoMode);
  const theme = useTheme(auth.user || auth.demoMode ? tracker.settings.theme : undefined);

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

  const navigate = (tab: TabId) => {
    if (tab === 'quotes') chat.clearUnreadQuotes();
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectDayAndEdit = (day: string) => {
    tracker.goToDay(day);
    navigate('today');
  };

  const handleSignOut = async () => {
    await tracker.flushPending();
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
        onEnterDemo={auth.enterDemoMode}
      />
    );
  }

  const effectiveDue = tracker.settings.sadqah_enabled ? sadqah.due : 0;

  return (
    <div className="mx-auto min-h-dvh max-w-[430px] pb-[84px]">
      {/* Live Alarm Popup */}
      {planner.activeAlarm && (
        <div
          role="alertdialog"
          aria-modal="true"
          className="fixed inset-x-4 top-4 z-50 mx-auto max-w-[400px] night-card p-4 shadow-xl border-[var(--gold)]"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <Bell className="mt-0.5 h-5 w-5 text-[var(--gold)] animate-bounce" />
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--gold)' }}>
                  {planner.activeAlarm.kind === 'prayer' ? 'Salah Time' : 'Reminder Alarm'}
                </div>
                <div className="font-display text-[20px]" style={{ color: 'var(--night-text)' }}>
                  {planner.activeAlarm.title}
                </div>
                <div className="text-[13px]" style={{ color: 'var(--night-muted)' }}>
                  {planner.activeAlarm.time12h}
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
          <button
            type="button"
            onClick={planner.dismissAlarm}
            className="mt-3 min-h-[42px] w-full rounded-[12px] font-semibold text-[14px]"
            style={{ backgroundColor: 'var(--night-active-bg)', color: 'var(--night-active-text)' }}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Live Toast for new Chat / Question / Shared Quote */}
      {chat.toast && !planner.activeAlarm && (
        <div
          role="status"
          className="fixed inset-x-4 top-4 z-40 mx-auto max-w-[400px] card p-3.5 shadow-lg border-[var(--gold)]"
        >
          <div className="flex items-start justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                chat.dismissToast();
                navigate(chat.toast?.title.includes('quote') ? 'quotes' : 'chat');
              }}
              className="text-left min-w-0 flex-1"
            >
              <div className="text-[12px] font-semibold text-[var(--gold)]">{chat.toast.title}</div>
              <div className="truncate text-[13px] text-[var(--text)]">{chat.toast.body}</div>
            </button>
            <button
              type="button"
              onClick={chat.dismissToast}
              aria-label="Dismiss notification"
              className="p-1 text-[var(--text-muted)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      <Header
        syncState={tracker.syncState}
        pendingCount={tracker.pendingCount}
        demoMode={auth.demoMode}
        displayName={displayName}
        isDark={theme.isDark}
        isHome={activeTab === 'today'}
        isSettingsOpen={activeTab === 'settings'}
        onGoHome={() => navigate('today')}
        onToggleTheme={handleToggleTheme}
        onOpenSettings={() => navigate(activeTab === 'settings' ? 'today' : 'settings')}
        onRetrySync={() => void tracker.flushPending()}
      />

      {tracker.loading ? (
        <div className="flex flex-col items-center justify-center py-20 text-[var(--text-muted)]">
          <Loader2 className="h-6 w-6 animate-spin text-[var(--accent)] mb-3" />
          <p className="text-[14px]">Loading your journey…</p>
        </div>
      ) : (
        <main>
          {activeTab === 'today' && (
            <TodayView
              today={tracker.today}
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
              onUpdateEntry={tracker.updateDayEntry}
              onSaveSchedule={planner.saveSchedule}
              onTogglePrayerAlarms={planner.togglePrayerAlarms}
              onAddPlan={planner.addPlan}
              onTogglePlanDone={planner.togglePlanCompleted}
              onTogglePlanAlarm={planner.togglePlanAlarm}
              onDeletePlan={planner.deletePlan}
              onSaveQuote={deen.toggleSaveItem}
              onOpenSadqah={() => navigate('sadqah')}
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
              onUpdateProgress={quran.updateProgress}
              onAddQuranLog={deen.addQuranLog}
              onDeleteQuranLog={deen.deleteQuranLog}
              onToggleSaveItem={deen.toggleSaveItem}
            />
          )}

          {activeTab === 'chat' && (
            <ChatView
              currentUserId={auth.user?.id}
              currentSenderName={senderName}
              messages={chat.messages}
              mediaUrls={chat.mediaUrls}
              uploading={chat.uploading}
              onSendText={chat.sendTextMessage}
              onSendMedia={chat.sendMediaMessage}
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
              totalStorageBytes={chat.totalStorageBytes}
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
              onBack={() => navigate('more')}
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
              onBack={() => navigate('more')}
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
              onBack={() => navigate('more')}
              onToggleSaveItem={deen.toggleSaveItem}
              onDeleteSavedQuote={deen.deleteSavedQuote}
              onAddSharedQuote={chat.addSharedQuote}
            />
          )}

          {activeTab === 'tasbih' && <TasbihView onBack={() => navigate('more')} />}

          {activeTab === 'settings' && (
            <SettingsView
              today={tracker.today}
              userEmail={auth.user?.email}
              displayName={displayName}
              demoMode={auth.demoMode}
              settings={tracker.settings}
              themePreference={theme.preference}
              onBack={() => navigate('more')}
              onChangeTheme={theme.setPreference}
              onUpdateSettings={tracker.updateSettings}
              onExportJson={tracker.exportJson}
              onResetDemo={tracker.resetDemo}
              onSignOut={() => void handleSignOut()}
            />
          )}
        </main>
      )}

      <BottomNav
        activeTab={activeTab}
        onSelect={navigate}
        unreadChat={chat.unreadChat}
        unreadMore={chat.unreadQuotes}
      />
    </div>
  );
};

export default App;

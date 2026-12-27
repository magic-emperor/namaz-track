import React, { useMemo, useState } from 'react';
import { Loader2 } from 'lucide-react';
import type { TabId } from './types';
import { useAuth } from './hooks/useAuth';
import { useTheme } from './hooks/useTheme';
import { useTracker } from './hooks/useTracker';
import { useDeen } from './hooks/useDeen';
import { calculateSadqah, calculateStreaks } from './lib/calculations';
import { resolveDisplayName } from './lib/profiles';
import { Header } from './components/Header';
import { BottomNav } from './components/BottomNav';
import { AuthView } from './components/AuthView';
import { TodayView } from './components/TodayView';
import { HistoryView } from './components/HistoryView';
import { ReflectView } from './components/ReflectView';
import { SadqahView } from './components/SadqahView';
import { DeenView } from './components/DeenView';
import { SettingsView } from './components/SettingsView';

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabId>('today');
  const auth = useAuth();
  const displayName = useMemo(() => resolveDisplayName(auth.user?.email), [auth.user?.email]);
  const tracker = useTracker({ user: auth.user, demoMode: auth.demoMode });
  const deen = useDeen({ user: auth.user, displayName, demoMode: auth.demoMode });
  const theme = useTheme(
    auth.user || auth.demoMode ? tracker.settings.theme : undefined
  );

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

  return (
    <div className="mx-auto min-h-dvh max-w-[430px] pb-[84px]">
      <Header
        syncState={tracker.syncState}
        pendingCount={tracker.pendingCount}
        demoMode={auth.demoMode}
        displayName={displayName}
        isDark={theme.isDark}
        isSettingsOpen={activeTab === 'settings'}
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
              onSelectDay={tracker.goToDay}
              onUpdateEntry={tracker.updateDayEntry}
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

          {activeTab === 'reflect' && (
            <ReflectView
              today={tracker.today}
              selectedDay={tracker.selectedDay}
              entries={tracker.entries}
              syncState={tracker.syncState}
              demoMode={auth.demoMode}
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
              onChangeTheme={theme.setPreference}
              onUpdateSettings={tracker.updateSettings}
              onAddPayment={tracker.addPayment}
              onDeletePayment={tracker.deletePayment}
              onExportJson={tracker.exportJson}
              onResetDemo={tracker.resetDemo}
              onSignOut={() => void handleSignOut()}
            />
          )}

          {activeTab === 'deen' && (
            <DeenView
              today={tracker.today}
              currentAuthorName={displayName || auth.user?.email?.split('@')[0] || 'Member'}
              currentUserId={auth.user?.id}
              quranLogs={deen.quranLogs}
              savedQuotes={deen.savedQuotes}
              discussions={deen.discussions}
              messages={deen.messages}
              onRefresh={() => void deen.reload()}
              onAddQuranLog={deen.addQuranLog}
              onDeleteQuranLog={deen.deleteQuranLog}
              onToggleSaveItem={deen.toggleSaveItem}
              onDeleteSavedQuote={deen.deleteSavedQuote}
              onCreateDiscussion={deen.createDiscussion}
              onAddMessage={deen.addMessage}
              onToggleResolved={deen.toggleDiscussionResolved}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              today={tracker.today}
              userEmail={auth.user?.email}
              displayName={displayName}
              demoMode={auth.demoMode}
              settings={tracker.settings}
              themePreference={theme.preference}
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
        sadqahDue={tracker.settings.sadqah_enabled ? sadqah.due : 0}
      />
    </div>
  );
};

export default App;

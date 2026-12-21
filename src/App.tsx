import React, { useCallback, useEffect, useState } from 'react';
import { ToastProvider } from './components/ToastProvider';
import { SfxMuteToggleButton } from './components/TiniderWidgets';
import { AdminDashboard } from './screens/AdminDashboard';
import { SplashScreen, WhereAtScreen } from './screens/SetupScreens';
import {
  GroupChoiceScreen,
  OnlineGroupLobbyScreen,
  PassPhoneScreen,
  RoomCodeScreen,
} from './screens/GroupScreens';
import { FoodSwipeScreen } from './screens/FoodSwipeScreen';
import { MatchScreen, WalkCardScreen } from './screens/MatchAndWalkScreens';
import { SavedSpotsScreen } from './screens/SavedSpotsScreen';
import { revalidateFoodSpotsInBackground } from './services/foodSpotRepo';
import type {
  BudgetOption,
  FoodSpot,
  GateOption,
  GroupSession,
  ModeOption,
} from './types/tinider';

type ScreenRoute =
  | { name: 'splash' }
  | { name: 'whereAt' }
  | { name: 'savedSpots' }
  | { name: 'groupChoice'; gate: string; budget: string }
  | { name: 'roomCode'; gate: string; budget: string }
  | { name: 'onlineLobby'; session: GroupSession }
  | { name: 'passPhone'; gate: string; budget: string }
  | {
      name: 'swipe';
      gate: string;
      budget: string;
      isGroup: boolean;
      roomCode?: string;
      memberIds?: string[];
      onlineMemberId?: string;
    }
  | { name: 'match'; gate: string; group: boolean; spot: FoodSpot }
  | { name: 'walkCard'; gate: string; spot: FoodSpot };

function checkIsAdminUrl(): boolean {
  if (typeof window === 'undefined') return false;
  const pathname = window.location.pathname.replace(/\/+$/, '');
  const params = new URLSearchParams(window.location.search);
  return pathname === '/admin' || params.get('admin') === '1';
}

function getFooterHelperCopy(routeName: ScreenRoute['name']): string {
  switch (routeName) {
    case 'splash':
      return 'Tap anywhere or press Enter to start';
    case 'whereAt':
      return 'Pick gate & budget · Press Enter to continue';
    case 'groupChoice':
      return 'Choose Online room or offline Pass the phone';
    case 'roomCode':
      return 'Type 4-digit code · Backspace to erase · Enter to join';
    case 'onlineLobby':
      return 'Share the 4-digit room code with your group';
    case 'passPhone':
      return 'Set player count · Take turns swiping offline';
    case 'swipe':
      return '← / A to Pass · → / D to Crave';
    case 'match':
      return 'Press Enter to open WalkCard';
    case 'walkCard':
      return 'Scroll for Save & Done · Works offline';
    case 'savedSpots':
      return 'Cloud-synced bookmarks';
  }
}

export const App: React.FC = () => {
  const [isAdminRoute, setIsAdminRoute] = useState<boolean>(() => checkIsAdminUrl());

  // Persisted WhereAt defaults matching tinider-ref: P. Noval, Regular, Solo
  const [gate, setGate] = useState<GateOption>('P. Noval');
  const [budget, setBudget] = useState<BudgetOption>('Regular');
  const [mode, setMode] = useState<ModeOption>('Solo');

  const [history, setHistory] = useState<ScreenRoute[]>([{ name: 'splash' }]);

  useEffect(() => {
    revalidateFoodSpotsInBackground();
    const syncRoute = () => setIsAdminRoute(checkIsAdminUrl());
    window.addEventListener('popstate', syncRoute);
    return () => window.removeEventListener('popstate', syncRoute);
  }, []);

  const openAdmin = useCallback(() => {
    const url = new URL(window.location.href);
    url.searchParams.set('admin', '1');
    window.history.pushState({}, '', url.toString());
    setIsAdminRoute(true);
  }, []);

  const exitAdmin = useCallback(() => {
    const url = new URL(window.location.href);
    url.searchParams.delete('admin');
    if (url.pathname.replace(/\/+$/, '') === '/admin') {
      url.pathname = '/';
    }
    window.history.pushState({}, '', url.toString());
    setIsAdminRoute(false);
  }, []);

  const currentRoute = history[history.length - 1];

  const pushRoute = useCallback((route: ScreenRoute) => {
    setHistory((prev) => [...prev, route]);
  }, []);

  const replaceRoute = useCallback((route: ScreenRoute) => {
    setHistory((prev) => [...prev.slice(0, -1), route]);
  }, []);

  const popRoute = useCallback(() => {
    setHistory((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev));
  }, []);

  const resetToWhereAt = useCallback(() => {
    setHistory([{ name: 'whereAt' }]);
  }, []);

  if (isAdminRoute) {
    return (
      <ToastProvider>
        <AdminDashboard onExitAdmin={exitAdmin} />
      </ToastProvider>
    );
  }

  const renderScreen = () => {
    switch (currentRoute.name) {
      case 'splash':
        return (
          <SplashScreen
            onContinue={() => pushRoute({ name: 'whereAt' })}
            onSecretAdminUnlock={openAdmin}
          />
        );

      case 'whereAt':
        return (
          <WhereAtScreen
            gate={gate}
            budget={budget}
            mode={mode}
            onGateChange={setGate}
            onBudgetChange={setBudget}
            onModeChange={setMode}
            onOpenSaved={() => pushRoute({ name: 'savedSpots' })}
            onContinue={() => {
              if (mode === 'Group') {
                pushRoute({ name: 'groupChoice', gate, budget });
              } else {
                pushRoute({ name: 'swipe', gate, budget, isGroup: false });
              }
            }}
          />
        );

      case 'savedSpots':
        return <SavedSpotsScreen onBack={popRoute} />;

      case 'groupChoice':
        return (
          <GroupChoiceScreen
            gate={currentRoute.gate}
            budget={currentRoute.budget}
            onBack={popRoute}
            onSelectOnline={() =>
              pushRoute({
                name: 'roomCode',
                gate: currentRoute.gate,
                budget: currentRoute.budget,
              })
            }
            onSelectOffline={() =>
              pushRoute({
                name: 'passPhone',
                gate: currentRoute.gate,
                budget: currentRoute.budget,
              })
            }
          />
        );

      case 'roomCode':
        return (
          <RoomCodeScreen
            gate={currentRoute.gate}
            budget={currentRoute.budget}
            onBack={popRoute}
            onEnteredLobby={(session) => pushRoute({ name: 'onlineLobby', session })}
          />
        );

      case 'onlineLobby':
        return (
          <OnlineGroupLobbyScreen
            session={currentRoute.session}
            onBack={popRoute}
            onStartSwiping={(session) =>
              replaceRoute({
                name: 'swipe',
                gate: session.gate,
                budget: session.budget,
                isGroup: true,
                roomCode: session.roomCode,
                onlineMemberId: session.memberId,
              })
            }
          />
        );

      case 'passPhone':
        return (
          <PassPhoneScreen
            gate={currentRoute.gate}
            budget={currentRoute.budget}
            onBack={popRoute}
            onStartOfflineGroup={(memberIds) =>
              pushRoute({
                name: 'swipe',
                gate: currentRoute.gate,
                budget: currentRoute.budget,
                isGroup: true,
                roomCode: 'OFFLINE',
                memberIds,
              })
            }
          />
        );

      case 'swipe':
        return (
          <FoodSwipeScreen
            gate={currentRoute.gate}
            budget={currentRoute.budget}
            isGroup={currentRoute.isGroup}
            roomCode={currentRoute.roomCode}
            memberIds={currentRoute.memberIds}
            onlineMemberId={currentRoute.onlineMemberId}
            onBack={popRoute}
            onMatchFound={(spot) =>
              replaceRoute({
                name: 'match',
                gate: currentRoute.gate,
                group: currentRoute.isGroup,
                spot,
              })
            }
          />
        );

      case 'match':
        return (
          <MatchScreen
            gate={currentRoute.gate}
            group={currentRoute.group}
            spot={currentRoute.spot}
            onShowTheWay={() =>
              pushRoute({
                name: 'walkCard',
                gate: currentRoute.gate,
                spot: currentRoute.spot,
              })
            }
          />
        );

      case 'walkCard':
        return (
          <WalkCardScreen
            gate={currentRoute.gate}
            spot={currentRoute.spot}
            onBack={popRoute}
            onDone={resetToWhereAt}
          />
        );
    }
  };

  return (
    <ToastProvider>
      <div className="w-full h-[100dvh] bg-[#FFF8E9] md:bg-[#F2E8D5] tinider-dot-backdrop md:flex md:flex-col md:items-center md:justify-center md:px-4 md:py-4 overflow-hidden">
        <main className="w-full h-[100dvh] md:max-w-[448px] md:h-[min(830px,calc(100dvh-84px))] md:rounded-[36px] md:border-[4px] md:border-[#382F27] md:shadow-[0_12px_0_#382F27] bg-[#FFF8E9] text-[#382F27] select-none safe-shell relative overflow-hidden flex flex-col">
          {renderScreen()}
        </main>

        {/* Dynamic Contextual Desktop Shortcut & Single Mute Bar (mt-6 clears the 12px frame shadow cleanly) */}
        <footer className="hidden md:flex w-full max-w-[448px] mt-6 px-2 items-center justify-center gap-2.5 text-[12px] font-extrabold text-[#796D61] select-none shrink-0">
          <SfxMuteToggleButton compact />
          <span>{getFooterHelperCopy(currentRoute.name)}</span>
        </footer>
      </div>
    </ToastProvider>
  );
};

export default App;

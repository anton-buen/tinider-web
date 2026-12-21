import React, { useCallback, useState } from 'react';
import { ToastProvider } from './components/ToastProvider';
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

export const App: React.FC = () => {
  // Persisted WhereAt defaults matching tinider-ref: P. Noval, Regular, Solo
  const [gate, setGate] = useState<GateOption>('P. Noval');
  const [budget, setBudget] = useState<BudgetOption>('Regular');
  const [mode, setMode] = useState<ModeOption>('Solo');

  const [history, setHistory] = useState<ScreenRoute[]>([{ name: 'splash' }]);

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

  const renderScreen = () => {
    switch (currentRoute.name) {
      case 'splash':
        return <SplashScreen onContinue={() => pushRoute({ name: 'whereAt' })} />;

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
      <main className="max-w-[430px] mx-auto h-[100dvh] min-h-[100dvh] bg-[#FFF8E9] text-[#382F27] select-none safe-shell relative overflow-hidden flex flex-col shadow-[0_0_40px_rgba(56,47,39,0.08)]">
        {renderScreen()}
      </main>
    </ToastProvider>
  );
};

export default App;

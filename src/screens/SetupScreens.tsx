import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Bookmark, PlusCircle, Sparkles } from 'lucide-react';
import { SuggestStallModal } from '../components/StudentFeedbackModals';
import { SfxMuteToggleButton, TiniderPrimaryButton } from '../components/TiniderWidgets';
import { filterFoodSpots, MAX_SESSION_DECK } from '../controllers/matchLogic';
import { playTap } from '../lib/soundEffects';
import {
  fetchFoodSpots,
  getInstantCachedFoodSpots,
  loadBundledFoodSpots,
} from '../services/foodSpotRepo';
import type { BudgetOption, FoodSpot, GateOption, ModeOption } from '../types/tinider';
import { shouldIgnoreGlobalKey } from '../utils/keyboard';

interface SplashScreenProps {
  onContinue: () => void;
  onSecretAdminUnlock?: () => void;
}

const SplashDot: React.FC<{ color: string; size: number; className: string }> = ({
  color,
  size,
  className,
}) => (
  <div
    aria-hidden="true"
    style={{ width: size, height: size, backgroundColor: color }}
    className={`rounded-full border-[1.5px] border-[#382F27] absolute ${className}`}
  />
);

export const SplashScreen: React.FC<SplashScreenProps> = ({
  onContinue,
  onSecretAdminUnlock,
}) => {
  const logoTapCountRef = useRef(0);
  const logoResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const singleTapContinueTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (shouldIgnoreGlobalKey(e)) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        playTap();
        onContinue();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (logoResetTimerRef.current) clearTimeout(logoResetTimerRef.current);
      if (singleTapContinueTimerRef.current) clearTimeout(singleTapContinueTimerRef.current);
    };
  }, [onContinue]);

  const handleLogoTap = (e: React.MouseEvent) => {
    if (!onSecretAdminUnlock) return;
    e.stopPropagation();
    playTap();

    if (singleTapContinueTimerRef.current) {
      clearTimeout(singleTapContinueTimerRef.current);
    }
    if (logoResetTimerRef.current) {
      clearTimeout(logoResetTimerRef.current);
    }

    logoTapCountRef.current += 1;

    if (logoTapCountRef.current >= 5) {
      logoTapCountRef.current = 0;
      onSecretAdminUnlock();
      return;
    }

    // If user only tapped the logo once normally, still advance cleanly after 280ms
    if (logoTapCountRef.current === 1) {
      singleTapContinueTimerRef.current = setTimeout(() => {
        if (logoTapCountRef.current === 1) {
          logoTapCountRef.current = 0;
          onContinue();
        }
      }, 280);
    }

    logoResetTimerRef.current = setTimeout(() => {
      logoTapCountRef.current = 0;
    }, 2000);
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => {
        playTap();
        onContinue();
      }}
      className="flex-1 h-full w-full bg-[#FFD84D] relative overflow-hidden flex items-center justify-center cursor-pointer outline-none"
    >
      {/* Oversized #FFF0B3 circle */}
      <div
        aria-hidden="true"
        className="absolute w-[134%] aspect-square rounded-full bg-[#FFF0B3] left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none"
      />

      {/* Sparkles */}
      <Sparkles
        aria-hidden="true"
        size={24}
        className="absolute left-[14%] top-[30%] text-[#382F27] pointer-events-none"
      />
      <Sparkles
        aria-hidden="true"
        size={17}
        className="absolute right-[14%] top-[27%] text-[#382F27] pointer-events-none"
      />
      <Sparkles
        aria-hidden="true"
        size={14}
        className="absolute left-[30%] top-[65%] text-[#382F27] pointer-events-none"
      />

      {/* Dots */}
      <SplashDot color="#A9F3D0" size={13} className="left-[22%] top-[75%]" />
      <SplashDot color="#E74F44" size={11} className="right-[11%] top-[69%]" />
      <SplashDot color="#FFFFFF" size={8} className="right-[9%] top-[38%]" />

      {/* Center brand (5 rapid taps on logo unlocks /admin) */}
      <div className="relative z-10 flex flex-col items-center px-6">
        <div onClick={handleLogoTap} className="flex flex-col items-center">
          <img
            src="/icons/tinider_icon.svg"
            alt="Tinider logo"
            className="w-[82px] h-[82px] object-contain select-none"
          />
          <h1 className="mt-2 text-[52px] leading-none font-black tracking-[-2px] text-[#382F27] text-center">
            Tinider
          </h1>
        </div>
        <p className="mt-1.5 text-[16px] font-bold text-[#382F27]">Let&apos;s eat!</p>
      </div>

      {/* Tap prompt */}
      <div className="absolute inset-x-0 bottom-[max(24px,env(safe-area-inset-bottom))] md:bottom-7 z-10 text-center">
        <span className="text-[14px] font-bold text-[#382F27] underline">Tap to continue</span>
      </div>
    </div>
  );
};

interface WhereAtScreenProps {
  gate: GateOption;
  budget: BudgetOption;
  mode: ModeOption;
  onGateChange: (gate: GateOption) => void;
  onBudgetChange: (budget: BudgetOption) => void;
  onModeChange: (mode: ModeOption) => void;
  onOpenSaved: () => void;
  onContinue: () => void;
}

const GATES: GateOption[] = ['Dapitan', 'P. Noval', 'Lacson', 'España'];
const BUDGETS: Array<{ price: string; label: BudgetOption }> = [
  { price: '₱', label: 'Tipid' },
  { price: '₱₱', label: 'Regular' },
  { price: '₱₱₱', label: "Deserve 'Ko To" },
  { price: 'All', label: 'Any' },
];
const MODES: ModeOption[] = ['Solo', 'Group'];

const OutlineChoice: React.FC<{
  label: string;
  selected: boolean;
  onClick: () => void;
}> = ({ label, selected, onClick }) => (
  <button
    type="button"
    onClick={() => {
      playTap();
      onClick();
    }}
    className={`h-[50px] w-full rounded-[18px] flex items-center justify-center text-[17px] font-black text-[#382F27] transition-all cursor-pointer ${
      selected
        ? 'bg-[#FFD84D] border-[3px] border-[#382F27] shadow-[0_4px_0_#382F27]'
        : 'bg-[#FFFFFF] border-2 border-[#DFD3BE] hover:-translate-y-[1px] hover:border-[#382F27] active:translate-y-[1px]'
    }`}
  >
    {label}
  </button>
);

const BudgetChoice: React.FC<{
  price: string;
  label: string;
  selected: boolean;
  onClick: () => void;
}> = ({ price, label, selected, onClick }) => (
  <button
    type="button"
    onClick={() => {
      playTap();
      onClick();
    }}
    className="w-full flex flex-col items-center cursor-pointer group"
  >
    <div
      className={`w-full h-[54px] rounded-[18px] flex items-center justify-center text-[18px] font-black tracking-tight text-[#382F27] transition-all ${
        selected
          ? 'bg-[#FFD84D] border-[3px] border-[#382F27] shadow-[0_4px_0_#382F27]'
          : 'bg-[#FFFFFF] border-2 border-[#DFD3BE] group-hover:-translate-y-[1px] group-hover:border-[#382F27] group-active:translate-y-[1px]'
      }`}
    >
      {price}
    </div>
    <span className="mt-1.5 text-[12px] font-bold text-[#382F27] text-center leading-tight">
      {label}
    </span>
  </button>
);

export const WhereAtScreen: React.FC<WhereAtScreenProps> = ({
  gate,
  budget,
  mode,
  onGateChange,
  onBudgetChange,
  onModeChange,
  onOpenSaved,
  onContinue,
}) => {
  const [showSuggestModal, setShowSuggestModal] = useState(false);
  const [enterPressed, setEnterPressed] = useState(false);
  const [catalogSpots, setCatalogSpots] = useState<FoodSpot[]>(
    () => getInstantCachedFoodSpots() ?? loadBundledFoodSpots()
  );

  useEffect(() => {
    let cancelled = false;
    void fetchFoodSpots().then(({ spots }) => {
      if (!cancelled && spots.length > 0) {
        setCatalogSpots(spots);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const matchingCount = useMemo(
    () => filterFoodSpots({ allSpots: catalogSpots, gate, budget, shuffleDeck: false }).length,
    [catalogSpots, gate, budget]
  );

  const allGateCount = useMemo(
    () =>
      filterFoodSpots({ allSpots: catalogSpots, gate, budget: 'Any', shuffleDeck: false }).length,
    [catalogSpots, gate]
  );

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (shouldIgnoreGlobalKey(e)) return;
      if (e.key === 'Enter' && !e.repeat) {
        e.preventDefault();
        playTap();
        setEnterPressed(true);
        setTimeout(() => {
          setEnterPressed(false);
          onContinue();
        }, 90);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onContinue]);

  const isLowDeck = matchingCount < 8 && budget !== 'Any' && allGateCount > matchingCount;

  return (
    <div className="flex-1 min-h-0 flex flex-col px-5 md:px-6 pt-[max(24px,env(safe-area-inset-top))] md:pt-7 pb-[max(24px,env(safe-area-inset-bottom))] md:pb-7">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-[36px] sm:text-[38px] leading-none font-black text-[#382F27] whitespace-nowrap">
          Where at?
        </h1>
        <div className="flex items-center gap-2 shrink-0">
          <SfxMuteToggleButton compact className="md:hidden" />
          <button
            type="button"
            onClick={() => {
              playTap();
              onOpenSaved();
            }}
            className="px-[14px] py-[9px] rounded-[24px] bg-[#FFD84D] border-[2.5px] border-[#382F27] shadow-[0_3px_0_#382F27] hover:-translate-y-[1px] active:translate-y-[1px] active:shadow-[0_1px_0_#382F27] transition-all inline-flex items-center gap-1.5 text-[#382F27] cursor-pointer"
          >
            <Bookmark size={17} strokeWidth={2.6} />
            <span className="text-[14px] font-black">Saved</span>
          </button>
        </div>
      </div>

      <p className="mt-1.5 text-[17px] font-medium text-[#796D61]">Set your gate and budget</p>

      <div className="mt-4 flex-1 min-h-0 overflow-y-auto no-scrollbar flex flex-col justify-evenly py-1 gap-4">
        <div>
          <h2 className="text-[18px] font-extrabold text-[#382F27]">Nearest gate</h2>
          <div className="mt-[10px] grid grid-cols-2 gap-[10px]">
            {GATES.map((value) => (
              <OutlineChoice
                key={value}
                label={value}
                selected={gate === value}
                onClick={() => onGateChange(value)}
              />
            ))}
          </div>
        </div>

        <div>
          <h2 className="text-[18px] font-extrabold text-[#382F27]">Budget</h2>
          <div className="mt-[10px] grid grid-cols-4 gap-2">
            {BUDGETS.map((item) => (
              <BudgetChoice
                key={item.label}
                price={item.price}
                label={item.label}
                selected={budget === item.label}
                onClick={() => onBudgetChange(item.label)}
              />
            ))}
          </div>
        </div>

        <div>
          <h2 className="text-[18px] font-extrabold text-[#382F27]">Mode</h2>
          <div className="mt-[10px] grid grid-cols-2 gap-[10px]">
            {MODES.map((value) => (
              <OutlineChoice
                key={value}
                label={value}
                selected={mode === value}
                onClick={() => onModeChange(value)}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Action Stack with generous gap-3.5 vertical separation */}
      <div className="mt-4 flex flex-col gap-3.5">
        <div className="my-0.5 flex justify-center">
          <div
            className={`px-4 py-1.5 rounded-full text-[13px] font-bold flex items-center gap-1.5 transition-colors ${
              isLowDeck
                ? 'bg-[#FFD84D]/35 border-2 border-[#382F27] text-[#382F27]'
                : 'bg-[#FFFFFF] border-2 border-[#DFD3BE] text-[#796D61]'
            }`}
          >
            <span>
              <strong className="font-black text-[#382F27]">{matchingCount}</strong>{' '}
              {matchingCount === 1 ? 'spot matches' : 'spots match'}
              {isLowDeck
                ? ' · '
                : matchingCount > MAX_SESSION_DECK
                  ? ` · ${MAX_SESSION_DECK} drawn per round`
                  : ' your filter'}
            </span>
            {isLowDeck && (
              <button
                type="button"
                onClick={() => {
                  playTap();
                  onBudgetChange('Any');
                }}
                className="font-black text-[#382F27] underline underline-offset-2 cursor-pointer"
              >
                Show all {allGateCount}
              </button>
            )}
          </div>
        </div>

        <TiniderPrimaryButton label="Continue" onClick={onContinue} pressed={enterPressed} />

        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => {
              playTap();
              setShowSuggestModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[13px] font-extrabold text-[#796D61] hover:text-[#382F27] hover:bg-[#FFFFFF]/80 border border-transparent hover:border-[#DFD3BE] transition-all cursor-pointer"
          >
            <PlusCircle size={14} strokeWidth={2.5} />
            <span className="underline underline-offset-2">Spot missing? Suggest a stall</span>
          </button>
        </div>
      </div>

      {showSuggestModal && (
        <SuggestStallModal
          defaultGate={gate}
          onClose={() => setShowSuggestModal(false)}
        />
      )}
    </div>
  );
};

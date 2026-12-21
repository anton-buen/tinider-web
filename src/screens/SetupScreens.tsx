import React from 'react';
import { Bookmark, Sparkles } from 'lucide-react';
import type { BudgetOption, GateOption, ModeOption } from '../types/tinider';
import { TiniderPrimaryButton } from '../components/TiniderWidgets';

interface SplashScreenProps {
  onContinue: () => void;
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

export const SplashScreen: React.FC<SplashScreenProps> = ({ onContinue }) => {
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onContinue}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onContinue();
        }
      }}
      className="flex-1 min-h-[100dvh] w-full bg-[#FFD84D] relative overflow-hidden flex items-center justify-center cursor-pointer outline-none"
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

      {/* Center brand */}
      <div className="relative z-10 flex flex-col items-center px-6">
        <img
          src="/icons/tinider_icon.svg"
          alt="Tinider logo"
          className="w-[82px] h-[82px] object-contain select-none pointer-events-none"
        />
        <h1 className="mt-2 text-[52px] leading-none font-black tracking-[-2px] text-[#382F27] text-center">
          Tinider
        </h1>
        <p className="mt-1 text-[16px] font-bold text-[#382F27]">Let&apos;s eat!</p>
      </div>

      {/* Tap prompt */}
      <div className="absolute inset-x-0 bottom-6 z-10 text-center">
        <span className="text-[14px] text-[#382F27] underline">Tap to continue</span>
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
];
const MODES: ModeOption[] = ['Solo', 'Group'];

const OutlineChoice: React.FC<{
  label: string;
  selected: boolean;
  onClick: () => void;
}> = ({ label, selected, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className={`h-[52px] w-full rounded-[18px] flex items-center justify-center text-[18px] font-black text-[#382F27] transition-all cursor-pointer ${
      selected
        ? 'bg-[#FFD84D] border-[3px] border-[#382F27] shadow-[0_4px_0_#382F27]'
        : 'bg-[#FFFFFF] border-2 border-[#FFFFFF]'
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
    onClick={onClick}
    className="w-full flex flex-col items-center cursor-pointer group"
  >
    <div
      className={`w-full h-[58px] rounded-[18px] flex items-center justify-center text-[20px] font-black text-[#382F27] transition-all ${
        selected
          ? 'bg-[#FFD84D] border-[3px] border-[#382F27] shadow-[0_3px_0_#382F27]'
          : 'bg-[#FFFFFF] border-2 border-[#FFF8E9]'
      }`}
    >
      {price}
    </div>
    <span className="mt-2 text-[13px] font-bold text-[#382F27] text-center leading-tight">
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
  return (
    <div className="flex-1 min-h-0 flex flex-col px-[32px] pt-[20px] pb-[24px]">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-[36px] sm:text-[40px] leading-none font-black text-[#382F27] whitespace-nowrap">
          Where at?
        </h1>
        <button
          type="button"
          onClick={onOpenSaved}
          className="px-[14px] py-[9px] rounded-[24px] bg-[#FFD84D] border-[2.5px] border-[#382F27] inline-flex items-center gap-1 text-[#382F27] active:translate-y-[1px] cursor-pointer shrink-0"
        >
          <Bookmark size={18} strokeWidth={2.5} />
          <span className="text-[14px] font-black">Saved</span>
        </button>
      </div>

      <p className="mt-2 text-[20px] text-[#796D61]">Set your gate and budget</p>

      <div className="mt-[28px] flex-1 overflow-y-auto pb-2">
        <h2 className="text-[20px] font-extrabold text-[#382F27]">Nearest gate</h2>
        <div className="mt-[14px] grid grid-cols-2 gap-[10px]">
          {GATES.map((value) => (
            <OutlineChoice
              key={value}
              label={value}
              selected={gate === value}
              onClick={() => onGateChange(value)}
            />
          ))}
        </div>

        <h2 className="mt-[26px] text-[20px] font-extrabold text-[#382F27]">Budget</h2>
        <div className="mt-[12px] grid grid-cols-3 gap-2">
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

      <div className="mt-4">
        <h2 className="text-[20px] font-extrabold text-[#382F27]">Mode</h2>
        <div className="mt-[12px] grid grid-cols-2 gap-[10px]">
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

      <div className="mt-4">
        <TiniderPrimaryButton label="Continue" onClick={onContinue} />
      </div>
    </div>
  );
};

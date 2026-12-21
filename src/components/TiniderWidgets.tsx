import React from 'react';
import { ArrowLeft } from 'lucide-react';

interface TiniderBackButtonProps {
  onClick: () => void;
  label?: string;
}

export const TiniderBackButton: React.FC<TiniderBackButtonProps> = ({
  onClick,
  label = 'Back',
}) => {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="w-[58px] h-[58px] shrink-0 rounded-full bg-[#FFF8E9] border-[3px] border-[#382F27] shadow-[0_5px_0_#382F27] flex items-center justify-center text-[#382F27] transition-transform active:translate-y-[2px] active:shadow-[0_3px_0_#382F27] cursor-pointer"
    >
      <ArrowLeft size={30} strokeWidth={2.6} />
    </button>
  );
};

interface TiniderPrimaryButtonProps {
  label: string;
  onClick?: () => void;
  disabled?: boolean;
  type?: 'button' | 'submit';
}

export const TiniderPrimaryButton: React.FC<TiniderPrimaryButtonProps> = ({
  label,
  onClick,
  disabled = false,
  type = 'button',
}) => {
  const isEnabled = Boolean(onClick) && !disabled;

  if (!isEnabled) {
    return (
      <button
        type={type}
        disabled
        className="w-full h-[66px] rounded-[18px] bg-[#FFE6A8] text-[#8A8068] border-[3px] border-[#BEB79E] font-black text-[20px] flex items-center justify-center cursor-not-allowed"
      >
        {label}
      </button>
    );
  }

  return (
    <div className="relative w-full h-[66px]">
      {/* Bottom #382F27 depth accent bar */}
      <div
        aria-hidden="true"
        className="absolute inset-x-[2px] bottom-0 h-[12px] rounded-b-[18px] bg-[#382F27]"
      />
      <button
        type={type}
        onClick={onClick}
        className="relative w-full h-[61px] rounded-[18px] bg-[#FFD84D] text-[#382F27] border-[3px] border-[#FFF8E9] font-black text-[20px] flex items-center justify-center transition-transform active:translate-y-[3px] cursor-pointer"
      >
        {label}
      </button>
    </div>
  );
};

interface TiniderContextPillProps {
  label: string;
}

export const TiniderContextPill: React.FC<TiniderContextPillProps> = ({ label }) => {
  return (
    <div className="inline-flex items-center max-w-full px-[15px] py-[10px] rounded-[30px] bg-[#FFF8E9] border-2 border-[#382F27]">
      <span className="text-[15px] font-extrabold text-[#382F27] truncate leading-none">
        {label}
      </span>
    </div>
  );
};

interface TiniderChipProps {
  label: string;
}

export const TiniderChip: React.FC<TiniderChipProps> = ({ label }) => {
  return (
    <span className="inline-flex items-center px-[12px] py-[7px] rounded-[30px] bg-[#FFF8E9] border-2 border-[#382F27] text-[13px] font-bold text-[#382F27] leading-none">
      {label}
    </span>
  );
};

export const TiniderSpinner: React.FC<{ size?: number }> = ({ size = 40 }) => {
  return (
    <div
      role="status"
      aria-label="Loading"
      style={{ width: size, height: size }}
      className="rounded-full border-4 border-[#382F27]/20 border-t-[#FFD84D] animate-spin"
    />
  );
};

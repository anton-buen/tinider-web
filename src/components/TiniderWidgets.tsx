import React, { useEffect, useState } from 'react';
import { ArrowLeft, Volume2, VolumeX } from 'lucide-react';
import {
  isSfxMuted,
  playTap,
  subscribeSfxMuted,
  toggleSfxMuted,
} from '../lib/soundEffects';

export function useSfxMuted(): boolean {
  const [muted, setMuted] = useState<boolean>(() => isSfxMuted());

  useEffect(() => {
    return subscribeSfxMuted(setMuted);
  }, []);

  return muted;
}

export const SfxMuteToggleButton: React.FC<{ className?: string; compact?: boolean }> = ({
  className = '',
  compact = false,
}) => {
  const muted = useSfxMuted();

  return (
    <button
      type="button"
      onClick={() => toggleSfxMuted()}
      aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
      title={muted ? 'Sound muted (click to unmute)' : 'Sound on (click to mute)'}
      className={`inline-flex items-center justify-center rounded-full border-2 border-[#382F27] transition-all active:translate-y-[1px] cursor-pointer shrink-0 ${
        muted ? 'bg-[#E8E0D2] text-[#796D61]' : 'bg-[#FFF8E9] text-[#382F27] hover:bg-[#FFD84D]/40'
      } ${compact ? 'w-[34px] h-[34px]' : 'w-[40px] h-[40px] shadow-[0_3px_0_#382F27]'} ${className}`}
    >
      {muted ? <VolumeX size={compact ? 16 : 18} strokeWidth={2.5} /> : <Volume2 size={compact ? 16 : 18} strokeWidth={2.5} />}
    </button>
  );
};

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
      onClick={() => {
        playTap();
        onClick();
      }}
      className="w-12 h-12 md:w-[52px] md:h-[52px] shrink-0 rounded-full bg-[#FFF8E9] border-[3px] border-[#382F27] shadow-[0_4px_0_#382F27] flex items-center justify-center text-[#382F27] transition-all hover:-translate-y-[1px] active:translate-y-[2px] active:shadow-[0_2px_0_#382F27] cursor-pointer"
    >
      <ArrowLeft size={24} strokeWidth={2.7} />
    </button>
  );
};

interface TiniderPrimaryButtonProps {
  label: string;
  onClick?: () => void;
  disabled?: boolean;
  type?: 'button' | 'submit';
  pressed?: boolean;
}

export const TiniderPrimaryButton: React.FC<TiniderPrimaryButtonProps> = ({
  label,
  onClick,
  disabled = false,
  type = 'button',
  pressed = false,
}) => {
  const isEnabled = (Boolean(onClick) || type === 'submit') && !disabled;

  if (!isEnabled) {
    return (
      <button
        type={type}
        disabled
        className="w-full h-[64px] rounded-[18px] bg-[#FFE6A8] text-[#8A8068] border-[3px] border-[#BEB79E] font-black text-[20px] flex items-center justify-center cursor-not-allowed"
      >
        {label}
      </button>
    );
  }

  return (
    <button
      type={type}
      onClick={
        onClick
          ? () => {
              playTap();
              onClick();
            }
          : undefined
      }
      className={`w-full h-[62px] rounded-[18px] bg-[#FFD84D] text-[#382F27] border-[3px] border-[#382F27] font-black text-[20px] flex items-center justify-center transition-all cursor-pointer ${
        pressed
          ? 'translate-y-[3px] shadow-[0_2px_0_#382F27]'
          : 'shadow-[0_5px_0_#382F27] hover:-translate-y-[1px] hover:shadow-[0_6px_0_#382F27] active:translate-y-[3px] active:shadow-[0_2px_0_#382F27]'
      }`}
    >
      {label}
    </button>
  );
};

interface TiniderContextPillProps {
  label: string;
}

export const TiniderContextPill: React.FC<TiniderContextPillProps> = ({ label }) => {
  return (
    <div className="inline-flex items-center max-w-full px-[14px] py-[9px] rounded-[30px] bg-[#FFF8E9] border-2 border-[#382F27]">
      <span className="text-[14px] font-extrabold text-[#382F27] truncate leading-none">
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

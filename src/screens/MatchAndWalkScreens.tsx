import React, { useState } from 'react';
import { Bookmark, BookmarkPlus } from 'lucide-react';
import { FoodImagePlaceholder } from '../components/FoodImagePlaceholder';
import {
  TiniderBackButton,
  TiniderChip,
  TiniderPrimaryButton,
} from '../components/TiniderWidgets';
import { WalkCardMap } from '../components/WalkCardMap';
import { useToast } from '../components/ToastProvider';
import { cleanDisplaySpotName, saveWalkcardSpot } from '../services/savedSpotsService';
import type { FoodSpot } from '../types/tinider';
import { formatFriendlyError } from '../utils/network';

interface MatchScreenProps {
  gate: string;
  group: boolean;
  spot: FoodSpot;
  onShowTheWay: () => void;
}

export const MatchScreen: React.FC<MatchScreenProps> = ({ gate, spot, onShowTheWay }) => {
  const cleanName = cleanDisplaySpotName(spot.name);

  return (
    <div className="flex-1 min-h-0 flex flex-col px-[32px] pt-[26px] pb-[22px]">
      <h1 className="text-[54px] leading-none font-black text-[#382F27] text-center">Match!</h1>

      <p className="mt-[14px] text-[22px] leading-[1.2] font-bold text-[#382F27] text-center">
        Let&apos;s eat at{' '}
        <span className="bg-[#FFD84D] font-black px-1 box-decoration-clone">{cleanName}</span>.
      </p>

      <div className="mt-[20px] flex-1 min-h-0 w-full rounded-[34px] bg-[#FFD84D] border-[4px] border-[#382F27] shadow-[0_8px_0_#382F27] flex flex-col overflow-hidden">
        <div className="flex-1 min-h-[120px] w-full overflow-hidden rounded-t-[30px]">
          <FoodImagePlaceholder spot={spot} />
        </div>

        <div className="w-full px-[22px] pt-[16px] pb-[18px] bg-[#FFF8E9] rounded-b-[30px]">
          <div className="flex items-start justify-between gap-2">
            <h2 className="text-[28px] leading-[1.1] font-black text-[#382F27]">{cleanName}</h2>
            <span className="text-[25px] leading-[1.1] font-black text-[#382F27] shrink-0">
              ₱{spot.priceRangePhp.averageMeal}
            </span>
          </div>

          <p className="mt-[5px] text-[16px] text-[#796D61] truncate">
            {spot.popularItems.length > 0 ? spot.popularItems[0] : spot.cuisineType.join(', ')}
          </p>

          <div className="mt-[10px] flex flex-wrap gap-2">
            <TiniderChip label={`${spot.walkingTimeMinutes} min walk`} />
            <TiniderChip label={`Near ${gate}`} />
          </div>
        </div>
      </div>

      <div className="mt-[24px]">
        <TiniderPrimaryButton label="Show the way" onClick={onShowTheWay} />
      </div>
    </div>
  );
};

interface WalkCardScreenProps {
  gate: string;
  spot: FoodSpot;
  onBack: () => void;
  onDone: () => void;
}

const DirectionRow: React.FC<{ number: string; text: string }> = ({ number, text }) => (
  <div className="mb-3 flex items-start gap-[10px]">
    <span className="w-[32px] h-[32px] shrink-0 rounded-full bg-[#FFD84D] border-2 border-[#382F27] flex items-center justify-center font-black text-[#382F27]">
      {number}
    </span>
    <p className="text-[15px] leading-[1.35] text-[#382F27] pt-1">{text}</p>
  </div>
);

const WalkInfoBox: React.FC<{ title: string; value: string }> = ({ title, value }) => (
  <div className="p-3 rounded-[14px] bg-[#FFF8E9] border-2 border-[#382F27]">
    <p className="text-[13px] font-extrabold text-[#796D61]">{title}</p>
    <p className="mt-1 text-[14px] font-extrabold text-[#382F27] leading-snug">{value}</p>
  </div>
);

export const WalkCardScreen: React.FC<WalkCardScreenProps> = ({
  gate,
  spot,
  onBack,
  onDone,
}) => {
  const { showToast } = useToast();
  const [isSaving, setIsSaving] = useState(false);
  const [isSaved, setIsSaved] = useState(false);

  const cleanName = cleanDisplaySpotName(spot.name);

  const handleSaveWalkCard = async () => {
    if (isSaving || isSaved) return;
    setIsSaving(true);
    try {
      await saveWalkcardSpot({ spot, gate });
      setIsSaved(true);
      showToast('Saved to your spots!');
    } catch (error) {
      showToast(formatFriendlyError(error, 'saved'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto px-[32px] pt-[20px] pb-[28px]">
      <div className="flex items-center justify-between gap-3">
        <TiniderBackButton onClick={onBack} />
        <div className="px-[14px] py-[8px] rounded-[30px] bg-[#FFF8E9] border-2 border-[#382F27] text-[14px] font-extrabold text-[#382F27] truncate">
          WalkCard · saved offline
        </div>
      </div>

      <h1 className="mt-6 text-[38px] leading-[1.05] font-black text-[#382F27]">{cleanName}</h1>
      <p className="mt-1 text-[18px] text-[#796D61]">From {gate} gate</p>

      <div className="mt-[18px] w-full p-[18px] rounded-[26px] bg-[#FFFFFF] border-[3px] border-[#382F27]">
        <WalkCardMap gate={gate} spot={spot} />

        <h2 className="mt-[14px] text-[22px] font-black text-[#382F27]">{gate} gate</h2>

        <h3 className="mt-3 text-[18px] font-black text-[#382F27]">Directions</h3>
        <div className="mt-[10px]">
          <DirectionRow number="1" text="Exit through the gate" />
          <DirectionRow
            number="2"
            text={`${spot.streetAddress} · ${spot.walkingTimeMinutes} min walk`}
          />
        </div>

        <div className="mt-3 grid grid-cols-2 gap-[10px]">
          <WalkInfoBox title="Hours" value={spot.operatingHours} />
          <WalkInfoBox title="Address" value={spot.streetAddress} />
        </div>
      </div>

      {/* Save WalkCard Button (double-tap locked once saved or saving) */}
      <button
        type="button"
        disabled={isSaving || isSaved}
        onClick={handleSaveWalkCard}
        className={`mt-4 w-full h-[56px] rounded-[18px] border-[3px] border-[#382F27] flex items-center justify-center gap-2 text-[18px] font-black text-[#382F27] transition-colors ${
          isSaved
            ? 'bg-[#A9F3D0] cursor-default'
            : isSaving
              ? 'bg-[#FFFFFF] opacity-75 cursor-wait'
              : 'bg-[#FFFFFF] active:translate-y-[1px] cursor-pointer'
        }`}
      >
        {isSaved ? <Bookmark size={22} fill="#382F27" /> : <BookmarkPlus size={22} />}
        <span>
          {isSaved ? 'Saved WalkCard ✓' : isSaving ? 'Saving...' : 'Save WalkCard'}
        </span>
      </button>

      <div className="mt-3">
        <TiniderPrimaryButton label="Done" onClick={onDone} />
      </div>
    </div>
  );
};

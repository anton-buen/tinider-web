import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Bookmark, BookmarkPlus, Flag } from 'lucide-react';
import { FoodImagePlaceholder } from '../components/FoodImagePlaceholder';
import { ReportUpdateModal } from '../components/StudentFeedbackModals';
import {
  SfxMuteToggleButton,
  TiniderBackButton,
  TiniderChip,
  TiniderPrimaryButton,
} from '../components/TiniderWidgets';
import { WalkCardMap } from '../components/WalkCardMap';
import { useToast } from '../components/ToastProvider';
import { playMatch, playSave, playTap } from '../lib/soundEffects';
import { cleanDisplaySpotName, saveWalkcardSpot } from '../services/savedSpotsService';
import type { FoodSpot } from '../types/tinider';
import { shouldIgnoreGlobalKey } from '../utils/keyboard';
import { formatFriendlyError } from '../utils/network';

interface MatchScreenProps {
  gate: string;
  group: boolean;
  spot: FoodSpot;
  onShowTheWay: () => void;
}

const CONFETTI_PIECES = [
  { x: -135, y: -95, rot: -32, color: '#FFD84D', size: 14 },
  { x: -90, y: -130, rot: 24, color: '#A9F3D0', size: 12 },
  { x: -35, y: -145, rot: -18, color: '#F3CACA', size: 15 },
  { x: 40, y: -140, rot: 28, color: '#FFD84D', size: 13 },
  { x: 98, y: -125, rot: -26, color: '#D6EBCB', size: 14 },
  { x: 138, y: -88, rot: 36, color: '#F3CACA', size: 12 },
  { x: -125, y: -30, rot: 15, color: '#A9F3D0', size: 11 },
  { x: 128, y: -25, rot: -22, color: '#FFD84D', size: 11 },
];

export const MatchScreen: React.FC<MatchScreenProps> = ({ gate, spot, onShowTheWay }) => {
  const cleanName = cleanDisplaySpotName(spot.name);
  const [enterPressed, setEnterPressed] = useState(false);

  useEffect(() => {
    playMatch();
  }, [spot.id]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (shouldIgnoreGlobalKey(e)) return;
      if (e.key === 'Enter' && !e.repeat) {
        e.preventDefault();
        playTap();
        setEnterPressed(true);
        setTimeout(() => {
          setEnterPressed(false);
          onShowTheWay();
        }, 90);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onShowTheWay]);

  return (
    <div className="flex-1 min-h-0 flex flex-col px-5 md:px-6 pt-[max(24px,env(safe-area-inset-top))] md:pt-7 pb-[max(24px,env(safe-area-inset-bottom))] md:pb-7 relative overflow-hidden">
      {/* Mobile-only mute button */}
      <div className="md:hidden absolute top-[max(24px,env(safe-area-inset-top))] right-5 z-20">
        <SfxMuteToggleButton compact />
      </div>

      {/* Neo-brutalist celebration confetti burst */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-[110px] z-20"
      >
        {CONFETTI_PIECES.map((piece, idx) => (
          <motion.span
            key={idx}
            initial={{ x: 0, y: 0, scale: 0.3, opacity: 1, rotate: 0 }}
            animate={{
              x: piece.x,
              y: piece.y,
              scale: [0.3, 1.15, 0.9],
              opacity: [1, 1, 0],
              rotate: piece.rot,
            }}
            transition={{ duration: 0.95, ease: 'easeOut' }}
            style={{
              width: piece.size,
              height: piece.size,
              backgroundColor: piece.color,
            }}
            className="absolute rounded-[4px] border-2 border-[#382F27] block"
          />
        ))}
      </div>

      <h1 className="text-[52px] leading-none font-black text-[#382F27] text-center">Match!</h1>

      <p className="mt-[14px] text-[22px] leading-[1.2] font-bold text-[#382F27] text-center">
        Let&apos;s eat at{' '}
        <span className="bg-[#FFD84D] font-black px-1.5 py-0.5 rounded-[6px] box-decoration-clone">
          {cleanName}
        </span>
        .
      </p>

      <div className="mt-[18px] flex-1 min-h-0 w-full rounded-[34px] bg-[#FFD84D] border-[4px] border-[#382F27] shadow-[0_8px_0_#382F27] flex flex-col overflow-hidden">
        <div className="flex-1 min-h-[120px] w-full overflow-hidden rounded-t-[30px]">
          <FoodImagePlaceholder spot={spot} />
        </div>

        <div className="w-full px-[22px] pt-[16px] pb-[18px] bg-[#FFF8E9] rounded-b-[30px]">
          <div className="flex items-start justify-between gap-2">
            <h2 className="text-[26px] leading-[1.1] font-black text-[#382F27]">{cleanName}</h2>
            <span className="text-[24px] leading-[1.1] font-black text-[#382F27] shrink-0">
              ₱{spot.priceRangePhp.averageMeal}
            </span>
          </div>

          <p className="mt-[5px] text-[15px] font-medium text-[#796D61] truncate">
            {spot.popularItems.length > 0 ? spot.popularItems[0] : spot.cuisineType.join(', ')}
          </p>

          <div className="mt-[10px] flex flex-wrap gap-2">
            <TiniderChip label={`${spot.walkingTimeMinutes} min walk`} />
            <TiniderChip label={`Near ${gate}`} />
          </div>
        </div>
      </div>

      <div className="mt-[22px]">
        <TiniderPrimaryButton
          label="Show the way"
          onClick={onShowTheWay}
          pressed={enterPressed}
        />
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
  <div className="flex items-start gap-2.5">
    <span className="w-[30px] h-[30px] shrink-0 rounded-full bg-[#FFD84D] border-2 border-[#382F27] flex items-center justify-center text-[14px] font-black text-[#382F27]">
      {number}
    </span>
    <p className="text-[15px] leading-[1.35] font-medium text-[#382F27] pt-0.5">{text}</p>
  </div>
);

const WalkInfoBox: React.FC<{ title: string; value: string }> = ({ title, value }) => (
  <div className="p-3 rounded-[14px] bg-[#FFF8E9] border-2 border-[#382F27]">
    <p className="text-[12px] font-extrabold uppercase tracking-wide text-[#796D61]">{title}</p>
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
  const [showReportModal, setShowReportModal] = useState(false);

  const cleanName = cleanDisplaySpotName(spot.name);
  const stackAddressFullWidth = spot.streetAddress.length > 32;

  const handleSaveWalkCard = async () => {
    if (isSaving || isSaved) return;
    setIsSaving(true);
    try {
      await saveWalkcardSpot({ spot, gate });
      setIsSaved(true);
      playSave();
      showToast('Saved to your spots!');
    } catch (error) {
      showToast(formatFriendlyError(error, 'saved'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar px-5 md:px-6 pt-[max(24px,env(safe-area-inset-top))] md:pt-7 pb-[max(32px,env(safe-area-inset-bottom))] md:pb-8">
      <div className="flex items-center justify-between gap-2">
        <TiniderBackButton onClick={onBack} />
        <div className="flex items-center gap-2 min-w-0">
          <SfxMuteToggleButton compact className="md:hidden" />
          <div className="px-[13px] py-[8px] rounded-[30px] bg-[#FFF8E9] border-2 border-[#382F27] text-[13px] font-extrabold text-[#382F27] truncate">
            WalkCard · saved offline
          </div>
        </div>
      </div>

      <h1 className="mt-5 text-[34px] sm:text-[36px] leading-[1.08] font-black text-[#382F27]">
        {cleanName}
      </h1>
      <p className="mt-1.5 text-[17px] font-medium text-[#796D61]">From {gate} gate</p>

      {/* White WalkCard Container with p-4 and space-y-4 */}
      <div className="mt-4 w-full p-4 space-y-4 rounded-[26px] bg-[#FFFFFF] border-[3px] border-[#382F27] shadow-[0_5px_0_#382F27]">
        <WalkCardMap gate={gate} spot={spot} />

        <div className="space-y-2.5">
          <h2 className="text-[21px] font-black text-[#382F27] leading-tight">{gate} gate</h2>
          <h3 className="text-[16px] font-black text-[#382F27]">Directions</h3>
          <div className="space-y-2.5 pt-0.5">
            <DirectionRow number="1" text="Exit through the gate" />
            <DirectionRow
              number="2"
              text={`${spot.streetAddress} · ${spot.walkingTimeMinutes} min walk`}
            />
          </div>
        </div>

        <div
          className={`grid gap-2.5 ${
            stackAddressFullWidth ? 'grid-cols-1' : 'grid-cols-[1fr_1.45fr]'
          }`}
        >
          <WalkInfoBox title="Hours" value={spot.operatingHours} />
          <WalkInfoBox title="Address" value={spot.streetAddress} />
        </div>
      </div>

      {/* Save WalkCard Button (double-tap locked once saved or saving) */}
      <button
        type="button"
        disabled={isSaving || isSaved}
        onClick={() => void handleSaveWalkCard()}
        className={`mt-4 w-full h-[56px] rounded-[18px] border-[3px] border-[#382F27] flex items-center justify-center gap-2 text-[18px] font-black text-[#382F27] transition-all ${
          isSaved
            ? 'bg-[#A9F3D0] cursor-default'
            : isSaving
              ? 'bg-[#FFFFFF] opacity-75 cursor-wait'
              : 'bg-[#FFFFFF] shadow-[0_4px_0_#382F27] hover:-translate-y-[1px] active:translate-y-[2px] active:shadow-[0_2px_0_#382F27] cursor-pointer'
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

      <div className="mt-3.5 flex justify-center">
        <button
          type="button"
          onClick={() => {
            playTap();
            setShowReportModal(true);
          }}
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[13px] font-extrabold text-[#796D61] hover:text-[#382F27] hover:bg-[#FFFFFF]/80 border border-transparent hover:border-[#DFD3BE] transition-all cursor-pointer"
        >
          <Flag size={13} strokeWidth={2.5} />
          <span className="underline underline-offset-2">Report price or info update</span>
        </button>
      </div>

      {showReportModal && (
        <ReportUpdateModal
          spot={spot}
          gate={gate}
          onClose={() => setShowReportModal(false)}
        />
      )}
    </div>
  );
};

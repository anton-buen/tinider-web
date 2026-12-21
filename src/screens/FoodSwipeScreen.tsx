import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { animate, motion, useMotionValue, useTransform, type PanInfo } from 'framer-motion';
import { Heart, X } from 'lucide-react';
import { FoodImagePlaceholder } from '../components/FoodImagePlaceholder';
import {
  TiniderBackButton,
  TiniderChip,
  TiniderContextPill,
  TiniderPrimaryButton,
  TiniderSpinner,
} from '../components/TiniderWidgets';
import { useToast } from '../components/ToastProvider';
import {
  filterFoodSpots,
  rankVotes,
  resolveWinningSpot,
  type VotesBySpot,
} from '../controllers/matchLogic';
import { fetchFoodSpots } from '../services/foodSpotRepo';
import { recordRoomSwipe, subscribeGroupResults } from '../services/groupSessionService';
import type { FoodSpot, SwipeDirection } from '../types/tinider';
import { formatFriendlyError } from '../utils/network';

const SWIPE_DISTANCE_THRESHOLD = 100;
const SWIPE_VELOCITY_THRESHOLD = 600;

interface FoodSwipeScreenProps {
  gate: string;
  budget: string;
  isGroup?: boolean;
  roomCode?: string;
  memberIds?: string[];
  onlineMemberId?: string;
  onBack: () => void;
  onMatchFound: (spot: FoodSpot) => void;
}

function getMemberLabel(memberIds: string[], memberIndex: number): string {
  const id = memberIds[memberIndex];
  if (id === 'you') return 'You';
  if (id === 'friend') return 'Friend';
  return `Player ${memberIndex + 1}`;
}

export const FoodSwipeScreen: React.FC<FoodSwipeScreenProps> = ({
  gate,
  budget,
  isGroup = false,
  roomCode,
  memberIds: propMemberIds,
  onlineMemberId,
  onBack,
  onMatchFound,
}) => {
  const { showToast } = useToast();
  const isOnlineGroup = Boolean(isGroup && roomCode && roomCode !== 'OFFLINE');

  const sessionMemberIds = useMemo(() => {
    if (isOnlineGroup) {
      return onlineMemberId ? [onlineMemberId] : [];
    }
    if (propMemberIds && propMemberIds.length > 0) {
      return propMemberIds;
    }
    return isGroup ? ['you', 'friend'] : ['you'];
  }, [isOnlineGroup, onlineMemberId, propMemberIds, isGroup]);

  const [cards, setCards] = useState<FoodSpot[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeMemberIndex, setActiveMemberIndex] = useState(0);
  const [memberProgress, setMemberProgress] = useState<Record<string, number>>({});
  const [votesBySpot, setVotesBySpot] = useState<VotesBySpot>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [waitingForResults, setWaitingForResults] = useState(false);
  const [onlineError, setOnlineError] = useState<string | null>(null);
  const [showPassHandoff, setShowPassHandoff] = useState(false);
  const [isAnimatingOut, setIsAnimatingOut] = useState(false);

  const cardContainerRef = useRef<HTMLDivElement | null>(null);
  const [cardWidth, setCardWidth] = useState(366);
  const matchResolvedRef = useRef(false);

  const x = useMotionValue(0);
  // Exact tilt formula: angleRadians = dragOffsetX / cardWidth * 0.25 -> converted to degrees for Framer Motion rotate
  const rotate = useTransform(x, (latestX) => {
    const safeWidth = Math.max(cardWidth, 240);
    const angleRadians = (latestX / safeWidth) * 0.25;
    return (angleRadians * 180) / Math.PI;
  });

  useEffect(() => {
    const measure = () => {
      if (cardContainerRef.current) {
        const w = cardContainerRef.current.offsetWidth;
        if (w > 0) setCardWidth(w);
      }
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [isLoading, cards.length]);

  // Load 3-tier food spots & apply exact gate/budget filter
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        setIsLoading(true);
        const { spots } = await fetchFoodSpots();
        if (cancelled) return;

        const filtered = filterFoodSpots({
          allSpots: spots,
          gate,
          budget,
          shuffleDeck: false,
        });

        const initialProgress: Record<string, number> = {};
        for (const id of sessionMemberIds) {
          initialProgress[id] = 0;
        }

        setCards(filtered);
        setMemberProgress(initialProgress);
        setVotesBySpot({});
        setActiveMemberIndex(0);
        setIsLoading(false);
      } catch (err) {
        if (cancelled) return;
        setIsLoading(false);
        showToast(`Could not load food options: ${formatFriendlyError(err)}`);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [gate, budget, sessionMemberIds, showToast]);

  // Subscribe to online group room results when in online mode
  useEffect(() => {
    if (!isOnlineGroup || !roomCode || isLoading || cards.length === 0) return;

    const unsubscribe = subscribeGroupResults({
      roomCode,
      sessionDeck: cards,
      onWinner: (winner) => {
        if (matchResolvedRef.current) return;
        matchResolvedRef.current = true;
        onMatchFound(winner);
      },
      onError: (err) => {
        const friendly = formatFriendlyError(err, 'room');
        setOnlineError(friendly);
        showToast(`Could not load group results: ${friendly}`);
      },
    });

    return () => {
      unsubscribe();
    };
  }, [isOnlineGroup, roomCode, isLoading, cards, onMatchFound, showToast]);

  const activeMemberId = sessionMemberIds[activeMemberIndex] ?? '';
  const currentIndex = memberProgress[activeMemberId] ?? 0;
  const currentCard = currentIndex < cards.length ? cards[currentIndex] : null;
  const currentProgressDisplay = currentIndex + 1;

  const commitSwipe = useCallback(
    async (direction: SwipeDirection) => {
      if (
        isSubmitting ||
        waitingForResults ||
        isAnimatingOut ||
        showPassHandoff ||
        !currentCard ||
        !activeMemberId
      ) {
        return;
      }

      setIsAnimatingOut(true);
      const exitTargetX = direction === 'left' ? -460 : 460;

      if (isOnlineGroup && roomCode) {
        setIsSubmitting(true);
        const nextProgress = currentIndex + 1;
        const isComplete = nextProgress >= cards.length;

        try {
          await animate(x, exitTargetX, { duration: 0.2, ease: 'easeOut' });
          await recordRoomSwipe({
            roomCode,
            spotId: currentCard.id,
            direction,
            progress: nextProgress,
            isComplete,
          });

          setVotesBySpot((prev) => ({
            ...prev,
            [currentCard.id]: {
              ...(prev[currentCard.id] ?? {}),
              [activeMemberId]: direction,
            },
          }));
          setMemberProgress((prev) => ({
            ...prev,
            [activeMemberId]: nextProgress,
          }));
          x.set(0);
          setIsSubmitting(false);
          setIsAnimatingOut(false);
          if (isComplete) {
            setWaitingForResults(true);
          }
        } catch (err) {
          await animate(x, 0, { type: 'spring', stiffness: 420, damping: 28 });
          setIsSubmitting(false);
          setIsAnimatingOut(false);
          showToast(`Could not save your swipe: ${formatFriendlyError(err, 'room')}`);
        }
        return;
      }

      // Offline Solo or Pass-the-Phone swipe
      await animate(x, exitTargetX, { duration: 0.2, ease: 'easeOut' });

      const updatedVotes: VotesBySpot = {
        ...votesBySpot,
        [currentCard.id]: {
          ...(votesBySpot[currentCard.id] ?? {}),
          [activeMemberId]: direction,
        },
      };
      const nextIndex = currentIndex + 1;
      const updatedProgress = {
        ...memberProgress,
        [activeMemberId]: nextIndex,
      };

      setVotesBySpot(updatedVotes);
      setMemberProgress(updatedProgress);
      x.set(0);
      setIsAnimatingOut(false);

      // Still has cards left for current player
      if (nextIndex < cards.length) {
        return;
      }

      // Next player's turn in Pass-the-Phone mode
      if (activeMemberIndex < sessionMemberIds.length - 1) {
        setActiveMemberIndex((idx) => idx + 1);
        setShowPassHandoff(true);
        return;
      }

      // All players finished -> rankVotes + deterministic "Bahala Na" Auto-Pick
      const ranked = rankVotes({
        spots: cards,
        memberIds: sessionMemberIds,
        votesBySpot: updatedVotes,
      });
      const winningSpot = resolveWinningSpot(ranked);
      if (winningSpot && !matchResolvedRef.current) {
        matchResolvedRef.current = true;
        onMatchFound(winningSpot);
      }
    },
    [
      isSubmitting,
      waitingForResults,
      isAnimatingOut,
      showPassHandoff,
      currentCard,
      activeMemberId,
      isOnlineGroup,
      roomCode,
      currentIndex,
      cards,
      x,
      votesBySpot,
      memberProgress,
      activeMemberIndex,
      sessionMemberIds,
      onMatchFound,
      showToast,
    ]
  );

  const handleDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (isSubmitting || waitingForResults || isAnimatingOut) return;

    const offsetX = info.offset.x;
    const velocityX = info.velocity.x;

    let direction: SwipeDirection | null = null;
    if (Math.abs(offsetX) >= SWIPE_DISTANCE_THRESHOLD) {
      direction = offsetX > 0 ? 'right' : 'left';
    } else if (Math.abs(velocityX) >= SWIPE_VELOCITY_THRESHOLD) {
      direction = velocityX > 0 ? 'right' : 'left';
    }

    if (!direction) {
      void animate(x, 0, { type: 'spring', stiffness: 420, damping: 28 });
      return;
    }

    void commitSwipe(direction);
  };

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <TiniderSpinner size={44} />
      </div>
    );
  }

  if (cards.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-[32px] text-center">
        <h1 className="text-[30px] font-black text-[#382F27]">No matches nearby</h1>
        <p className="mt-3 text-[16px] text-[#796D61]">Try another gate or budget.</p>
        <div className="mt-6 w-full">
          <TiniderPrimaryButton label="Go back" onClick={onBack} />
        </div>
      </div>
    );
  }

  if (waitingForResults) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-[32px] text-center">
        <TiniderSpinner size={44} />
        <h1 className="mt-6 text-[26px] font-black text-[#382F27]">
          Waiting for everyone to finish swiping
        </h1>
        <p className="mt-3 text-[18px] text-[#796D61]">Room {roomCode}</p>
        {onlineError && (
          <p className="mt-3 text-[15px] font-bold text-[#E74F44]">{onlineError}</p>
        )}
      </div>
    );
  }

  if (!currentCard) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-[32px] text-center">
        <h1 className="text-[30px] font-black text-[#382F27]">No matches this time</h1>
        <p className="mt-3 text-[16px] text-[#796D61]">Try again and crave a spot you like.</p>
        <div className="mt-6 w-full">
          <TiniderPrimaryButton label="Go back" onClick={onBack} />
        </div>
      </div>
    );
  }

  const isDimsum = currentCard.cuisineType.some((c) => c.toLowerCase().includes('dimsum'));
  const cardTopBg = isDimsum ? '#A9F3D0' : '#FFD84D';
  const displayCardName = currentCard.name.replace(' (Juaning)', '');
  const nextPlayerNumber = activeMemberIndex + 1;

  return (
    <div className="flex-1 min-h-0 flex flex-col px-[32px] pt-[18px] pb-[16px] relative">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-3">
        <TiniderBackButton onClick={onBack} />
        <div className="min-w-0">
          <TiniderContextPill
            label={
              isGroup
                ? `Group · Room ${roomCode ?? '4271'}`
                : `Solo · ${gate} · ${budget}`
            }
          />
        </div>
      </div>

      {/* Mode Header */}
      {isGroup ? (
        <div className="mt-[20px] mb-[14px] text-center">
          <h1 className="text-[24px] font-black text-[#382F27] leading-tight">
            {isOnlineGroup
              ? `Your swipes · ${currentProgressDisplay}/${cards.length}`
              : `${getMemberLabel(sessionMemberIds, activeMemberIndex)} · ${currentProgressDisplay}/${cards.length}`}
          </h1>
          <p className="mt-1.5 text-[15px] text-[#796D61]">
            Take turns swiping the same food spots.
          </p>
        </div>
      ) : (
        <div className="mt-[20px] mb-[12px] flex items-center justify-between">
          <h1 className="text-[32px] font-black text-[#382F27] leading-none">Cravings</h1>
          <span className="text-[20px] font-black text-[#382F27]">
            {currentProgressDisplay}/{cards.length}
          </span>
        </div>
      )}

      {/* Draggable Swipe Card */}
      <div ref={cardContainerRef} className="flex-1 min-h-0 flex flex-col relative">
        <motion.div
          key={`${activeMemberId}_${currentCard.id}`}
          drag={isSubmitting || isAnimatingOut || showPassHandoff ? false : 'x'}
          dragElastic={0.9}
          onDragEnd={handleDragEnd}
          style={{
            x,
            rotate,
            touchAction: 'pan-y',
            backgroundColor: cardTopBg,
          }}
          className="flex-1 min-h-0 w-full rounded-[34px] border-[4px] border-[#382F27] shadow-[0_8px_0_#382F27] flex flex-col overflow-hidden cursor-grab active:cursor-grabbing"
        >
          <div className="flex-1 min-h-[120px] w-full overflow-hidden rounded-t-[30px] relative">
            <FoodImagePlaceholder spot={currentCard} />
          </div>

          <div className="w-full px-[22px] pt-[18px] pb-[16px] bg-[#FFF8E9] rounded-b-[30px]">
            <div className="flex items-start justify-between gap-2">
              <h2 className="text-[26px] leading-[1.1] font-black text-[#382F27]">
                {displayCardName}
              </h2>
              <span className="text-[24px] leading-[1.1] font-black text-[#382F27] shrink-0">
                ₱{currentCard.priceRangePhp.averageMeal}
              </span>
            </div>

            <p className="mt-[5px] text-[16px] text-[#796D61] truncate">
              {currentCard.popularItems.length > 0
                ? currentCard.popularItems[0]
                : currentCard.cuisineType.join(', ')}
            </p>

            <div className="mt-[10px] flex flex-wrap gap-2">
              <TiniderChip label={`${currentCard.walkingTimeMinutes} min walk`} />
              <TiniderChip label={`Near ${gate}`} />
            </div>
          </div>
        </motion.div>
      </div>

      {/* Circular Action Controls */}
      <div className="mt-4 grid grid-cols-2 gap-6">
        <button
          type="button"
          disabled={isSubmitting || isAnimatingOut || showPassHandoff}
          onClick={() => void commitSwipe('left')}
          className="flex flex-col items-center cursor-pointer disabled:opacity-60 group"
        >
          <span className="w-[92px] h-[92px] rounded-full bg-[#FFF8E9] border-[3px] border-[#382F27] shadow-[0_5px_0_#382F27] flex items-center justify-center text-[#382F27] transition-transform group-active:translate-y-[2px] group-active:shadow-[0_3px_0_#382F27]">
            <X size={42} strokeWidth={2.8} />
          </span>
          <span className="mt-2 text-[22px] font-black text-[#382F27] leading-none">Pass</span>
          <span className="mt-1 text-[14px] text-[#796D61]">Swipe left to pass</span>
        </button>

        <button
          type="button"
          disabled={isSubmitting || isAnimatingOut || showPassHandoff}
          onClick={() => void commitSwipe('right')}
          className="flex flex-col items-center cursor-pointer disabled:opacity-60 group"
        >
          <span className="w-[92px] h-[92px] rounded-full bg-[#FFD84D] border-[3px] border-[#382F27] shadow-[0_5px_0_#382F27] flex items-center justify-center text-[#382F27] transition-transform group-active:translate-y-[2px] group-active:shadow-[0_3px_0_#382F27]">
            <Heart size={40} strokeWidth={2.6} />
          </span>
          <span className="mt-2 text-[22px] font-black text-[#382F27] leading-none">Crave</span>
          <span className="mt-1 text-[14px] text-[#796D61]">Swipe right to like</span>
        </button>
      </div>

      {/* Offline Pass-the-Phone Turn Handoff Interstitial */}
      {showPassHandoff && (
        <div className="fixed inset-0 z-40 bg-[#382F27]/50 flex items-center justify-center p-6">
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-[360px] rounded-[28px] bg-[#FFF8E9] border-[3.5px] border-[#382F27] shadow-[0_8px_0_#382F27] p-6 text-center"
          >
            <div className="inline-block px-4 py-1.5 rounded-full bg-[#FFD84D] border-2 border-[#382F27] text-[13px] font-black text-[#382F27]">
              Pass the phone
            </div>
            <h2 className="mt-4 text-[30px] leading-tight font-black text-[#382F27]">
              Player {nextPlayerNumber}&apos;s turn!
            </h2>
            <p className="mt-2 text-[16px] text-[#796D61] leading-snug">
              Hand the phone to Player {nextPlayerNumber} to swipe the same {cards.length} spots.
            </p>
            <div className="mt-6">
              <TiniderPrimaryButton
                label={`Ready, Player ${nextPlayerNumber}`}
                onClick={() => setShowPassHandoff(false)}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

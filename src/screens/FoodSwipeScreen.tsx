import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  animate,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useTransform,
  type PanInfo,
} from 'framer-motion';
import { Flag, Heart, X } from 'lucide-react';
import { FoodImagePlaceholder } from '../components/FoodImagePlaceholder';
import { ReportUpdateModal } from '../components/StudentFeedbackModals';
import {
  SfxMuteToggleButton,
  TiniderBackButton,
  TiniderChip,
  TiniderContextPill,
  TiniderPrimaryButton,
  TiniderSpinner,
} from '../components/TiniderWidgets';
import { useToast } from '../components/ToastProvider';
import {
  buildSessionDeck,
  rankVotes,
  resolveWinningSpot,
  type VotesBySpot,
} from '../controllers/matchLogic';
import { playCrave, playPass, playTap, playThresholdTick } from '../lib/soundEffects';
import { fetchFoodSpots, getInstantCachedFoodSpots } from '../services/foodSpotRepo';
import { recordRoomSwipe, subscribeGroupResults } from '../services/groupSessionService';
import type { FoodSpot, SwipeDirection } from '../types/tinider';
import { shouldIgnoreGlobalKey } from '../utils/keyboard';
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
  const [reportingSpot, setReportingSpot] = useState<FoodSpot | null>(null);

  const cardContainerRef = useRef<HTMLDivElement | null>(null);
  const [cardWidth, setCardWidth] = useState(358);
  const matchResolvedRef = useRef(false);
  const swipeLockRef = useRef(false);
  const thresholdCrossedRef = useRef(false);
  const localSessionSeedRef = useRef(`session_${Date.now()}_${Math.random()}`);

  const x = useMotionValue<number>(0);
  const forcedFlyRotate = useMotionValue<number>(NaN);

  // Exact tilt formula during drag: angleRadians = dragOffsetX / cardWidth * 0.25
  // Or exact ±14deg when flying out via button/keyboard
  const rotate = useTransform([x, forcedFlyRotate], ([latestX, forcedDeg]: number[]) => {
    if (Number.isFinite(forcedDeg)) {
      return forcedDeg;
    }
    const safeWidth = Math.max(cardWidth, 240);
    const angleRadians = (latestX / safeWidth) * 0.25;
    return (angleRadians * 180) / Math.PI;
  });

  // Neo-brutalist CRAVE / PASS stamp opacities & scale
  const craveStampOpacity = useTransform(x, [35, 95], [0, 1]);
  const craveStampScale = useTransform(x, [35, 100], [0.85, 1]);
  const passStampOpacity = useTransform(x, [-35, -95], [0, 1]);
  const passStampScale = useTransform(x, [-35, -100], [0.85, 1]);

  // Subtle threshold tick once per drag when crossing ±100px
  useMotionValueEvent(x, 'change', (latestX) => {
    if (swipeLockRef.current) return;
    const absX = Math.abs(latestX);
    if (absX >= SWIPE_DISTANCE_THRESHOLD && !thresholdCrossedRef.current) {
      thresholdCrossedRef.current = true;
      playThresholdTick();
    } else if (absX < 75 && thresholdCrossedRef.current) {
      thresholdCrossedRef.current = false;
    }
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

  // Stale-While-Revalidate food spots load: instant cached render if available + fresh online sync
  useEffect(() => {
    let cancelled = false;

    const initProgress = () => {
      const initial: Record<string, number> = {};
      for (const id of sessionMemberIds) {
        initial[id] = 0;
      }
      return initial;
    };

    const deckSeed = isOnlineGroup && roomCode ? roomCode : localSessionSeedRef.current;

    const cachedSpots = getInstantCachedFoodSpots();
    if (cachedSpots && cachedSpots.length > 0 && !isOnlineGroup) {
      const instantDeck = buildSessionDeck({
        allSpots: cachedSpots,
        gate,
        budget,
        seed: deckSeed,
      });
      setCards(instantDeck);
      setMemberProgress(initProgress());
      setVotesBySpot({});
      setActiveMemberIndex(0);
      setIsLoading(false);
    } else {
      setIsLoading(true);
    }

    void (async () => {
      try {
        const { spots } = await fetchFoodSpots();
        if (cancelled) return;

        const sessionDeck = buildSessionDeck({
          allSpots: spots,
          gate,
          budget,
          seed: deckSeed,
        });

        setCards((prev) => {
          // Update deck seamlessly if user hasn't started swiping yet
          const hasStarted = Object.values(memberProgress).some((p) => p > 0);
          return hasStarted && prev.length > 0 ? prev : sessionDeck;
        });
        setMemberProgress((prev) => (Object.keys(prev).length > 0 ? prev : initProgress()));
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gate, budget, sessionMemberIds, isOnlineGroup]);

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
  const nextCard = currentIndex + 1 < cards.length ? cards[currentIndex + 1] : null;
  const currentProgressDisplay = Math.min(currentIndex + 1, Math.max(cards.length, 1));

  const commitSwipe = useCallback(
    async (direction: SwipeDirection, triggeredByButtonOrKey = false) => {
      if (
        swipeLockRef.current ||
        isSubmitting ||
        waitingForResults ||
        isAnimatingOut ||
        showPassHandoff ||
        reportingSpot !== null ||
        !currentCard ||
        !activeMemberId
      ) {
        return;
      }

      swipeLockRef.current = true;
      thresholdCrossedRef.current = false;
      setIsAnimatingOut(true);

      if (direction === 'left') {
        playPass();
      } else {
        playCrave();
      }

      const exitTargetX = direction === 'left' ? -420 : 420;
      const exitTargetDeg = direction === 'left' ? -14 : 14;

      const animateFlyOut = async () => {
        if (triggeredByButtonOrKey) {
          const currentRot = rotate.get();
          forcedFlyRotate.set(currentRot);
          await Promise.all([
            animate(x, exitTargetX, { duration: 0.22, ease: 'easeOut' }),
            animate(forcedFlyRotate, exitTargetDeg, { duration: 0.22, ease: 'easeOut' }),
          ]);
        } else {
          await animate(x, exitTargetX, { duration: 0.22, ease: 'easeOut' });
        }
      };

      const resetCardMotion = () => {
        forcedFlyRotate.set(NaN);
        x.set(0);
      };

      if (isOnlineGroup && roomCode) {
        setIsSubmitting(true);
        const nextProgress = currentIndex + 1;
        const isComplete = nextProgress >= cards.length;

        try {
          await animateFlyOut();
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
          resetCardMotion();
          setIsSubmitting(false);
          setIsAnimatingOut(false);
          swipeLockRef.current = false;
          if (isComplete) {
            setWaitingForResults(true);
          }
        } catch (err) {
          forcedFlyRotate.set(NaN);
          await animate(x, 0, { type: 'spring', stiffness: 420, damping: 28 });
          setIsSubmitting(false);
          setIsAnimatingOut(false);
          swipeLockRef.current = false;
          showToast(`Could not save your swipe: ${formatFriendlyError(err, 'room')}`);
        }
        return;
      }

      // Offline Solo or Pass-the-Phone swipe
      await animateFlyOut();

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
      resetCardMotion();
      setIsAnimatingOut(false);
      swipeLockRef.current = false;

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
      reportingSpot,
      currentCard,
      activeMemberId,
      isOnlineGroup,
      roomCode,
      currentIndex,
      cards,
      x,
      rotate,
      forcedFlyRotate,
      votesBySpot,
      memberProgress,
      activeMemberIndex,
      sessionMemberIds,
      onMatchFound,
      showToast,
    ]
  );

  // Laptop / Desktop keyboard navigation: ArrowLeft / A = Pass, ArrowRight / D = Crave
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || shouldIgnoreGlobalKey(e)) return;
      if (showPassHandoff) {
        if (e.key === 'Enter') {
          e.preventDefault();
          playTap();
          setShowPassHandoff(false);
        }
        return;
      }
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        void commitSwipe('left', true);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        void commitSwipe('right', true);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [commitSwipe, showPassHandoff]);

  const handleDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (swipeLockRef.current || isSubmitting || waitingForResults || isAnimatingOut) return;

    const offsetX = info.offset.x;
    const velocityX = info.velocity.x;

    let direction: SwipeDirection | null = null;
    if (Math.abs(offsetX) >= SWIPE_DISTANCE_THRESHOLD) {
      direction = offsetX > 0 ? 'right' : 'left';
    } else if (Math.abs(velocityX) >= SWIPE_VELOCITY_THRESHOLD) {
      direction = velocityX > 0 ? 'right' : 'left';
    }

    if (!direction) {
      thresholdCrossedRef.current = false;
      void animate(x, 0, { type: 'spring', stiffness: 420, damping: 28 });
      return;
    }

    void commitSwipe(direction, false);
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
  const progressPercent = Math.min(100, Math.round((currentProgressDisplay / cards.length) * 100));

  const nextIsDimsum = nextCard?.cuisineType.some((c) => c.toLowerCase().includes('dimsum'));
  const nextCardTopBg = nextIsDimsum ? '#A9F3D0' : '#FFD84D';

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-3.5 sm:gap-4 px-5 md:px-6 pt-[max(24px,env(safe-area-inset-top))] md:pt-7 pb-[max(24px,env(safe-area-inset-bottom))] md:pb-7 relative">
      {/* 1. Top Bar */}
      <div className="flex items-center justify-between gap-2 shrink-0">
        <TiniderBackButton onClick={onBack} />
        <div className="flex items-center gap-2 min-w-0">
          <SfxMuteToggleButton compact className="md:hidden" />
          <TiniderContextPill
            label={
              isGroup
                ? `Group · Room ${roomCode ?? '4271'}`
                : `Solo · ${gate} · ${budget}`
            }
          />
        </div>
      </div>

      {/* 2. Mode Header + Thin Neo-Brutalist Progress Bar */}
      {isGroup ? (
        <div className="space-y-2 shrink-0">
          <div className="text-center">
            <h1 className="text-[22px] font-black text-[#382F27] leading-tight">
              {isOnlineGroup
                ? `Your swipes · ${currentProgressDisplay}/${cards.length}`
                : `${getMemberLabel(sessionMemberIds, activeMemberIndex)} · ${currentProgressDisplay}/${cards.length}`}
            </h1>
            <p className="mt-0.5 text-[14px] text-[#796D61]">
              Take turns swiping the same food spots.
            </p>
          </div>
          <div className="h-[8px] w-full rounded-full bg-[#FFFFFF] border-2 border-[#382F27] overflow-hidden">
            <div
              style={{ width: `${progressPercent}%` }}
              className="h-full bg-[#FFD84D] transition-all duration-200"
            />
          </div>
        </div>
      ) : (
        <div className="space-y-2 shrink-0">
          <div className="flex items-center justify-between">
            <h1 className="text-[28px] sm:text-[30px] font-black text-[#382F27] leading-none">
              Cravings
            </h1>
            <span className="text-[18px] sm:text-[19px] font-black text-[#382F27]">
              {currentProgressDisplay}/{cards.length}
            </span>
          </div>
          <div className="h-[8px] w-full rounded-full bg-[#FFFFFF] border-2 border-[#382F27] overflow-hidden">
            <div
              style={{ width: `${progressPercent}%` }}
              className="h-full bg-[#FFD84D] transition-all duration-200"
            />
          </div>
        </div>
      )}

      {/* 3. Card Stack Container */}
      <div ref={cardContainerRef} className="flex-1 min-h-0 flex flex-col relative pb-1.5">
        {/* Upcoming Next Card Peeking Behind */}
        {nextCard && (
          <div
            aria-hidden="true"
            style={{ backgroundColor: nextCardTopBg }}
            className="absolute inset-0 rounded-[34px] border-[4px] border-[#382F27] shadow-[0_6px_0_#382F27] flex flex-col overflow-hidden scale-[0.96] translate-y-2.5 opacity-90 pointer-events-none"
          >
            <div className="flex-1 min-h-[210px] w-full overflow-hidden rounded-t-[30px]">
              <FoodImagePlaceholder spot={nextCard} />
            </div>
            <div className="w-full px-5 py-4 bg-[#FFF8E9] rounded-b-[30px] flex flex-col gap-2">
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-[22px] sm:text-[25px] leading-snug font-black text-[#382F27] truncate">
                  {nextCard.name.replace(' (Juaning)', '')}
                </h3>
                <span className="text-[21px] sm:text-[23px] leading-snug font-black text-[#382F27] shrink-0">
                  ₱{nextCard.priceRangePhp.averageMeal}
                </span>
              </div>
              <p className="text-[15px] leading-snug text-[#796D61] truncate">
                {nextCard.popularItems[0] ?? nextCard.cuisineType.join(', ')}
              </p>
              <div className="flex flex-wrap gap-2">
                <TiniderChip label={`${nextCard.walkingTimeMinutes} min walk`} />
                <TiniderChip label={`Near ${gate}`} />
              </div>
            </div>
          </div>
        )}

        {/* Active Draggable Swipe Card */}
        <motion.div
          key={`${activeMemberId}_${currentCard.id}`}
          drag={isSubmitting || isAnimatingOut || showPassHandoff || reportingSpot !== null ? false : 'x'}
          dragElastic={0.9}
          onDragEnd={handleDragEnd}
          style={{
            x,
            rotate,
            touchAction: 'pan-y',
            backgroundColor: cardTopBg,
          }}
          className="relative z-10 flex-1 min-h-0 w-full rounded-[34px] border-[4px] border-[#382F27] shadow-[0_8px_0_#382F27] flex flex-col overflow-hidden cursor-grab active:cursor-grabbing"
        >
          {/* CRAVE & PASS Drag Stamps */}
          <motion.div
            aria-hidden="true"
            style={{
              opacity: craveStampOpacity,
              scale: craveStampScale,
              rotate: -12,
            }}
            className="pointer-events-none absolute top-5 left-5 z-20 px-4 py-1.5 rounded-[12px] bg-[#A9F3D0] border-[3px] border-[#382F27] shadow-[0_3px_0_#382F27] text-[22px] font-black tracking-wider text-[#382F27]"
          >
            CRAVE
          </motion.div>

          <motion.div
            aria-hidden="true"
            style={{
              opacity: passStampOpacity,
              scale: passStampScale,
              rotate: 12,
            }}
            className="pointer-events-none absolute top-5 right-5 z-20 px-4 py-1.5 rounded-[12px] bg-[#F3CACA] border-[3px] border-[#382F27] shadow-[0_3px_0_#382F27] text-[22px] font-black tracking-wider text-[#382F27]"
          >
            PASS
          </motion.div>

          <div className="flex-1 min-h-[210px] w-full overflow-hidden rounded-t-[30px] relative">
            <FoodImagePlaceholder spot={currentCard} />
          </div>

          <div className="w-full px-5 py-4 bg-[#FFF8E9] rounded-b-[30px] flex flex-col gap-2">
            <div className="flex items-start justify-between gap-2">
              <h2 className="text-[22px] sm:text-[25px] leading-snug font-black text-[#382F27] line-clamp-2">
                {displayCardName}
              </h2>
              <span className="text-[21px] sm:text-[23px] leading-snug font-black text-[#382F27] shrink-0">
                ₱{currentCard.priceRangePhp.averageMeal}
              </span>
            </div>

            <p className="text-[15px] leading-snug font-medium text-[#796D61] truncate">
              {currentCard.popularItems.length > 0
                ? currentCard.popularItems[0]
                : currentCard.cuisineType.join(', ')}
            </p>

            <div className="flex items-center justify-between gap-2 pt-0.5">
              <div className="flex flex-wrap gap-2">
                <TiniderChip label={`${currentCard.walkingTimeMinutes} min walk`} />
                <TiniderChip label={`Near ${gate}`} />
              </div>

              <button
                type="button"
                title="Report price or info update"
                aria-label="Report price or info update"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  playTap();
                  setReportingSpot(currentCard);
                }}
                className="w-[32px] h-[32px] shrink-0 rounded-full bg-[#FFFFFF] border-2 border-[#DFD3BE] hover:border-[#382F27] flex items-center justify-center text-[#796D61] hover:text-[#382F27] transition-colors cursor-pointer"
              >
                <Flag size={14} strokeWidth={2.5} />
              </button>
            </div>
          </div>
        </motion.div>
      </div>

      {/* 4. Decluttered Circular Action Controls */}
      <div className="grid grid-cols-2 gap-6 shrink-0">
        <button
          type="button"
          disabled={isSubmitting || isAnimatingOut || showPassHandoff}
          onClick={() => void commitSwipe('left', true)}
          className="flex flex-col items-center cursor-pointer disabled:opacity-60 group"
        >
          <span className="w-[68px] h-[68px] sm:w-[74px] sm:h-[74px] rounded-full bg-[#FFF8E9] border-[3px] border-[#382F27] shadow-[0_4px_0_#382F27] flex items-center justify-center text-[#382F27] transition-all group-hover:-translate-y-[1px] group-active:translate-y-[2px] group-active:shadow-[0_2px_0_#382F27]">
            <X size={32} strokeWidth={2.8} />
          </span>
          <span className="mt-2 text-[18px] sm:text-[19px] font-black text-[#382F27] leading-none">
            Pass
          </span>
          <span className="hidden md:inline-flex mt-1.5 px-2 py-0.5 rounded-[6px] bg-[#FFFFFF] border border-[#DFD3BE] text-[11px] font-extrabold text-[#796D61]">
            ← Key
          </span>
        </button>

        <button
          type="button"
          disabled={isSubmitting || isAnimatingOut || showPassHandoff}
          onClick={() => void commitSwipe('right', true)}
          className="flex flex-col items-center cursor-pointer disabled:opacity-60 group"
        >
          <span className="w-[68px] h-[68px] sm:w-[74px] sm:h-[74px] rounded-full bg-[#FFD84D] border-[3px] border-[#382F27] shadow-[0_4px_0_#382F27] flex items-center justify-center text-[#382F27] transition-all group-hover:-translate-y-[1px] group-active:translate-y-[2px] group-active:shadow-[0_2px_0_#382F27]">
            <Heart size={30} strokeWidth={2.7} />
          </span>
          <span className="mt-2 text-[18px] sm:text-[19px] font-black text-[#382F27] leading-none">
            Crave
          </span>
          <span className="hidden md:inline-flex mt-1.5 px-2 py-0.5 rounded-[6px] bg-[#FFFFFF] border border-[#DFD3BE] text-[11px] font-extrabold text-[#796D61]">
            → Key
          </span>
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

      {/* Student Report Price / Info Update Modal */}
      {reportingSpot && (
        <ReportUpdateModal
          spot={reportingSpot}
          gate={gate}
          onClose={() => setReportingSpot(null)}
        />
      )}
    </div>
  );
};

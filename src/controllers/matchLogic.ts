import type { FoodSpot, MatchResult, SwipeDirection } from '../types/tinider';

export interface BudgetBounds {
  min: number | null;
  max: number | null;
}

/**
 * Exact budget mapping from tinider-ref/lib/controllers/food_swipe_controller.dart
 */
export function getBudgetBounds(budget: string): BudgetBounds {
  switch (budget) {
    case 'Thrifty':
    case 'Tipid':
      return { min: null, max: 99 };
    case 'Regular':
      return { min: 100, max: 180 };
    case 'Special Treat':
    case "Deserve 'Ko To":
      return { min: 181, max: null };
    default:
      return { min: null, max: null };
  }
}

/**
 * Exact filtering logic from tinider-ref/lib/controllers/match_controller.dart
 * shuffleDeck defaults to false per FoodSwipeController.loadCards()
 */
export function filterFoodSpots(params: {
  allSpots: FoodSpot[];
  gate: string;
  budget: string;
  maxWalkMinutes?: number | null;
  shuffleDeck?: boolean;
}): FoodSpot[] {
  const { allSpots, gate, budget, maxWalkMinutes = null, shuffleDeck = false } = params;
  const { min: minBudgetPhp, max: maxBudgetPhp } = getBudgetBounds(budget);
  const gateKeyword = gate.trim().toLowerCase();

  const filtered = allSpots.filter((spot) => {
    if (maxBudgetPhp !== null && spot.priceRangePhp.averageMeal > maxBudgetPhp) {
      return false;
    }
    if (minBudgetPhp !== null && spot.priceRangePhp.averageMeal < minBudgetPhp) {
      return false;
    }
    if (maxWalkMinutes !== null && spot.walkingTimeMinutes > maxWalkMinutes) {
      return false;
    }
    if (gateKeyword.length > 0 && !spot.nearestGate.toLowerCase().includes(gateKeyword)) {
      return false;
    }
    return true;
  });

  if (shuffleDeck) {
    const copy = [...filtered];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  return filtered;
}

export type VotesBySpot = Record<string, Record<string, SwipeDirection>>;

/**
 * Exact deterministic scoring & tie-breakers from QuickMatchState.rankVotes:
 * Scoring: right = +1, superLike = +2, left = 0
 * Sort: totalScore DESC -> likeCount DESC -> walkingTimeMinutes ASC -> averageMeal ASC
 */
export function rankVotes(params: {
  spots: FoodSpot[];
  memberIds: string[];
  votesBySpot: VotesBySpot;
}): MatchResult[] {
  const { spots, memberIds, votesBySpot } = params;
  const results: MatchResult[] = [];

  for (const spot of spots) {
    const votes = votesBySpot[spot.id] ?? {};
    let score = 0;
    const likedBy: string[] = [];

    for (const memberId of memberIds) {
      const direction = votes[memberId];
      if (direction === 'right') {
        score += 1;
        likedBy.push(memberId);
      } else if (direction === 'superLike') {
        score += 2;
        likedBy.push(memberId);
      }
    }

    results.push({
      spot,
      totalScore: score,
      likeCount: likedBy.length,
      likedByMemberIds: likedBy,
      isUnanimous: memberIds.length > 0 && likedBy.length === memberIds.length,
    });
  }

  results.sort((a, b) => {
    if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
    if (b.likeCount !== a.likeCount) return b.likeCount - a.likeCount;
    if (a.spot.walkingTimeMinutes !== b.spot.walkingTimeMinutes) {
      return a.spot.walkingTimeMinutes - b.spot.walkingTimeMinutes;
    }
    return a.spot.priceRangePhp.averageMeal - b.spot.priceRangePhp.averageMeal;
  });

  return results;
}

/**
 * Resolves the winning spot, applying deterministic "Bahala Na" Auto-Pick
 * (rankedMatches[0].spot) if everyone passed on all cards (totalScore === 0).
 */
export function resolveWinningSpot(rankedMatches: MatchResult[]): FoodSpot | null {
  if (rankedMatches.length === 0) return null;
  return rankedMatches[0].spot;
}

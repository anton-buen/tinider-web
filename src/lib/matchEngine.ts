import type { FoodSpot, MatchResult, SwipeDirection } from '../types/tinider';

export const MAX_SESSION_DECK = 16;
const TARGET_STOREFRONT_CARDS = 10;

export interface BudgetBounds {
  min: number | null;
  max: number | null;
}

/**
 * 32-bit FNV-1a string hash for deterministic Online Group Room seeding.
 */
export function fnv1aHash(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/**
 * Deterministic Mulberry32 PRNG returning floats in [0, 1).
 */
export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffleWithRng<T>(items: readonly T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Menu-range overlap budget matcher:
 * Evaluates priceRangePhp.min, priceRangePhp.max, and averageMeal so stalls whose
 * menu spans multiple student budgets aren't artificially excluded into 0-spot dead ends.
 */
export function matchesBudgetTier(spot: FoodSpot, budget: string): boolean {
  const { min, max, averageMeal } = spot.priceRangePhp;

  switch (budget) {
    case 'Thrifty':
    case 'Tipid':
      return min <= 99 || averageMeal <= 99;

    case 'Regular':
      return (min <= 180 && max >= 100) || (averageMeal >= 100 && averageMeal <= 180);

    case 'Special Treat':
    case "Deserve 'Ko To":
      return max >= 181 || averageMeal >= 181;

    case 'Any':
    case 'All':
    default:
      return true;
  }
}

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
    case 'Any':
    case 'All':
    default:
      return { min: null, max: null };
  }
}

/**
 * Filters all matching food spots by nearest gate and smart menu-range budget overlap.
 */
export function filterFoodSpots(params: {
  allSpots: FoodSpot[];
  gate: string;
  budget: string;
  maxWalkMinutes?: number | null;
  shuffleDeck?: boolean;
}): FoodSpot[] {
  const { allSpots, gate, budget, maxWalkMinutes = null, shuffleDeck = false } = params;
  const gateKeyword = gate.trim().toLowerCase();

  const filtered = allSpots.filter((spot) => {
    if (!matchesBudgetTier(spot, budget)) {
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
    return shuffleWithRng(filtered, Math.random);
  }

  return filtered;
}

function isCuratedStorefrontSpot(spot: FoodSpot): boolean {
  return Boolean(spot.imageUrl && spot.imageUrl.startsWith('/images/foodspots/'));
}

function normalizeSpotNameKey(name: string): string {
  return name.trim().toLowerCase().replace(/[^a-z0-9]+/g, ' ');
}

/**
 * Selects up to `limit` spots from `pool`, prioritizing unique `imageUrl` and unique normalized
 * stall names so a single 16-card round never repeats the same photo or duplicate branch name
 * unless no other candidates exist.
 */
function takeUniqueVisualSpots(
  pool: readonly FoodSpot[],
  limit: number,
  usedImages: Set<string>,
  usedNames: Set<string>,
  allowBackfill = false
): FoodSpot[] {
  if (limit <= 0 || pool.length === 0) return [];

  const picked: FoodSpot[] = [];
  const deferred: FoodSpot[] = [];

  for (const spot of pool) {
    if (picked.length >= limit) break;
    const imgKey = spot.imageUrl ?? `placeholder:${spot.id}`;
    const nameKey = normalizeSpotNameKey(spot.name);

    if (!usedImages.has(imgKey) && !usedNames.has(nameKey)) {
      usedImages.add(imgKey);
      usedNames.add(nameKey);
      picked.push(spot);
    } else {
      deferred.push(spot);
    }
  }

  if (allowBackfill && picked.length < limit) {
    for (const spot of deferred) {
      if (picked.length >= limit) break;
      picked.push(spot);
    }
  }

  return picked;
}

/**
 * Builds a capped 16-card session deck:
 * - Prioritizes real stall photos (/images/foodspots/*, up to 10) blended with varied catalog spots.
 * - Deduplicates `imageUrl` and branch names across the 16-card draw so photos don't repeat in a round.
 * - Online Group Rooms pass `seed = roomCode` (FNV-1a + Mulberry32) so all 2-8 players get the exact same 16-card deck & order.
 * - Solo & Offline Pass-the-Phone shuffle freshly per session.
 */
export function buildSessionDeck(params: {
  allSpots: FoodSpot[];
  gate: string;
  budget: string;
  maxDeckSize?: number;
  seed?: string | null;
}): FoodSpot[] {
  const { allSpots, gate, budget, maxDeckSize = MAX_SESSION_DECK, seed = null } = params;

  // Sort by ID before seeded PRNG operations so every room member starts from identical order
  const matching = filterFoodSpots({ allSpots, gate, budget, shuffleDeck: false }).sort((a, b) =>
    a.id.localeCompare(b.id)
  );

  const rng = seed ? mulberry32(fnv1aHash(seed)) : Math.random;

  if (matching.length <= maxDeckSize) {
    return shuffleWithRng(matching, rng);
  }

  const storefrontPool = shuffleWithRng(matching.filter(isCuratedStorefrontSpot), rng);
  const discoveryPool = shuffleWithRng(
    matching.filter((spot) => !isCuratedStorefrontSpot(spot)),
    rng
  );

  const usedImages = new Set<string>();
  const usedNames = new Set<string>();

  const targetStorefrontCount = Math.min(TARGET_STOREFRONT_CARDS, maxDeckSize, storefrontPool.length);
  const chosenStorefront = takeUniqueVisualSpots(
    storefrontPool,
    targetStorefrontCount,
    usedImages,
    usedNames,
    false
  );

  const remainingAfterStorefront = maxDeckSize - chosenStorefront.length;
  const chosenDiscovery = takeUniqueVisualSpots(
    discoveryPool,
    remainingAfterStorefront,
    usedImages,
    usedNames,
    false
  );

  const combined = [...chosenStorefront, ...chosenDiscovery];

  // Pass 2: Still unique by image/name from any remaining storefront or discovery spots
  if (combined.length < maxDeckSize) {
    const alreadyChosenIds = new Set(combined.map((s) => s.id));
    const leftoverUniquePool = [...storefrontPool, ...discoveryPool].filter(
      (s) => !alreadyChosenIds.has(s.id)
    );
    combined.push(
      ...takeUniqueVisualSpots(
        leftoverUniquePool,
        maxDeckSize - combined.length,
        usedImages,
        usedNames,
        true
      )
    );
  }

  return shuffleWithRng(combined.slice(0, maxDeckSize), rng);
}

export type VotesBySpot = Record<string, Record<string, SwipeDirection>>;

/**
 * Exact deterministic scoring & tie-breakers:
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

export interface PriceRange {
  min: number;
  max: number;
  averageMeal: number;
}

export interface FoodSpot {
  id: string;
  name: string;
  streetAddress: string;
  nearestGate: string;
  walkingTimeMinutes: number;
  cuisineType: string[];
  priceRangePhp: PriceRange;
  popularItems: string[];
  operatingHours: string;
  tags: string[];
  imageUrl?: string | null;
  latitude?: number | null;
  longitude?: number | null;
}

export type SwipeDirection = 'left' | 'right' | 'superLike';

export interface MatchResult {
  spot: FoodSpot;
  totalScore: number;
  likeCount: number;
  likedByMemberIds: string[];
  isUnanimous: boolean;
}

export interface SavedSpotRecord {
  spotId: string;
  name: string;
  gate: string;
  streetAddress: string;
  walkingTimeMinutes: number;
  averageMealPhp: number;
  operatingHours: string;
  note: string;
  visited: boolean;
  updatedAt?: string;
}

export interface GroupSession {
  roomCode: string;
  gate: string;
  budget: string;
  memberId: string;
}

export interface GroupRoomState {
  expectedPlayers: number;
  joinedPlayers: number;
  status: string;
}

export type GateOption = 'Dapitan' | 'P. Noval' | 'Lacson' | 'España';
export type BudgetOption = 'Tipid' | 'Regular' | "Deserve 'Ko To" | 'Any';
export type ModeOption = 'Solo' | 'Group';

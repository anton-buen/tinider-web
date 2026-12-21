import bundledDataset from '../data/food_dataset.json';
import { supabase } from '../lib/supabase';
import type { FoodSpot } from '../types/tinider';
import { resolveFoodSpotImageUrl } from '../utils/foodImageLookup';
import { withTimeout } from '../utils/network';
import { SPOT_COORDINATES } from '../utils/ustCoordinates';

export const FOOD_SPOTS_CACHE_KEY = 'tinider_food_spots_cache_v1';

interface SupabaseFoodSpotRow {
  id: string;
  name: string;
  street_address: string;
  nearest_gate: string;
  walking_time_minutes: number;
  cuisine_type: string[] | null;
  price_min: number;
  price_max: number;
  average_meal: number;
  popular_items: string[] | null;
  operating_hours: string;
  tags: string[] | null;
  image_url: string | null;
  latitude: number | null;
  longitude: number | null;
  is_active?: boolean;
  updated_at?: string;
}

interface BundledFoodSpotRaw {
  id: string;
  name: string;
  street_address: string;
  nearest_gate: string;
  walking_time_minutes: number;
  cuisine_type: string[];
  price_range_php: {
    min: number;
    max: number;
    average_meal: number;
  };
  popular_items: string[];
  operating_hours: string;
  tags: string[];
}

function toStringArray(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map((item) => String(item));
  }
  return [];
}

function enrichSpot(spot: FoodSpot): FoodSpot {
  const fallbackCoords = SPOT_COORDINATES[spot.id.toUpperCase()];
  const hasValidLat = typeof spot.latitude === 'number' && Number.isFinite(spot.latitude);
  const hasValidLng = typeof spot.longitude === 'number' && Number.isFinite(spot.longitude);

  return {
    ...spot,
    imageUrl: resolveFoodSpotImageUrl(spot.id, spot.imageUrl),
    latitude: hasValidLat ? spot.latitude : (fallbackCoords?.lat ?? null),
    longitude: hasValidLng ? spot.longitude : (fallbackCoords?.lng ?? null),
  };
}

function deduplicateSpots(spots: FoodSpot[]): FoodSpot[] {
  const unique = new Map<string, FoodSpot>();
  for (const spot of spots) {
    if (!unique.has(spot.id)) {
      unique.set(spot.id, enrichSpot(spot));
    }
  }
  return Array.from(unique.values());
}

function mapSupabaseRow(row: SupabaseFoodSpotRow): FoodSpot {
  return enrichSpot({
    id: String(row.id),
    name: String(row.name),
    streetAddress: String(row.street_address ?? ''),
    nearestGate: String(row.nearest_gate ?? ''),
    walkingTimeMinutes: Number(row.walking_time_minutes ?? 0),
    cuisineType: toStringArray(row.cuisine_type),
    priceRangePhp: {
      min: Number(row.price_min ?? 0),
      max: Number(row.price_max ?? 0),
      averageMeal: Number(row.average_meal ?? 0),
    },
    popularItems: toStringArray(row.popular_items),
    operatingHours: String(row.operating_hours ?? ''),
    tags: toStringArray(row.tags),
    imageUrl: row.image_url,
    latitude: row.latitude !== null && row.latitude !== undefined ? Number(row.latitude) : null,
    longitude: row.longitude !== null && row.longitude !== undefined ? Number(row.longitude) : null,
  });
}

export function loadBundledFoodSpots(): FoodSpot[] {
  const rawList = (bundledDataset as { food_spots: BundledFoodSpotRaw[] }).food_spots ?? [];
  const mapped: FoodSpot[] = rawList.map((item) => ({
    id: item.id,
    name: item.name,
    streetAddress: item.street_address,
    nearestGate: item.nearest_gate,
    walkingTimeMinutes: Number(item.walking_time_minutes),
    cuisineType: toStringArray(item.cuisine_type),
    priceRangePhp: {
      min: Number(item.price_range_php.min),
      max: Number(item.price_range_php.max),
      averageMeal: Number(item.price_range_php.average_meal),
    },
    popularItems: toStringArray(item.popular_items),
    operatingHours: item.operating_hours,
    tags: toStringArray(item.tags),
    imageUrl: resolveFoodSpotImageUrl(item.id),
    latitude: SPOT_COORDINATES[item.id.toUpperCase()]?.lat ?? null,
    longitude: SPOT_COORDINATES[item.id.toUpperCase()]?.lng ?? null,
  }));
  return deduplicateSpots(mapped);
}

function readLocalCache(): FoodSpot[] | null {
  try {
    const raw = localStorage.getItem(FOOD_SPOTS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed) || parsed.length === 0) return null;
    const valid = parsed.filter(
      (item): item is FoodSpot =>
        Boolean(item && typeof item === 'object' && 'id' in item && 'name' in item && 'priceRangePhp' in item)
    );
    return valid.length > 0 ? deduplicateSpots(valid) : null;
  } catch {
    return null;
  }
}

function writeLocalCache(spots: FoodSpot[]): void {
  try {
    localStorage.setItem(FOOD_SPOTS_CACHE_KEY, JSON.stringify(spots));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export interface FoodSpotsLoadResult {
  spots: FoodSpot[];
  source: 'supabase' | 'cache' | 'bundled';
}

/**
 * 3-Tier Offline-Resilient FoodSpot Repository:
 * 1. Supabase `public.food_spots` (`is_active = true`, 8s timeout) -> caches to localStorage if > 0 rows
 * 2. `localStorage` (`tinider_food_spots_cache_v1`) if offline, timed out, or DB unseeded (0 rows)
 * 3. Bundled `src/data/food_dataset.json` emergency fallback
 */
export async function fetchFoodSpots(): Promise<FoodSpotsLoadResult> {
  const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine;

  if (supabase && isOnline) {
    try {
      const { data, error } = await withTimeout(
        supabase
          .from('food_spots')
          .select(
            'id, name, street_address, nearest_gate, walking_time_minutes, cuisine_type, price_min, price_max, average_meal, popular_items, operating_hours, tags, image_url, latitude, longitude, is_active, updated_at'
          )
          .eq('is_active', true)
          .order('id', { ascending: true })
      );

      if (!error && Array.isArray(data) && data.length > 0) {
        const spots = deduplicateSpots((data as SupabaseFoodSpotRow[]).map(mapSupabaseRow));
        writeLocalCache(spots);
        return { spots, source: 'supabase' };
      }
    } catch {
      // Fall through to Tier 2 cache on timeout or network failure
    }
  }

  const cached = readLocalCache();
  if (cached && cached.length > 0) {
    return { spots: cached, source: 'cache' };
  }

  return { spots: loadBundledFoodSpots(), source: 'bundled' };
}

import bundledDataset from '../data/food_dataset.json';
import { supabase } from '../lib/supabase';
import type { FoodSpot } from '../types/tinider';
import { resolveFoodSpotImageUrl } from '../utils/foodImageLookup';
import { withTimeout } from '../utils/network';
import { SPOT_COORDINATES } from '../utils/ustCoordinates';

export const FOOD_SPOTS_CACHE_KEY = 'tinider_food_spots_cache_v3';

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
  image_url?: string | null;
}

const BUNDLED_SPOTS_RAW =
  (bundledDataset as { food_spots: BundledFoodSpotRaw[] }).food_spots ?? [];

const BUNDLED_BY_ID: Record<string, BundledFoodSpotRaw> = {};
const BUNDLED_IMAGE_BY_ID: Record<string, string> = {};
for (const item of BUNDLED_SPOTS_RAW) {
  if (item.id) {
    const upper = item.id.toUpperCase();
    BUNDLED_BY_ID[upper] = item;
    if (item.image_url) {
      BUNDLED_IMAGE_BY_ID[upper] = item.image_url;
    }
  }
}

const GENERIC_OSM_SUBTITLES = new Set([
  'Value Rice Meal',
  'House Specialty Meal',
  'Group Sharing Platter',
  'Silog Meal',
  'Iced Spanish Latte',
  'Signature Milk Tea',
]);

function toStringArray(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map((item) => String(item));
  }
  return [];
}

function enrichSpot(spot: FoodSpot): FoodSpot {
  const idUpper = spot.id.toUpperCase();
  const bundled = BUNDLED_BY_ID[idUpper];
  const fallbackCoords = SPOT_COORDINATES[idUpper];
  const hasValidLat = typeof spot.latitude === 'number' && Number.isFinite(spot.latitude);
  const hasValidLng = typeof spot.longitude === 'number' && Number.isFinite(spot.longitude);

  const isOsmSpot = /^UST-FS-(\d+)$/.test(idUpper) && Number(idUpper.slice(7)) >= 76;
  const resolvedLiveImage = resolveFoodSpotImageUrl(spot.id, spot.imageUrl);
  const bundledImage = BUNDLED_IMAGE_BY_ID[idUpper] ?? null;

  // For OSM spots whose live DB row is either unset or still pointing at an older /images/cuisines/*
  // category preview, prefer the latest aligned bundled mapping so fixes take effect immediately.
  const effectiveImageUrl =
    isOsmSpot && bundledImage && (!resolvedLiveImage || resolvedLiveImage.startsWith('/images/cuisines/'))
      ? bundledImage
      : (resolvedLiveImage ?? bundledImage ?? null);

  const effectivePopularItems =
    isOsmSpot &&
    bundled?.popular_items?.length &&
    (spot.popularItems.length === 0 || GENERIC_OSM_SUBTITLES.has(spot.popularItems[0]))
      ? bundled.popular_items
      : spot.popularItems;

  const effectiveName =
    idUpper === 'UST-FS-134' && spot.name.includes(';') && bundled?.name
      ? bundled.name
      : spot.name;

  return {
    ...spot,
    name: effectiveName,
    popularItems: effectivePopularItems,
    imageUrl: effectiveImageUrl,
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
  const mapped: FoodSpot[] = BUNDLED_SPOTS_RAW.map((item) => ({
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
    imageUrl: resolveFoodSpotImageUrl(item.id, item.image_url),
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
    localStorage.setItem('tinider_food_spots_cache_v1', JSON.stringify(spots));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function getInstantCachedFoodSpots(): FoodSpot[] | null {
  return readLocalCache();
}

export interface FoodSpotsLoadResult {
  spots: FoodSpot[];
  source: 'supabase' | 'cache' | 'bundled';
}

async function fetchActiveSupabaseSpots(): Promise<FoodSpot[] | null> {
  const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine;
  if (!supabase || !isOnline) return null;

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
      return spots;
    }
  } catch {
    // Fall through on timeout/offline
  }
  return null;
}

export function revalidateFoodSpotsInBackground(): void {
  void fetchActiveSupabaseSpots();
}

export async function fetchFoodSpots(): Promise<FoodSpotsLoadResult> {
  const liveSpots = await fetchActiveSupabaseSpots();
  if (liveSpots && liveSpots.length > 0) {
    return { spots: liveSpots, source: 'supabase' };
  }

  const cached = readLocalCache();
  if (cached && cached.length > 0) {
    return { spots: cached, source: 'cache' };
  }

  return { spots: loadBundledFoodSpots(), source: 'bundled' };
}

import { ensureSignedIn, requireSupabaseClient } from '../lib/supabase';
import { resolveFoodSpotImageUrl } from '../utils/foodImageLookup';
import { withTimeout } from '../utils/network';
import { FOOD_SPOTS_CACHE_KEY } from './foodSpotRepo';

export const ADMIN_PASSCODE_SESSION_KEY = 'tinider_admin_passcode_v1';

export type SubmissionType = 'new_stall' | 'price_update' | 'info_update' | 'closed_report';

export interface SpotSubmissionRecord {
  id: string;
  submission_type: SubmissionType;
  target_spot_id: string | null;
  stall_name: string;
  nearest_gate: string;
  street_address: string | null;
  walking_time_minutes: number | null;
  proposed_price_php: number | null;
  popular_item: string | null;
  operating_hours: string | null;
  cuisine_tags: string[] | null;
  details_note: string | null;
  latitude: number | null;
  longitude: number | null;
  status: string;
  submitted_by?: string | null;
  created_at?: string;
  reviewed_at?: string | null;
}

export interface AdminFoodSpotRow {
  id: string;
  name: string;
  street_address: string;
  nearest_gate: string;
  walking_time_minutes: number;
  cuisine_type: string[];
  price_min: number;
  price_max: number;
  average_meal: number;
  popular_items: string[];
  operating_hours: string;
  tags: string[];
  image_url: string | null;
  latitude: number | null;
  longitude: number | null;
  is_active: boolean;
  updated_at?: string;
}

export function getSavedAdminPasscode(): string {
  try {
    return sessionStorage.getItem(ADMIN_PASSCODE_SESSION_KEY) ?? '';
  } catch {
    return '';
  }
}

export function setSavedAdminPasscode(passcode: string): void {
  try {
    sessionStorage.setItem(ADMIN_PASSCODE_SESSION_KEY, passcode);
  } catch {
    // Ignore sessionStorage restrictions
  }
}

export function clearSavedAdminPasscode(): void {
  try {
    sessionStorage.removeItem(ADMIN_PASSCODE_SESSION_KEY);
  } catch {
    // Ignore
  }
}

export function invalidateLocalFoodSpotsCache(): void {
  try {
    localStorage.removeItem(FOOD_SPOTS_CACHE_KEY);
  } catch {
    // Ignore
  }
}

export async function submitSpotFeedback(params: {
  submissionType: SubmissionType;
  stallName: string;
  nearestGate: string;
  streetAddress?: string | null;
  walkingTimeMinutes?: number | null;
  proposedPricePhp?: number | null;
  popularItem?: string | null;
  operatingHours?: string | null;
  cuisineTags?: string[] | null;
  detailsNote?: string | null;
  targetSpotId?: string | null;
  latitude?: number | null;
  longitude?: number | null;
}): Promise<void> {
  await ensureSignedIn();
  const client = requireSupabaseClient();

  const { error } = await withTimeout(
    client.rpc('submit_spot_feedback', {
      p_submission_type: params.submissionType,
      p_stall_name: params.stallName.trim(),
      p_nearest_gate: params.nearestGate.trim(),
      p_street_address: params.streetAddress?.trim() || null,
      p_walking_time_minutes: params.walkingTimeMinutes ?? null,
      p_proposed_price_php: params.proposedPricePhp ?? null,
      p_popular_item: params.popularItem?.trim() || null,
      p_operating_hours: params.operatingHours?.trim() || null,
      p_cuisine_tags:
        params.cuisineTags && params.cuisineTags.length > 0 ? params.cuisineTags : null,
      p_details_note: params.detailsNote?.trim() || null,
      p_target_spot_id: params.targetSpotId?.trim() || null,
      p_latitude: params.latitude ?? null,
      p_longitude: params.longitude ?? null,
    })
  );

  if (error) {
    throw error;
  }
}

export async function adminListSubmissions(
  passcode: string,
  status = 'pending'
): Promise<SpotSubmissionRecord[]> {
  const client = requireSupabaseClient();
  const { data, error } = await withTimeout(
    client.rpc('admin_list_submissions', {
      p_passcode: passcode,
      p_status: status,
    })
  );

  if (error) {
    throw error;
  }

  return ((data as SpotSubmissionRecord[]) ?? []).map((row) => ({
    ...row,
    walking_time_minutes:
      row.walking_time_minutes !== null && row.walking_time_minutes !== undefined
        ? Number(row.walking_time_minutes)
        : null,
    proposed_price_php:
      row.proposed_price_php !== null && row.proposed_price_php !== undefined
        ? Number(row.proposed_price_php)
        : null,
    latitude: row.latitude !== null && row.latitude !== undefined ? Number(row.latitude) : null,
    longitude: row.longitude !== null && row.longitude !== undefined ? Number(row.longitude) : null,
  }));
}

export async function adminListAllSpots(passcode: string): Promise<AdminFoodSpotRow[]> {
  const client = requireSupabaseClient();
  const { data, error } = await withTimeout(
    client.rpc('admin_list_all_spots', {
      p_passcode: passcode,
    })
  );

  if (error) {
    throw error;
  }

  return ((data as AdminFoodSpotRow[]) ?? []).map((row) => ({
    id: String(row.id),
    name: String(row.name ?? ''),
    street_address: String(row.street_address ?? ''),
    nearest_gate: String(row.nearest_gate ?? ''),
    walking_time_minutes: Number(row.walking_time_minutes ?? 3),
    cuisine_type: Array.isArray(row.cuisine_type) ? row.cuisine_type.map(String) : [],
    price_min: Number(row.price_min ?? 0),
    price_max: Number(row.price_max ?? 0),
    average_meal: Number(row.average_meal ?? 0),
    popular_items: Array.isArray(row.popular_items) ? row.popular_items.map(String) : [],
    operating_hours: String(row.operating_hours ?? ''),
    tags: Array.isArray(row.tags) ? row.tags.map(String) : [],
    image_url: row.image_url ?? resolveFoodSpotImageUrl(String(row.id)),
    latitude: row.latitude !== null && row.latitude !== undefined ? Number(row.latitude) : null,
    longitude: row.longitude !== null && row.longitude !== undefined ? Number(row.longitude) : null,
    is_active: row.is_active !== false,
    updated_at: row.updated_at,
  }));
}

export async function adminReviewSubmission(params: {
  passcode: string;
  submissionId: string;
  action: 'approve' | 'reject';
  spotId?: string | null;
  name?: string | null;
  nearestGate?: string | null;
  streetAddress?: string | null;
  walkingTimeMinutes?: number | null;
  averageMeal?: number | null;
  popularItem?: string | null;
  operatingHours?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  isActive?: boolean | null;
}): Promise<void> {
  const client = requireSupabaseClient();
  const { error } = await withTimeout(
    client.rpc('admin_review_submission', {
      p_passcode: params.passcode,
      p_submission_id: params.submissionId,
      p_action: params.action,
      p_spot_id: params.spotId?.trim() || null,
      p_name: params.name?.trim() || null,
      p_nearest_gate: params.nearestGate?.trim() || null,
      p_street_address: params.streetAddress?.trim() || null,
      p_walking_time_minutes: params.walkingTimeMinutes ?? null,
      p_average_meal: params.averageMeal ?? null,
      p_popular_item: params.popularItem?.trim() || null,
      p_operating_hours: params.operatingHours?.trim() || null,
      p_latitude: params.latitude ?? null,
      p_longitude: params.longitude ?? null,
      p_is_active: params.isActive ?? true,
    })
  );

  if (error) {
    throw error;
  }

  invalidateLocalFoodSpotsCache();
}

export async function adminUpsertFoodSpot(params: {
  passcode: string;
  spot: AdminFoodSpotRow;
}): Promise<void> {
  const { passcode, spot } = params;
  const client = requireSupabaseClient();

  const { error } = await withTimeout(
    client.rpc('admin_upsert_food_spot', {
      p_passcode: passcode,
      p_id: spot.id.trim(),
      p_name: spot.name.trim(),
      p_street_address: spot.street_address.trim(),
      p_nearest_gate: spot.nearest_gate.trim(),
      p_walking_time_minutes: Number(spot.walking_time_minutes),
      p_cuisine_type: spot.cuisine_type,
      p_price_min: Number(spot.price_min),
      p_price_max: Number(spot.price_max),
      p_average_meal: Number(spot.average_meal),
      p_popular_items: spot.popular_items,
      p_operating_hours: spot.operating_hours.trim(),
      p_tags: spot.tags,
      p_image_url: spot.image_url?.trim() || null,
      p_latitude: spot.latitude,
      p_longitude: spot.longitude,
      p_is_active: spot.is_active,
    })
  );

  if (error) {
    throw error;
  }

  invalidateLocalFoodSpotsCache();
}

export function generateDatasetJsonFromRows(rows: AdminFoodSpotRow[]): string {
  const activeRows = [...rows]
    .filter((r) => r.is_active !== false)
    .sort((a, b) => a.id.localeCompare(b.id));

  const payload = {
    dataset_info: {
      title: `UST Campus Perimeter Food Spots Dataset (${activeRows.length} Active)`,
      university: 'University of Santo Tomas (UST), Sampaloc, Manila',
      currency: 'PHP',
      last_updated: new Date().toISOString().slice(0, 7),
      total_entries: activeRows.length,
      gates_reference: {
        'Gate 1 & Gate 2':
          'España Boulevard (Main / Arch of the Centuries / The One Santo Tomas side)',
        'Gate 3': 'España Boulevard (Central / UST Hospital / Main Bldg side)',
        'Gate 5 & Gate 6': 'Governor Forbes / A.H. Lacson Avenue (UST Hospital / Carpark side)',
        'Gate 7 & Gate 8': 'P. Noval Street (Engineering / Architecture / Beato Angelico side)',
        'Gate 10 & Gate 11': 'Dapitan Street (TARC / Alfredo M. Velayo / Albertus Magnus side)',
        'Gate 14': 'Dapitan Street corner A.H. Lacson Avenue',
      },
    },
    food_spots: activeRows.map((r) => ({
      id: r.id,
      name: r.name,
      street_address: r.street_address,
      nearest_gate: r.nearest_gate,
      walking_time_minutes: r.walking_time_minutes,
      cuisine_type: r.cuisine_type,
      price_range_php: {
        min: r.price_min,
        max: r.price_max,
        average_meal: r.average_meal,
      },
      popular_items: r.popular_items,
      operating_hours: r.operating_hours,
      tags: r.tags,
    })),
  };

  return `${JSON.stringify(payload, null, 2)}\n`;
}

function escSql(val: string): string {
  return `'${val.replace(/'/g, "''")}'`;
}

function escSqlArray(arr: string[]): string {
  if (!arr || arr.length === 0) return `'{}'::text[]`;
  return `ARRAY[${arr.map(escSql).join(', ')}]::text[]`;
}

export function generateSeedSqlFromRows(rows: AdminFoodSpotRow[]): string {
  const sorted = [...rows].sort((a, b) => a.id.localeCompare(b.id));

  const values = sorted.map((r) => {
    const imgSql = r.image_url ? escSql(r.image_url) : 'NULL';
    const latSql = typeof r.latitude === 'number' && Number.isFinite(r.latitude) ? r.latitude.toFixed(6) : 'NULL';
    const lngSql = typeof r.longitude === 'number' && Number.isFinite(r.longitude) ? r.longitude.toFixed(6) : 'NULL';

    return (
      `  (\n` +
      `    ${escSql(r.id)},\n` +
      `    ${escSql(r.name)},\n` +
      `    ${escSql(r.street_address)},\n` +
      `    ${escSql(r.nearest_gate)},\n` +
      `    ${Number(r.walking_time_minutes)},\n` +
      `    ${escSqlArray(r.cuisine_type)},\n` +
      `    ${Number(r.price_min)},\n` +
      `    ${Number(r.price_max)},\n` +
      `    ${Number(r.average_meal)},\n` +
      `    ${escSqlArray(r.popular_items)},\n` +
      `    ${escSql(r.operating_hours)},\n` +
      `    ${escSqlArray(r.tags)},\n` +
      `    ${imgSql},\n` +
      `    ${latSql},\n` +
      `    ${lngSql},\n` +
      `    ${r.is_active !== false ? 'true' : 'false'},\n` +
      `    now()\n` +
      `  )`
    );
  });

  return `-- Idempotent Supabase seed script for Tinider UST Campus Perimeter Food Spots (${sorted.length} rows)
INSERT INTO public.food_spots (
  id,
  name,
  street_address,
  nearest_gate,
  walking_time_minutes,
  cuisine_type,
  price_min,
  price_max,
  average_meal,
  popular_items,
  operating_hours,
  tags,
  image_url,
  latitude,
  longitude,
  is_active,
  updated_at
)
VALUES
${values.join(',\n')}
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  street_address = EXCLUDED.street_address,
  nearest_gate = EXCLUDED.nearest_gate,
  walking_time_minutes = EXCLUDED.walking_time_minutes,
  cuisine_type = EXCLUDED.cuisine_type,
  price_min = EXCLUDED.price_min,
  price_max = EXCLUDED.price_max,
  average_meal = EXCLUDED.average_meal,
  popular_items = EXCLUDED.popular_items,
  operating_hours = EXCLUDED.operating_hours,
  tags = EXCLUDED.tags,
  image_url = EXCLUDED.image_url,
  latitude = EXCLUDED.latitude,
  longitude = EXCLUDED.longitude,
  is_active = EXCLUDED.is_active,
  updated_at = now();
`;
}

export function triggerTextDownload(filename: string, content: string, mimeType = 'text/plain'): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

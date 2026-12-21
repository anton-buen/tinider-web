import { ensureSignedIn, requireSupabaseClient } from '../lib/supabase';
import type { FoodSpot, SavedSpotRecord } from '../types/tinider';
import { withTimeout } from '../utils/network';

interface SupabaseSavedSpotRow {
  user_id: string;
  spot_id: string;
  name: string;
  gate: string;
  street_address: string;
  walking_time_minutes: number;
  average_meal_php: number;
  operating_hours: string;
  note: string | null;
  visited: boolean | null;
  updated_at: string;
}

function mapSavedSpotRow(row: SupabaseSavedSpotRow): SavedSpotRecord {
  return {
    spotId: String(row.spot_id ?? ''),
    name: String(row.name ?? 'Unknown Spot'),
    gate: String(row.gate ?? ''),
    streetAddress: String(row.street_address ?? ''),
    walkingTimeMinutes: Number(row.walking_time_minutes ?? 0),
    averageMealPhp: Number(row.average_meal_php ?? 0),
    operatingHours: String(row.operating_hours ?? ''),
    note: String(row.note ?? ''),
    visited: Boolean(row.visited ?? false),
    updatedAt: row.updated_at,
  };
}

export function cleanDisplaySpotName(name: string): string {
  return name.replace(/ \(.+\)$/, '');
}

export async function saveWalkcardSpot(params: { spot: FoodSpot; gate: string }): Promise<void> {
  const { spot, gate } = params;
  await ensureSignedIn();
  const client = requireSupabaseClient();

  const { error } = await withTimeout(
    client.rpc('save_walkcard_spot', {
      p_spot_id: spot.id,
      p_name: cleanDisplaySpotName(spot.name),
      p_gate: gate,
      p_street_address: spot.streetAddress,
      p_walking_time_minutes: spot.walkingTimeMinutes,
      p_average_meal_php: spot.priceRangePhp.averageMeal,
      p_operating_hours: spot.operatingHours,
    })
  );

  if (error) {
    throw error;
  }
}

export async function listSavedSpots(): Promise<SavedSpotRecord[]> {
  const uid = await ensureSignedIn();
  const client = requireSupabaseClient();

  const { data, error } = await withTimeout(
    client
      .from('saved_spots')
      .select(
        'user_id, spot_id, name, gate, street_address, walking_time_minutes, average_meal_php, operating_hours, note, visited, updated_at'
      )
      .eq('user_id', uid)
      .order('updated_at', { ascending: false })
  );

  if (error) {
    throw error;
  }

  return ((data as SupabaseSavedSpotRow[]) ?? []).map(mapSavedSpotRow);
}

export async function updateSavedSpot(params: {
  spotId: string;
  note?: string;
  visited?: boolean;
}): Promise<void> {
  const { spotId, note, visited } = params;
  if (note !== undefined && note.trim().length > 120) {
    throw new Error('Keep notes under 120 characters.');
  }

  const uid = await ensureSignedIn();
  const client = requireSupabaseClient();

  const updates: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };
  if (note !== undefined) {
    updates.note = note.trim();
  }
  if (visited !== undefined) {
    updates.visited = visited;
  }

  const { error } = await withTimeout(
    client.from('saved_spots').update(updates).eq('user_id', uid).eq('spot_id', spotId)
  );

  if (error) {
    throw error;
  }
}

export async function deleteSavedSpot(spotId: string): Promise<void> {
  const uid = await ensureSignedIn();
  const client = requireSupabaseClient();

  const { error } = await withTimeout(
    client.from('saved_spots').delete().eq('user_id', uid).eq('spot_id', spotId)
  );

  if (error) {
    throw error;
  }
}

export function subscribeSavedSpots(params: {
  onData: (records: SavedSpotRecord[]) => void;
  onError: (error: unknown) => void;
}): () => void {
  const { onData, onError } = params;
  let cancelled = false;
  let cleanupChannel: (() => void) | null = null;

  const refresh = async () => {
    try {
      const records = await listSavedSpots();
      if (!cancelled) {
        onData(records);
      }
    } catch (err) {
      if (!cancelled) {
        onError(err);
      }
    }
  };

  void (async () => {
    try {
      const uid = await ensureSignedIn();
      if (cancelled) return;

      await refresh();
      if (cancelled) return;

      const client = requireSupabaseClient();
      const channel = client
        .channel(`saved_spots_${uid}_${Date.now()}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'saved_spots',
            filter: `user_id=eq.${uid}`,
          },
          () => {
            void refresh();
          }
        )
        .subscribe();

      cleanupChannel = () => {
        void client.removeChannel(channel);
      };
    } catch (err) {
      if (!cancelled) {
        onError(err);
      }
    }
  })();

  return () => {
    cancelled = true;
    cleanupChannel?.();
  };
}

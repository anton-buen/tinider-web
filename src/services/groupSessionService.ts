import { rankVotes, resolveWinningSpot, type VotesBySpot } from '../controllers/matchLogic';
import { ensureSignedIn, requireSupabaseClient } from '../lib/supabase';
import type { FoodSpot, GroupRoomState, GroupSession, SwipeDirection } from '../types/tinider';
import { withTimeout } from '../utils/network';
import { loadBundledFoodSpots } from './foodSpotRepo';

export const MIN_PARTICIPANTS = 2;
export const MAX_PARTICIPANTS = 8;

interface GroupRoomRow {
  room_code: string;
  host_uid: string;
  member_uids: string[] | null;
  completed_member_uids: string[] | null;
  gate: string;
  budget: string;
  expected_players: number;
  status: string;
  result_spot_id: string | null;
  results: unknown;
}

interface RoomMemberRow {
  room_code: string;
  member_uid: string;
  progress: number;
  completed: boolean;
}

interface RoomVoteRow {
  room_code: string;
  member_uid: string;
  spot_id: string;
  direction: string;
}

function parseSessionRpcResponse(raw: unknown, fallbackRoomCode?: string): GroupSession {
  const payload = Array.isArray(raw) ? raw[0] : raw;
  if (!payload || typeof payload !== 'object') {
    throw new Error('Unexpected response from room server.');
  }
  const obj = payload as Record<string, unknown>;
  const roomCode = String(obj.roomCode ?? obj.room_code ?? fallbackRoomCode ?? '');
  const gate = String(obj.gate ?? '');
  const budget = String(obj.budget ?? '');
  const memberId = String(obj.memberId ?? obj.member_id ?? '');

  if (!roomCode || !memberId) {
    throw new Error('Room session details were incomplete.');
  }

  return { roomCode, gate, budget, memberId };
}

export function areAllExpectedMembersComplete(params: {
  expectedPlayers: number;
  completionStates: boolean[];
}): boolean {
  const { expectedPlayers, completionStates } = params;
  if (expectedPlayers < MIN_PARTICIPANTS || expectedPlayers > MAX_PARTICIPANTS) {
    return false;
  }
  return completionStates.length === expectedPlayers && completionStates.every(Boolean);
}

export async function createGroupRoom(params: {
  gate: string;
  budget: string;
  expectedPlayers: number;
}): Promise<GroupSession> {
  const { gate, budget, expectedPlayers } = params;
  if (expectedPlayers < MIN_PARTICIPANTS || expectedPlayers > MAX_PARTICIPANTS) {
    throw new Error(`Players must be between ${MIN_PARTICIPANTS} and ${MAX_PARTICIPANTS}.`);
  }

  await ensureSignedIn();
  const client = requireSupabaseClient();

  const { data, error } = await withTimeout(
    client.rpc('create_group_room', {
      p_gate: gate,
      p_budget: budget,
      p_expected_players: expectedPlayers,
    })
  );

  if (error) {
    throw error;
  }

  return parseSessionRpcResponse(data);
}

export async function joinGroupRoom(requestedCode: string): Promise<GroupSession> {
  const roomCode = requestedCode.trim();
  if (!/^\d{4}$/.test(roomCode)) {
    throw new Error('Room codes must contain four digits.');
  }

  await ensureSignedIn();
  const client = requireSupabaseClient();

  const { data, error } = await withTimeout(
    client.rpc('join_group_room', {
      p_room_code: roomCode,
    })
  );

  if (error) {
    throw error;
  }

  return parseSessionRpcResponse(data, roomCode);
}

export async function recordRoomSwipe(params: {
  roomCode: string;
  spotId: string;
  direction: SwipeDirection;
  progress: number;
  isComplete: boolean;
}): Promise<void> {
  const { roomCode, spotId, direction, progress, isComplete } = params;
  await ensureSignedIn();
  const client = requireSupabaseClient();

  const { error } = await withTimeout(
    client.rpc('record_room_swipe', {
      p_room_code: roomCode,
      p_spot_id: spotId,
      p_direction: direction,
      p_progress: progress,
      p_is_complete: isComplete,
    })
  );

  if (error) {
    throw error;
  }
}

export function subscribeGroupLobbyState(params: {
  roomCode: string;
  onState: (state: GroupRoomState) => void;
  onError: (error: unknown) => void;
}): () => void {
  const { roomCode, onState, onError } = params;
  let cancelled = false;
  let cleanupChannel: (() => void) | null = null;
  let pollInterval: ReturnType<typeof setInterval> | null = null;

  const fetchLobbyState = async () => {
    try {
      const client = requireSupabaseClient();
      const { data: roomData, error: roomError } = await withTimeout(
        client
          .from('group_rooms')
          .select('room_code, expected_players, member_uids, status')
          .eq('room_code', roomCode)
          .maybeSingle()
      );

      if (roomError) throw roomError;
      if (!roomData) {
        throw new Error(`Room ${roomCode} was not found.`);
      }

      const room = roomData as Pick<GroupRoomRow, 'expected_players' | 'member_uids' | 'status'>;
      const joinedPlayers = Array.isArray(room.member_uids) ? room.member_uids.length : 0;

      if (!cancelled) {
        onState({
          expectedPlayers: Number(room.expected_players),
          joinedPlayers,
          status: String(room.status),
        });
      }
    } catch (err) {
      if (!cancelled) {
        onError(err);
      }
    }
  };

  void (async () => {
    try {
      await ensureSignedIn();
      if (cancelled) return;

      await fetchLobbyState();
      if (cancelled) return;

      const client = requireSupabaseClient();
      const channel = client
        .channel(`lobby_${roomCode}_${Date.now()}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'group_rooms',
            filter: `room_code=eq.${roomCode}`,
          },
          () => {
            void fetchLobbyState();
          }
        )
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'room_members',
            filter: `room_code=eq.${roomCode}`,
          },
          () => {
            void fetchLobbyState();
          }
        )
        .subscribe();

      pollInterval = setInterval(() => {
        void fetchLobbyState();
      }, 2500);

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
    if (pollInterval) clearInterval(pollInterval);
    cleanupChannel?.();
  };
}

export function subscribeGroupResults(params: {
  roomCode: string;
  sessionDeck: FoodSpot[];
  onWinner: (spot: FoodSpot) => void;
  onError: (error: unknown) => void;
}): () => void {
  const { roomCode, sessionDeck, onWinner, onError } = params;
  let cancelled = false;
  let resolved = false;
  let evaluating = false;
  let cleanupChannel: (() => void) | null = null;
  let pollInterval: ReturnType<typeof setInterval> | null = null;

  const evaluateRoom = async () => {
    if (cancelled || resolved || evaluating || sessionDeck.length === 0) return;
    evaluating = true;

    try {
      const client = requireSupabaseClient();
      const { data: roomData, error: roomError } = await withTimeout(
        client
          .from('group_rooms')
          .select(
            'room_code, host_uid, member_uids, completed_member_uids, gate, budget, expected_players, status, result_spot_id, results'
          )
          .eq('room_code', roomCode)
          .maybeSingle()
      );

      if (roomError) throw roomError;
      if (!roomData) return;

      const room = roomData as GroupRoomRow;

      // 1. If room is already completed with a result_spot_id, resolve immediately
      if (room.status === 'completed' && room.result_spot_id) {
        const directWinner =
          sessionDeck.find((spot) => spot.id === room.result_spot_id) ??
          loadBundledFoodSpots().find((spot) => spot.id === room.result_spot_id) ??
          sessionDeck[0];
        if (directWinner && !cancelled && !resolved) {
          resolved = true;
          onWinner(directWinner);
        }
        return;
      }

      // 2. Otherwise check if all expected_players members are marked completed
      const { data: membersData, error: membersError } = await withTimeout(
        client
          .from('room_members')
          .select('room_code, member_uid, progress, completed')
          .eq('room_code', roomCode)
      );

      if (membersError) throw membersError;
      const members = (membersData as RoomMemberRow[]) ?? [];
      const expectedPlayers = Number(room.expected_players);
      const memberIds = members.map((m) => m.member_uid).sort();

      if (
        !areAllExpectedMembersComplete({
          expectedPlayers,
          completionStates: members.map((m) => Boolean(m.completed)),
        })
      ) {
        return;
      }

      // 3. Fetch room_votes, run rankVotes across sessionDeck, and call complete_group_room
      const { data: votesData, error: votesError } = await withTimeout(
        client
          .from('room_votes')
          .select('room_code, member_uid, spot_id, direction, updated_at')
          .eq('room_code', roomCode)
      );

      if (votesError) throw votesError;

      const votesBySpot: VotesBySpot = {};
      for (const vote of (votesData as RoomVoteRow[]) ?? []) {
        if (!memberIds.includes(vote.member_uid)) continue;
        if (vote.direction === 'left' || vote.direction === 'right' || vote.direction === 'superLike') {
          if (!votesBySpot[vote.spot_id]) {
            votesBySpot[vote.spot_id] = {};
          }
          votesBySpot[vote.spot_id][vote.member_uid] = vote.direction as SwipeDirection;
        }
      }

      const ranked = rankVotes({
        spots: sessionDeck,
        memberIds,
        votesBySpot,
      });

      const winningSpot = resolveWinningSpot(ranked);
      if (!winningSpot) return;

      const resultsPayload = ranked.map((match) => ({
        spotId: match.spot.id,
        totalScore: match.totalScore,
        likeCount: match.likeCount,
        likedByMemberIds: match.likedByMemberIds,
        isUnanimous: match.isUnanimous,
      }));

      try {
        await withTimeout(
          client.rpc('complete_group_room', {
            p_room_code: roomCode,
            p_result_spot_id: winningSpot.id,
            p_results: resultsPayload,
          })
        );
      } catch {
        // Another member may have completed the room simultaneously; safe to proceed
      }

      if (!cancelled && !resolved) {
        resolved = true;
        onWinner(winningSpot);
      }
    } catch (err) {
      if (!cancelled && !resolved) {
        onError(err);
      }
    } finally {
      evaluating = false;
    }
  };

  void (async () => {
    try {
      await ensureSignedIn();
      if (cancelled) return;

      await evaluateRoom();
      if (cancelled || resolved) return;

      const client = requireSupabaseClient();
      const channel = client
        .channel(`results_${roomCode}_${Date.now()}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'group_rooms',
            filter: `room_code=eq.${roomCode}`,
          },
          () => {
            void evaluateRoom();
          }
        )
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'room_members',
            filter: `room_code=eq.${roomCode}`,
          },
          () => {
            void evaluateRoom();
          }
        )
        .subscribe();

      pollInterval = setInterval(() => {
        void evaluateRoom();
      }, 2500);

      cleanupChannel = () => {
        void client.removeChannel(channel);
      };
    } catch (err) {
      if (!cancelled && !resolved) {
        onError(err);
      }
    }
  })();

  return () => {
    cancelled = true;
    if (pollInterval) clearInterval(pollInterval);
    cleanupChannel?.();
  };
}

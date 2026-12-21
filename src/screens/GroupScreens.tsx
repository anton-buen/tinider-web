import React, { useCallback, useEffect, useState } from 'react';
import { ArrowRight, Minus, Plus } from 'lucide-react';
import {
  SfxMuteToggleButton,
  TiniderBackButton,
  TiniderContextPill,
  TiniderPrimaryButton,
  TiniderSpinner,
} from '../components/TiniderWidgets';
import { useToast } from '../components/ToastProvider';
import { playTap } from '../lib/soundEffects';
import {
  createGroupRoom,
  joinGroupRoom,
  MAX_PARTICIPANTS,
  MIN_PARTICIPANTS,
  subscribeGroupLobbyState,
} from '../services/groupSessionService';
import type { GroupRoomState, GroupSession } from '../types/tinider';
import { shouldIgnoreGlobalKey } from '../utils/keyboard';
import { formatFriendlyError } from '../utils/network';

interface GroupChoiceScreenProps {
  gate: string;
  budget: string;
  onBack: () => void;
  onSelectOnline: () => void;
  onSelectOffline: () => void;
}

const GroupModeCard: React.FC<{
  title: string;
  subtitle: string;
  description: string;
  buttonText: string;
  needsInternet: boolean;
  onClick: () => void;
}> = ({ title, subtitle, description, buttonText, needsInternet, onClick }) => (
  <button
    type="button"
    onClick={() => {
      playTap();
      onClick();
    }}
    className="w-full text-left p-[22px] rounded-[26px] bg-[#FFFFFF] border-2 border-[#382F27] shadow-[0_6px_0_#382F27] transition-all hover:-translate-y-[1px] active:translate-y-[2px] active:shadow-[0_4px_0_#382F27] cursor-pointer"
  >
    <div className="flex items-start justify-between gap-3">
      <h2 className="text-[28px] leading-none font-black text-[#382F27] whitespace-pre-line">
        {title}
      </h2>
      <span
        className={`px-[10px] py-[7px] rounded-[20px] text-[12px] font-bold text-[#382F27] shrink-0 ${
          needsInternet ? 'border border-[#796D61]/40' : 'border-2 border-[#796D61]'
        }`}
      >
        {subtitle}
      </span>
    </div>
    <p className="mt-[14px] text-[16px] leading-[1.35] text-[#796D61]">{description}</p>
    <div className="mt-[16px] inline-flex items-center gap-2">
      <span className="text-[18px] font-black text-[#382F27]">{buttonText}</span>
      <span className="w-[32px] h-[32px] rounded-full bg-[#FFD84D] border-2 border-[#382F27] flex items-center justify-center text-[#382F27]">
        <ArrowRight size={18} strokeWidth={2.8} />
      </span>
    </div>
  </button>
);

export const GroupChoiceScreen: React.FC<GroupChoiceScreenProps> = ({
  gate,
  budget,
  onBack,
  onSelectOnline,
  onSelectOffline,
}) => {
  return (
    <div className="flex-1 min-h-0 flex flex-col px-5 md:px-6 pt-[max(24px,env(safe-area-inset-top))] md:pt-7 pb-[max(24px,env(safe-area-inset-bottom))] md:pb-7">
      <div className="flex items-center justify-between gap-2">
        <TiniderBackButton onClick={onBack} />
        <div className="flex items-center gap-2 min-w-0">
          <SfxMuteToggleButton compact className="md:hidden" />
          <TiniderContextPill label={`${gate} · ${budget}`} />
        </div>
      </div>

      <h1 className="mt-[26px] text-[40px] leading-none font-black text-[#382F27]">Group swipe</h1>
      <p className="mt-2 text-[19px] font-medium text-[#796D61]">How will you swipe?</p>

      <div className="mt-4 flex-1 min-h-0 overflow-y-auto no-scrollbar flex flex-col justify-center gap-[18px] pb-2 pt-1">
        <GroupModeCard
          title="Online"
          subtitle="Needs internet"
          description="Enter a 4-digit room code. Everyone swipes on their own phone."
          buttonText="Enter room code"
          needsInternet
          onClick={onSelectOnline}
        />
        <GroupModeCard
          title={'Pass the\nphone'}
          subtitle="Works offline"
          description="One phone only. Take turns swiping, then hand it to the next person."
          buttonText="Start passing"
          needsInternet={false}
          onClick={onSelectOffline}
        />
      </div>
    </div>
  );
};

export const PlayerCountButton: React.FC<{
  icon: 'minus' | 'plus';
  enabled: boolean;
  onClick: () => void;
}> = ({ icon, enabled, onClick }) => (
  <button
    type="button"
    disabled={!enabled}
    aria-label={icon === 'minus' ? 'Decrease players' : 'Increase players'}
    onClick={
      enabled
        ? () => {
            playTap();
            onClick();
          }
        : undefined
    }
    className={`w-[56px] h-[56px] rounded-full border-[3px] flex items-center justify-center transition-all ${
      enabled
        ? 'bg-[#FFF8E9] border-[#382F27] text-[#382F27] shadow-[0_3px_0_#382F27] hover:-translate-y-[1px] active:translate-y-[1px] active:shadow-[0_1px_0_#382F27] cursor-pointer'
        : 'bg-[#E8E0D2] border-[#796D61] text-[#796D61] cursor-not-allowed'
    }`}
  >
    {icon === 'minus' ? <Minus size={28} strokeWidth={2.8} /> : <Plus size={28} strokeWidth={2.8} />}
  </button>
);

interface RoomCodeScreenProps {
  gate: string;
  budget: string;
  onBack: () => void;
  onEnteredLobby: (session: GroupSession) => void;
}

const KeypadButton: React.FC<{
  label: string;
  muted?: boolean;
  onClick: () => void;
}> = ({ label, muted = false, onClick }) => (
  <button
    type="button"
    onClick={() => {
      playTap();
      onClick();
    }}
    className={`h-[50px] rounded-[18px] bg-[#FFFFFF] border-[3px] border-[#382F27] shadow-[0_3px_0_#382F27] flex items-center justify-center font-extrabold hover:-translate-y-[1px] active:translate-y-[2px] active:shadow-[0_1px_0_#382F27] active:bg-[#FFD84D]/40 transition-all cursor-pointer ${
      muted ? 'text-[17px] text-[#796D61]' : 'text-[28px] text-[#382F27]'
    }`}
  >
    {label}
  </button>
);

export const RoomCodeScreen: React.FC<RoomCodeScreenProps> = ({
  gate,
  budget,
  onBack,
  onEnteredLobby,
}) => {
  const { showToast } = useToast();
  const [code, setCode] = useState<number[]>([]);
  const [isBusy, setIsBusy] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [expectedPlayers, setExpectedPlayers] = useState(2);

  const addDigit = useCallback((digit: number) => {
    setCode((prev) => (prev.length < 4 ? [...prev, digit] : prev));
  }, []);

  const handleJoinRoom = useCallback(async () => {
    if (isBusy || code.length !== 4) return;
    setIsBusy(true);
    try {
      const session = await joinGroupRoom(code.join(''));
      onEnteredLobby(session);
    } catch (error) {
      showToast(formatFriendlyError(error, 'room'));
    } finally {
      setIsBusy(false);
    }
  }, [isBusy, code, onEnteredLobby, showToast]);

  useEffect(() => {
    if (isBusy) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (shouldIgnoreGlobalKey(e)) return;
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        playTap();
        addDigit(Number(e.key));
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        playTap();
        setCode((prev) => prev.slice(0, -1));
      } else if (e.key === 'Escape') {
        e.preventDefault();
        playTap();
        setCode([]);
      } else if (e.key === 'Enter' && !e.repeat && code.length === 4) {
        e.preventDefault();
        playTap();
        void handleJoinRoom();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isBusy, code.length, addDigit, handleJoinRoom]);

  const handleConfirmCreateRoom = async () => {
    if (isBusy) return;
    setShowCreateModal(false);
    setIsBusy(true);
    try {
      const session = await createGroupRoom({
        gate,
        budget,
        expectedPlayers,
      });
      onEnteredLobby(session);
    } catch (error) {
      showToast(formatFriendlyError(error, 'room'));
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col px-5 md:px-6 pt-[max(24px,env(safe-area-inset-top))] md:pt-7 pb-[max(24px,env(safe-area-inset-bottom))] md:pb-7">
      <div className="flex items-center justify-between">
        <TiniderBackButton onClick={onBack} />
        <div className="flex items-center gap-2">
          <SfxMuteToggleButton compact className="md:hidden" />
          <div className="px-[16px] py-[9px] rounded-[30px] border-2 border-[#382F27] text-[15px] font-extrabold text-[#382F27]">
            Online
          </div>
        </div>
      </div>

      <h1 className="mt-3 text-[34px] leading-none font-black text-[#382F27]">Room code</h1>
      <p className="mt-1 text-[18px] text-[#796D61]">Ask your friend for the 4-digit code.</p>

      {/* 4 Digit Boxes */}
      <div className="mt-[14px] grid grid-cols-4 gap-[10px]">
        {[0, 1, 2, 3].map((index) => {
          const filled = index < code.length;
          const isActiveYellow = filled && index === code.length - 1;
          return (
            <div
              key={index}
              className={`h-[58px] rounded-[20px] border-[3px] border-[#382F27] flex items-center justify-center text-[40px] leading-none font-black text-[#382F27] transition-colors ${
                filled
                  ? isActiveYellow
                    ? 'bg-[#FFD84D] shadow-[0_3px_0_#382F27]'
                    : 'bg-[#FFFFFF]'
                  : 'bg-[#FFFFFF]/45'
              }`}
            >
              {filled ? code[index] : ''}
            </div>
          );
        })}
      </div>

      {/* 3x4 Keypad */}
      <div className="mt-3 flex-1 min-h-0 flex flex-col justify-center">
        <div className="grid grid-cols-3 gap-[8px]">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
            <KeypadButton key={num} label={String(num)} onClick={() => addDigit(num)} />
          ))}
          <KeypadButton label="clear" muted onClick={() => setCode([])} />
          <KeypadButton label="0" onClick={() => addDigit(0)} />
          <KeypadButton
            label="erase"
            muted
            onClick={() => setCode((prev) => prev.slice(0, -1))}
          />
        </div>
      </div>

      <div className="mt-3">
        <TiniderPrimaryButton
          label={isBusy ? 'Please wait...' : 'Join room'}
          onClick={code.length === 4 && !isBusy ? handleJoinRoom : undefined}
          disabled={code.length !== 4 || isBusy}
        />
      </div>

      <div className="mt-2.5 text-center">
        <button
          type="button"
          disabled={isBusy}
          onClick={() => {
            playTap();
            setExpectedPlayers(2);
            setShowCreateModal(true);
          }}
          className="text-[15px] underline text-[#382F27] font-bold disabled:opacity-50 cursor-pointer py-1"
        >
          Create a new room instead
        </button>
      </div>

      {/* Create Room Player Count Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-40 bg-[#382F27]/45 flex items-center justify-center p-6">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-room-modal-title"
            className="w-full max-w-[350px] rounded-[24px] bg-[#FFF8E9] border-[3px] border-[#382F27] shadow-[0_6px_0_#382F27] p-6"
          >
            <h2
              id="create-room-modal-title"
              className="text-[24px] font-black text-[#382F27] text-center"
            >
              How many players?
            </h2>

            <div className="mt-5 flex items-center justify-center gap-2">
              <PlayerCountButton
                icon="minus"
                enabled={expectedPlayers > MIN_PARTICIPANTS}
                onClick={() => setExpectedPlayers((p) => Math.max(MIN_PARTICIPANTS, p - 1))}
              />
              <span className="w-[64px] text-center text-[32px] font-black text-[#382F27]">
                {expectedPlayers}
              </span>
              <PlayerCountButton
                icon="plus"
                enabled={expectedPlayers < MAX_PARTICIPANTS}
                onClick={() => setExpectedPlayers((p) => Math.min(MAX_PARTICIPANTS, p + 1))}
              />
            </div>

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  playTap();
                  setShowCreateModal(false);
                }}
                className="px-4 py-2 rounded-[14px] text-[15px] font-extrabold text-[#796D61] hover:text-[#382F27] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  playTap();
                  void handleConfirmCreateRoom();
                }}
                className="px-5 py-2.5 rounded-[14px] bg-[#FFD84D] border-2 border-[#382F27] shadow-[0_3px_0_#382F27] active:translate-y-[1px] text-[15px] font-black text-[#382F27] cursor-pointer"
              >
                Create room
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

interface OnlineGroupLobbyScreenProps {
  session: GroupSession;
  onBack: () => void;
  onStartSwiping: (session: GroupSession) => void;
}

export const OnlineGroupLobbyScreen: React.FC<OnlineGroupLobbyScreenProps> = ({
  session,
  onBack,
  onStartSwiping,
}) => {
  const [roomState, setRoomState] = useState<GroupRoomState | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let transitioned = false;
    const unsubscribe = subscribeGroupLobbyState({
      roomCode: session.roomCode,
      onState: (state) => {
        setRoomState(state);
        setErrorMsg(null);
        if (!transitioned && (state.status === 'swiping' || state.status === 'completed')) {
          transitioned = true;
          onStartSwiping(session);
        }
      },
      onError: (err) => {
        setErrorMsg(formatFriendlyError(err, 'room'));
      },
    });

    return () => {
      unsubscribe();
    };
  }, [session, onStartSwiping]);

  return (
    <div className="flex-1 min-h-0 flex flex-col px-5 md:px-6 pt-[max(24px,env(safe-area-inset-top))] md:pt-7 pb-[max(24px,env(safe-area-inset-bottom))] md:pb-7">
      <div className="flex items-center justify-between">
        <TiniderBackButton onClick={onBack} />
        <SfxMuteToggleButton compact className="md:hidden" />
      </div>

      <h1 className="mt-[32px] text-[36px] leading-none font-black text-[#382F27]">
        Waiting for players
      </h1>
      <p className="mt-3 text-[18px] text-[#796D61]">
        Share this room code with everyone joining.
      </p>

      <div className="mt-6 flex justify-center">
        <div className="px-[28px] py-[16px] rounded-[20px] bg-[#FFD84D] border-[3px] border-[#382F27] shadow-[0_5px_0_#382F27]">
          <span className="text-[44px] font-black tracking-[8px] text-[#382F27]">
            {session.roomCode}
          </span>
        </div>
      </div>

      <p className="mt-6 text-center text-[20px] font-extrabold text-[#382F27]">
        {roomState === null
          ? 'Connecting to room...'
          : `${roomState.joinedPlayers} of ${roomState.expectedPlayers} players joined`}
      </p>

      {(roomState === null || roomState.joinedPlayers < roomState.expectedPlayers) && (
        <div className="mt-4 flex justify-center">
          <TiniderSpinner size={36} />
        </div>
      )}

      {errorMsg && (
        <p className="mt-4 text-center text-[15px] font-bold text-[#E74F44]">{errorMsg}</p>
      )}
    </div>
  );
};

interface PassPhoneScreenProps {
  gate: string;
  budget: string;
  onBack: () => void;
  onStartOfflineGroup: (memberIds: string[]) => void;
}

export const PassPhoneScreen: React.FC<PassPhoneScreenProps> = ({
  onBack,
  onStartOfflineGroup,
}) => {
  const [players, setPlayers] = useState(2);

  const handleReady = () => {
    const memberIds = Array.from({ length: players }, (_, idx) =>
      idx === 0 ? 'you' : `player_${idx + 1}`
    );
    onStartOfflineGroup(memberIds);
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col px-5 md:px-6 pt-[max(24px,env(safe-area-inset-top))] md:pt-7 pb-[max(24px,env(safe-area-inset-bottom))] md:pb-7">
      <div className="flex items-center justify-between">
        <TiniderBackButton onClick={onBack} />
        <div className="flex items-center gap-2">
          <SfxMuteToggleButton compact className="md:hidden" />
          <TiniderContextPill label="Offline" />
        </div>
      </div>

      <h1 className="mt-[28px] text-[38px] leading-none font-black text-[#382F27]">
        Pass the phone
      </h1>
      <p className="mt-2 text-[19px] text-[#796D61]">One phone, take turns swiping.</p>

      <h2 className="mt-[28px] text-[20px] font-extrabold text-[#382F27]">How many players?</h2>

      <div className="mt-4 flex-1 min-h-0 flex items-center justify-center">
        <div className="flex items-center">
          <PlayerCountButton
            icon="minus"
            enabled={players > 2}
            onClick={() => setPlayers((p) => Math.max(2, p - 1))}
          />
          <span className="w-[72px] text-center text-[34px] font-black text-[#382F27]">
            {players}
          </span>
          <PlayerCountButton
            icon="plus"
            enabled={players < 8}
            onClick={() => setPlayers((p) => Math.min(8, p + 1))}
          />
        </div>
      </div>

      <div className="w-full px-[24px] pt-[20px] pb-[22px] rounded-[24px] bg-[#FFD84D] border-[3px] border-[#382F27] shadow-[0_5px_0_#382F27] text-center">
        <h3 className="text-[24px] font-black text-[#382F27]">Player 1</h3>
        <p className="mt-2 text-[16px] leading-[1.35] text-[#382F27]/80 font-semibold whitespace-pre-line">
          {'You go first. Swipe what you like,\nthen pass it to the next person.'}
        </p>
      </div>

      <div className="mt-5">
        <TiniderPrimaryButton label="Ready, Player 1" onClick={handleReady} />
      </div>
    </div>
  );
};

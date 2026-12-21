import React, { useEffect, useState } from 'react';
import {
  SfxMuteToggleButton,
  TiniderBackButton,
  TiniderContextPill,
  TiniderSpinner,
} from '../components/TiniderWidgets';
import { useToast } from '../components/ToastProvider';
import { playSave, playTap } from '../lib/soundEffects';
import {
  deleteSavedSpot,
  listSavedSpots,
  subscribeSavedSpots,
  updateSavedSpot,
} from '../services/savedSpotsService';
import type { SavedSpotRecord } from '../types/tinider';
import { formatFriendlyError } from '../utils/network';

interface SavedSpotsScreenProps {
  onBack: () => void;
}

export const SavedSpotsScreen: React.FC<SavedSpotsScreenProps> = ({ onBack }) => {
  const { showToast } = useToast();
  const [spots, setSpots] = useState<SavedSpotRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [editingRecord, setEditingRecord] = useState<SavedSpotRecord | null>(null);
  const [noteInput, setNoteInput] = useState('');
  const [noteValidationError, setNoteValidationError] = useState<string | null>(null);

  const [deletingRecord, setDeletingRecord] = useState<SavedSpotRecord | null>(null);

  useEffect(() => {
    const unsubscribe = subscribeSavedSpots({
      onData: (records) => {
        setSpots(records);
        setLoadError(null);
        setIsLoading(false);
      },
      onError: (err) => {
        setLoadError(formatFriendlyError(err, 'saved'));
        setIsLoading(false);
      },
    });

    return () => {
      unsubscribe();
    };
  }, []);

  const refreshManually = async () => {
    try {
      const latest = await listSavedSpots();
      setSpots(latest);
    } catch {
      // Realtime or next action will sync
    }
  };

  const handleToggleVisited = async (record: SavedSpotRecord) => {
    playTap();
    try {
      await updateSavedSpot({
        spotId: record.spotId,
        visited: !record.visited,
      });
      await refreshManually();
    } catch (err) {
      showToast(formatFriendlyError(err, 'saved'));
    }
  };

  const openEditNote = (record: SavedSpotRecord) => {
    playTap();
    setEditingRecord(record);
    setNoteInput(record.note);
    setNoteValidationError(null);
  };

  const handleSaveNote = async (nextNote: string) => {
    if (!editingRecord) return;
    const spotId = editingRecord.spotId;
    setEditingRecord(null);
    try {
      await updateSavedSpot({ spotId, note: nextNote });
      playSave();
      showToast('Note updated.');
      await refreshManually();
    } catch (err) {
      showToast(formatFriendlyError(err, 'saved'));
    }
  };

  const handleValidateAndSaveNote = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = noteInput.trim();
    if (trimmed.length === 0) {
      setNoteValidationError('Enter a note before saving (or tap Clear).');
      return;
    }
    if (trimmed.length > 120) {
      setNoteValidationError('Keep notes under 120 characters.');
      return;
    }
    void handleSaveNote(trimmed);
  };

  const handleConfirmDelete = async () => {
    if (!deletingRecord) return;
    const target = deletingRecord;
    setDeletingRecord(null);
    playTap();
    try {
      await deleteSavedSpot(target.spotId);
      showToast(`Removed ${target.name}.`);
      await refreshManually();
    } catch (err) {
      showToast(formatFriendlyError(err, 'saved'));
    }
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col px-5 md:px-6 pt-[max(24px,env(safe-area-inset-top))] md:pt-7 pb-[max(24px,env(safe-area-inset-bottom))] md:pb-7">
      <div className="flex items-center justify-between gap-2">
        <TiniderBackButton onClick={onBack} />
        <div className="flex items-center gap-2">
          <SfxMuteToggleButton compact className="md:hidden" />
          <TiniderContextPill label="Cloud synced" />
        </div>
      </div>

      <h1 className="mt-6 text-[38px] leading-none font-black text-[#382F27]">Saved spots</h1>
      <p className="mt-1.5 text-[16px] text-[#796D61]">
        Your bookmarked WalkCards, notes, and visit history.
      </p>

      <div className="mt-[18px] flex-1 min-h-0 overflow-y-auto no-scrollbar pb-4">
        {isLoading ? (
          <div className="h-full min-h-[240px] flex items-center justify-center">
            <TiniderSpinner size={40} />
          </div>
        ) : loadError ? (
          <div className="h-full min-h-[240px] flex items-center justify-center px-4">
            <p className="text-center text-[15px] font-bold text-[#E74F44]">{loadError}</p>
          </div>
        ) : spots.length === 0 ? (
          <div className="h-full min-h-[240px] flex items-center justify-center px-4">
            <p className="text-center text-[16px] leading-[1.4] text-[#796D61] whitespace-pre-line">
              {'No saved spots yet.\nMatch with a stall and tap "Save WalkCard"!'}
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-[14px] pb-4">
            {spots.map((record) => (
              <div
                key={record.spotId}
                className="p-[18px] rounded-[22px] bg-[#FFFFFF] border-[3px] border-[#382F27] shadow-[0_5px_0_#382F27]"
              >
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-[22px] font-black text-[#382F27] leading-tight">
                    {record.name}
                  </h2>
                  <span className="text-[20px] font-black text-[#382F27] shrink-0">
                    ₱{record.averageMealPhp}
                  </span>
                </div>

                <p className="mt-1 text-[14px] text-[#796D61]">
                  {record.gate} · {record.walkingTimeMinutes} min walk · {record.streetAddress}
                </p>

                {record.note.length > 0 && (
                  <div className="mt-[10px] w-full p-[10px] rounded-[12px] bg-[#FFF8E9] border-[1.5px] border-[#382F27]">
                    <p className="text-[14px] font-bold text-[#382F27] break-words">
                      Note: {record.note}
                    </p>
                  </div>
                )}

                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void handleToggleVisited(record)}
                    className={`px-[12px] py-[7px] rounded-[20px] border-2 border-[#382F27] text-[13px] font-extrabold text-[#382F27] transition-transform active:translate-y-[1px] cursor-pointer ${
                      record.visited ? 'bg-[#A9F3D0]' : 'bg-[#FFD84D]'
                    }`}
                  >
                    {record.visited ? 'Visited ✓' : 'Mark visited'}
                  </button>

                  <button
                    type="button"
                    onClick={() => openEditNote(record)}
                    className="px-[12px] py-[7px] rounded-[20px] bg-[#FFF8E9] border-2 border-[#382F27] text-[13px] font-extrabold text-[#382F27] transition-transform active:translate-y-[1px] cursor-pointer"
                  >
                    {record.note.length === 0 ? 'Add note' : 'Edit note'}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      playTap();
                      setDeletingRecord(record);
                    }}
                    className="px-[12px] py-[7px] rounded-[20px] bg-[#F3CACA] border-2 border-[#382F27] text-[13px] font-extrabold text-[#382F27] transition-transform active:translate-y-[1px] cursor-pointer"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Edit / Add Note Dialog */}
      {editingRecord && (
        <div className="fixed inset-0 z-40 bg-[#382F27]/45 flex items-center justify-center p-6">
          <form
            onSubmit={handleValidateAndSaveNote}
            role="dialog"
            aria-modal="true"
            className="w-full max-w-[360px] rounded-[24px] bg-[#FFF8E9] border-[3px] border-[#382F27] shadow-[0_6px_0_#382F27] p-5"
          >
            <h2 className="text-[22px] font-black text-[#382F27]">Spot note</h2>

            <div className="mt-3">
              <textarea
                rows={3}
                autoFocus
                value={noteInput}
                onChange={(e) => {
                  setNoteInput(e.target.value);
                  if (noteValidationError) setNoteValidationError(null);
                }}
                placeholder="e.g., Best sisig, bring cash!"
                className="w-full rounded-[14px] bg-[#FFFFFF] border-2 border-[#382F27] p-3 text-[15px] text-[#382F27] outline-none focus:ring-2 focus:ring-[#FFD84D] select-text resize-none"
              />
              <div className="mt-1 flex items-center justify-between gap-2">
                <span className="text-[12px] font-bold text-[#E74F44]">
                  {noteValidationError ?? ''}
                </span>
                <span
                  className={`text-[12px] font-bold shrink-0 ${
                    noteInput.trim().length > 120 ? 'text-[#E74F44]' : 'text-[#796D61]'
                  }`}
                >
                  {noteInput.length}/120
                </span>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-end gap-2">
              {editingRecord.note.length > 0 && (
                <button
                  type="button"
                  onClick={() => void handleSaveNote('')}
                  className="px-3 py-2 rounded-[12px] text-[14px] font-extrabold text-[#382F27] underline mr-auto cursor-pointer"
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                onClick={() => setEditingRecord(null)}
                className="px-3 py-2 rounded-[12px] text-[14px] font-extrabold text-[#796D61] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-[12px] bg-[#FFD84D] border-2 border-[#382F27] shadow-[0_2px_0_#382F27] text-[14px] font-black text-[#382F27] cursor-pointer"
              >
                Save
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      {deletingRecord && (
        <div className="fixed inset-0 z-40 bg-[#382F27]/45 flex items-center justify-center p-6">
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-[350px] rounded-[24px] bg-[#FFF8E9] border-[3px] border-[#382F27] shadow-[0_6px_0_#382F27] p-5"
          >
            <h2 className="text-[22px] font-black text-[#382F27]">Remove spot?</h2>
            <p className="mt-2 text-[15px] text-[#796D61]">
              Delete {deletingRecord.name} from your saved cravings?
            </p>
            <div className="mt-5 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeletingRecord(null)}
                className="px-3 py-2 rounded-[12px] text-[14px] font-extrabold text-[#796D61] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDelete()}
                className="px-4 py-2 rounded-[12px] bg-[#F3CACA] border-2 border-[#382F27] shadow-[0_2px_0_#382F27] text-[14px] font-black text-[#E74F44] cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

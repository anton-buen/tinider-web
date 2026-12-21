import React, { useState } from 'react';
import { X } from 'lucide-react';
import { playSave, playTap } from '../lib/soundEffects';
import { submitSpotFeedback, type SubmissionType } from '../services/feedbackAndAdminService';
import type { FoodSpot, GateOption } from '../types/tinider';
import { formatFriendlyError } from '../utils/network';
import { useToast } from './ToastProvider';

const GATE_LABELS: Record<GateOption, string> = {
  Dapitan: 'Gate 11 (Dapitan)',
  'P. Noval': 'Gate 7 (P. Noval)',
  Lacson: 'Gate 6 (Lacson)',
  'España': 'Gate 2 (España)',
};

interface SuggestStallModalProps {
  defaultGate: GateOption;
  onClose: () => void;
}

export const SuggestStallModal: React.FC<SuggestStallModalProps> = ({
  defaultGate,
  onClose,
}) => {
  const { showToast } = useToast();
  const [stallName, setStallName] = useState('');
  const [gate, setGate] = useState<GateOption>(defaultGate);
  const [streetAddress, setStreetAddress] = useState('');
  const [avgMealPhp, setAvgMealPhp] = useState('');
  const [walkMinutes, setWalkMinutes] = useState('3');
  const [popularDish, setPopularDish] = useState('');
  const [operatingHours, setOperatingHours] = useState('');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const trimmedName = stallName.trim();
    const trimmedAddress = streetAddress.trim();
    const parsedPrice = Number(avgMealPhp);
    const parsedWalk = Number(walkMinutes) || 3;

    if (!trimmedName) {
      setValidationError('Enter the stall or restaurant name.');
      return;
    }
    if (!trimmedAddress) {
      setValidationError('Enter the street address or landmark.');
      return;
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice < 15 || parsedPrice > 2000) {
      setValidationError('Enter a realistic average meal price in ₱ (15–2000).');
      return;
    }

    setIsSubmitting(true);
    setValidationError(null);

    try {
      await submitSpotFeedback({
        submissionType: 'new_stall',
        stallName: trimmedName,
        nearestGate: GATE_LABELS[gate],
        streetAddress: trimmedAddress,
        walkingTimeMinutes: Math.max(1, Math.min(25, Math.round(parsedWalk))),
        proposedPricePhp: Math.round(parsedPrice),
        popularItem: popularDish.trim() || null,
        operatingHours: operatingHours.trim() || '09:00 - 21:00 (Daily)',
        detailsNote: notes.trim() || null,
      });

      playSave();
      showToast('Stall suggestion sent! Thanks for helping fellow Thomasians.');
      onClose();
    } catch (err) {
      showToast(formatFriendlyError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#382F27]/50 flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        role="dialog"
        aria-modal="true"
        aria-labelledby="suggest-stall-title"
        className="w-full max-w-[390px] max-h-[90dvh] overflow-y-auto rounded-[26px] bg-[#FFF8E9] border-[3.5px] border-[#382F27] shadow-[0_8px_0_#382F27] p-5 select-text"
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#FFD84D] border-2 border-[#382F27] text-[11px] font-black uppercase tracking-wide text-[#382F27]">
              Community
            </span>
            <h2 id="suggest-stall-title" className="mt-1.5 text-[24px] leading-tight font-black text-[#382F27]">
              Suggest a stall
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close modal"
            onClick={() => {
              playTap();
              onClose();
            }}
            className="w-[36px] h-[36px] rounded-full bg-[#FFFFFF] border-2 border-[#382F27] flex items-center justify-center text-[#382F27] cursor-pointer shrink-0"
          >
            <X size={18} strokeWidth={2.6} />
          </button>
        </div>

        <p className="mt-1 text-[13px] text-[#796D61]">
          Know a hidden gem around UST? Send it in for quick review.
        </p>

        <div className="mt-4 space-y-3">
          <div>
            <label className="block text-[13px] font-extrabold text-[#382F27] mb-1">
              Stall Name *
            </label>
            <input
              type="text"
              required
              maxLength={80}
              value={stallName}
              onChange={(e) => setStallName(e.target.value)}
              placeholder="e.g., Ate Rica's Bacsilog"
              className="w-full h-[42px] px-3 rounded-[12px] bg-[#FFFFFF] border-2 border-[#382F27] text-[14px] font-bold text-[#382F27] outline-none focus:ring-2 focus:ring-[#FFD84D]"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[13px] font-extrabold text-[#382F27] mb-1">
                Nearest Gate *
              </label>
              <select
                value={gate}
                onChange={(e) => setGate(e.target.value as GateOption)}
                className="w-full h-[42px] px-2.5 rounded-[12px] bg-[#FFFFFF] border-2 border-[#382F27] text-[14px] font-bold text-[#382F27] outline-none focus:ring-2 focus:ring-[#FFD84D]"
              >
                <option value="P. Noval">P. Noval</option>
                <option value="Dapitan">Dapitan</option>
                <option value="Lacson">Lacson</option>
                <option value="España">España</option>
              </select>
            </div>

            <div>
              <label className="block text-[13px] font-extrabold text-[#382F27] mb-1">
                Avg Meal (₱) *
              </label>
              <input
                type="number"
                required
                min={15}
                max={2000}
                value={avgMealPhp}
                onChange={(e) => setAvgMealPhp(e.target.value)}
                placeholder="₱110"
                className="w-full h-[42px] px-3 rounded-[12px] bg-[#FFFFFF] border-2 border-[#382F27] text-[14px] font-bold text-[#382F27] outline-none focus:ring-2 focus:ring-[#FFD84D]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[13px] font-extrabold text-[#382F27] mb-1">
              Street Address / Landmark *
            </label>
            <input
              type="text"
              required
              maxLength={120}
              value={streetAddress}
              onChange={(e) => setStreetAddress(e.target.value)}
              placeholder="e.g., Asturias St. beside FuseBox"
              className="w-full h-[42px] px-3 rounded-[12px] bg-[#FFFFFF] border-2 border-[#382F27] text-[14px] font-bold text-[#382F27] outline-none focus:ring-2 focus:ring-[#FFD84D]"
            />
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div className="col-span-2">
              <label className="block text-[13px] font-extrabold text-[#382F27] mb-1">
                Best-Seller Dish
              </label>
              <input
                type="text"
                maxLength={80}
                value={popularDish}
                onChange={(e) => setPopularDish(e.target.value)}
                placeholder="e.g., Pork Sisig Rice"
                className="w-full h-[42px] px-3 rounded-[12px] bg-[#FFFFFF] border-2 border-[#382F27] text-[14px] font-bold text-[#382F27] outline-none focus:ring-2 focus:ring-[#FFD84D]"
              />
            </div>
            <div>
              <label className="block text-[13px] font-extrabold text-[#382F27] mb-1">
                Walk (min)
              </label>
              <input
                type="number"
                min={1}
                max={20}
                value={walkMinutes}
                onChange={(e) => setWalkMinutes(e.target.value)}
                className="w-full h-[42px] px-3 rounded-[12px] bg-[#FFFFFF] border-2 border-[#382F27] text-[14px] font-bold text-[#382F27] outline-none focus:ring-2 focus:ring-[#FFD84D]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[13px] font-extrabold text-[#382F27] mb-1">
              Operating Hours
            </label>
            <input
              type="text"
              maxLength={60}
              value={operatingHours}
              onChange={(e) => setOperatingHours(e.target.value)}
              placeholder="e.g., 09:00 - 21:00 (Mon-Sat)"
              className="w-full h-[42px] px-3 rounded-[12px] bg-[#FFFFFF] border-2 border-[#382F27] text-[14px] font-bold text-[#382F27] outline-none focus:ring-2 focus:ring-[#FFD84D]"
            />
          </div>

          <div>
            <label className="block text-[13px] font-extrabold text-[#382F27] mb-1">
              Extra Notes (optional)
            </label>
            <textarea
              rows={2}
              maxLength={160}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Student discounts, cash/GCash info, etc."
              className="w-full p-2.5 rounded-[12px] bg-[#FFFFFF] border-2 border-[#382F27] text-[13px] font-medium text-[#382F27] outline-none focus:ring-2 focus:ring-[#FFD84D] resize-none"
            />
          </div>
        </div>

        {validationError && (
          <p className="mt-2 text-[12px] font-bold text-[#E74F44]">{validationError}</p>
        )}

        <div className="mt-4 flex items-center justify-end gap-2">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => {
              playTap();
              onClose();
            }}
            className="px-3.5 py-2 rounded-[12px] text-[14px] font-extrabold text-[#796D61] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="px-5 py-2.5 rounded-[14px] bg-[#FFD84D] border-2 border-[#382F27] shadow-[0_3px_0_#382F27] active:translate-y-[2px] active:shadow-[0_1px_0_#382F27] text-[14px] font-black text-[#382F27] cursor-pointer disabled:opacity-60"
          >
            {isSubmitting ? 'Sending...' : 'Submit stall'}
          </button>
        </div>
      </form>
    </div>
  );
};

interface ReportUpdateModalProps {
  spot: FoodSpot;
  gate: string;
  onClose: () => void;
}

export const ReportUpdateModal: React.FC<ReportUpdateModalProps> = ({
  spot,
  gate,
  onClose,
}) => {
  const { showToast } = useToast();
  const [reportType, setReportType] = useState<Exclude<SubmissionType, 'new_stall'>>('price_update');
  const [proposedPricePhp, setProposedPricePhp] = useState(String(spot.priceRangePhp.averageMeal));
  const [operatingHours, setOperatingHours] = useState(spot.operatingHours);
  const [detailsNote, setDetailsNote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const cleanName = spot.name.replace(/ \(.+\)$/, '');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const priceNum = Number(proposedPricePhp);
    if (reportType === 'price_update' && (!Number.isFinite(priceNum) || priceNum < 15 || priceNum > 2000)) {
      setValidationError('Enter the updated average meal price in ₱.');
      return;
    }
    if (reportType !== 'price_update' && !detailsNote.trim() && operatingHours.trim() === spot.operatingHours) {
      setValidationError('Add a short note or updated hours so we know what changed.');
      return;
    }

    setIsSubmitting(true);
    setValidationError(null);

    try {
      await submitSpotFeedback({
        submissionType: reportType,
        targetSpotId: spot.id,
        stallName: spot.name,
        nearestGate: spot.nearestGate || gate,
        streetAddress: spot.streetAddress,
        walkingTimeMinutes: spot.walkingTimeMinutes,
        proposedPricePhp: reportType === 'price_update' ? Math.round(priceNum) : spot.priceRangePhp.averageMeal,
        popularItem: spot.popularItems[0] ?? null,
        operatingHours: operatingHours.trim() || spot.operatingHours,
        detailsNote: detailsNote.trim() || null,
        latitude: spot.latitude ?? null,
        longitude: spot.longitude ?? null,
      });

      playSave();
      showToast('Update report sent! Thanks for keeping prices accurate.');
      onClose();
    } catch (err) {
      showToast(formatFriendlyError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#382F27]/50 flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        role="dialog"
        aria-modal="true"
        aria-labelledby="report-update-title"
        className="w-full max-w-[390px] max-h-[90dvh] overflow-y-auto rounded-[26px] bg-[#FFF8E9] border-[3.5px] border-[#382F27] shadow-[0_8px_0_#382F27] p-5 select-text"
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#A9F3D0] border-2 border-[#382F27] text-[11px] font-black uppercase tracking-wide text-[#382F27]">
              {spot.id}
            </span>
            <h2 id="report-update-title" className="mt-1.5 text-[22px] leading-tight font-black text-[#382F27]">
              Report update · {cleanName}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close modal"
            onClick={() => {
              playTap();
              onClose();
            }}
            className="w-[36px] h-[36px] rounded-full bg-[#FFFFFF] border-2 border-[#382F27] flex items-center justify-center text-[#382F27] cursor-pointer shrink-0"
          >
            <X size={18} strokeWidth={2.6} />
          </button>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-1.5">
          {(
            [
              { id: 'price_update', label: '₱ Price' },
              { id: 'info_update', label: 'Hours / Info' },
              { id: 'closed_report', label: 'Closed' },
            ] as const
          ).map((opt) => {
            const active = reportType === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  playTap();
                  setReportType(opt.id);
                }}
                className={`py-2 px-2 rounded-[12px] text-[12px] font-black border-2 transition-all cursor-pointer ${
                  active
                    ? 'bg-[#FFD84D] border-[#382F27] shadow-[0_2px_0_#382F27] text-[#382F27]'
                    : 'bg-[#FFFFFF] border-[#DFD3BE] text-[#796D61] hover:border-[#382F27]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <div className="mt-4 space-y-3">
          {reportType === 'price_update' && (
            <div>
              <label className="block text-[13px] font-extrabold text-[#382F27] mb-1">
                New Average Meal Price (₱) — currently ₱{spot.priceRangePhp.averageMeal}
              </label>
              <input
                type="number"
                min={15}
                max={2000}
                value={proposedPricePhp}
                onChange={(e) => setProposedPricePhp(e.target.value)}
                className="w-full h-[42px] px-3 rounded-[12px] bg-[#FFFFFF] border-2 border-[#382F27] text-[15px] font-black text-[#382F27] outline-none focus:ring-2 focus:ring-[#FFD84D]"
              />
            </div>
          )}

          {reportType === 'info_update' && (
            <div>
              <label className="block text-[13px] font-extrabold text-[#382F27] mb-1">
                Updated Operating Hours
              </label>
              <input
                type="text"
                maxLength={60}
                value={operatingHours}
                onChange={(e) => setOperatingHours(e.target.value)}
                className="w-full h-[42px] px-3 rounded-[12px] bg-[#FFFFFF] border-2 border-[#382F27] text-[14px] font-bold text-[#382F27] outline-none focus:ring-2 focus:ring-[#FFD84D]"
              />
            </div>
          )}

          <div>
            <label className="block text-[13px] font-extrabold text-[#382F27] mb-1">
              Details / Note {reportType === 'closed_report' ? '*' : '(optional)'}
            </label>
            <textarea
              rows={2}
              maxLength={160}
              value={detailsNote}
              onChange={(e) => setDetailsNote(e.target.value)}
              placeholder={
                reportType === 'closed_report'
                  ? 'Permanently closed or moved to another street?'
                  : 'e.g., Siomai rice is now ₱90 as of this week'
              }
              className="w-full p-2.5 rounded-[12px] bg-[#FFFFFF] border-2 border-[#382F27] text-[13px] font-medium text-[#382F27] outline-none focus:ring-2 focus:ring-[#FFD84D] resize-none"
            />
          </div>
        </div>

        {validationError && (
          <p className="mt-2 text-[12px] font-bold text-[#E74F44]">{validationError}</p>
        )}

        <div className="mt-4 flex items-center justify-end gap-2">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => {
              playTap();
              onClose();
            }}
            className="px-3.5 py-2 rounded-[12px] text-[14px] font-extrabold text-[#796D61] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="px-5 py-2.5 rounded-[14px] bg-[#FFD84D] border-2 border-[#382F27] shadow-[0_3px_0_#382F27] active:translate-y-[2px] active:shadow-[0_1px_0_#382F27] text-[14px] font-black text-[#382F27] cursor-pointer disabled:opacity-60"
          >
            {isSubmitting ? 'Sending...' : 'Send report'}
          </button>
        </div>
      </form>
    </div>
  );
};

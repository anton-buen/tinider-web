import React, { useCallback, useEffect, useMemo, useState } from 'react';
import L from 'leaflet';
import { MapContainer, Marker, TileLayer, useMapEvents } from 'react-leaflet';
import {
  ArrowLeft,
  Check,
  Download,
  Edit3,
  Lock,
  LogOut,
  MapPin,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { TiniderSpinner } from '../components/TiniderWidgets';
import { useToast } from '../components/ToastProvider';
import { playSave, playTap } from '../lib/soundEffects';
import {
  adminListAllSpots,
  adminListSubmissions,
  adminReviewSubmission,
  adminUpsertFoodSpot,
  clearSavedAdminPasscode,
  generateDatasetJsonFromRows,
  generateSeedSqlFromRows,
  getSavedAdminPasscode,
  setSavedAdminPasscode,
  triggerTextDownload,
  type AdminFoodSpotRow,
  type SpotSubmissionRecord,
} from '../services/feedbackAndAdminService';
import { formatFriendlyError } from '../utils/network';
import { getGateCoordinates } from '../utils/ustCoordinates';

const UST_CENTER: [number, number] = [14.6098, 120.9888];

const ClickablePinHandler: React.FC<{
  onPick: (lat: number, lng: number) => void;
}> = ({ onPick }) => {
  useMapEvents({
    click(e) {
      onPick(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6)));
    },
  });
  return null;
};

const AdminPinPickerMap: React.FC<{
  lat: number | null;
  lng: number | null;
  onChange: (lat: number, lng: number) => void;
}> = ({ lat, lng, onChange }) => {
  const pinIcon = useMemo(
    () =>
      L.divIcon({
        className: 'tinider-admin-pin',
        html: `<div style="width:32px;height:32px;border-radius:9999px;background:#FFD84D;border:3px solid #382F27;box-shadow:0 3px 0 #382F27;display:flex;align-items:center;justify-content:center;font-size:14px;">📍</div>`,
        iconSize: [32, 32],
        iconAnchor: [16, 16],
      }),
    []
  );

  const hasCoords = typeof lat === 'number' && Number.isFinite(lat) && typeof lng === 'number' && Number.isFinite(lng);
  const center: [number, number] = hasCoords ? [lat, lng] : UST_CENTER;

  return (
    <div className="walkcard-leaflet-container h-[185px] w-full rounded-[14px] border-2 border-[#382F27] overflow-hidden bg-[#D6EBCB]">
      <MapContainer
        center={center}
        zoom={16}
        zoomAnimation={false}
        className="h-full w-full"
      >
        <TileLayer
          attribution='&copy; OSM'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <ClickablePinHandler onPick={onChange} />
        {hasCoords && <Marker position={[lat, lng]} icon={pinIcon} />}
      </MapContainer>
    </div>
  );
};

function computeNextSpotId(spots: AdminFoodSpotRow[]): string {
  let maxNum = 75;
  for (const s of spots) {
    const m = s.id.match(/^UST-FS-(\d+)$/i);
    if (m) {
      maxNum = Math.max(maxNum, Number(m[1]));
    }
  }
  return `UST-FS-${String(maxNum + 1).padStart(3, '0')}`;
}

interface AdminDashboardProps {
  onExitAdmin: () => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ onExitAdmin }) => {
  const { showToast } = useToast();
  const [passcodeInput, setPasscodeInput] = useState('');
  const [verifiedPasscode, setVerifiedPasscode] = useState<string>(() => getSavedAdminPasscode());
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<'queue' | 'spots'>('queue');
  const [queueFilter, setQueueFilter] = useState<'pending' | 'approved' | 'rejected'>('pending');

  const [submissions, setSubmissions] = useState<SpotSubmissionRecord[]>([]);
  const [spots, setSpots] = useState<AdminFoodSpotRow[]>([]);
  const [isLoadingData, setIsLoadingData] = useState(false);

  // Selected submission review state
  const [selectedSub, setSelectedSub] = useState<SpotSubmissionRecord | null>(null);
  const [reviewSpotId, setReviewSpotId] = useState('');
  const [reviewName, setReviewName] = useState('');
  const [reviewGate, setReviewGate] = useState('');
  const [reviewAddress, setReviewAddress] = useState('');
  const [reviewWalk, setReviewWalk] = useState(3);
  const [reviewMeal, setReviewMeal] = useState(120);
  const [reviewPopular, setReviewPopular] = useState('');
  const [reviewHours, setReviewHours] = useState('');
  const [reviewLat, setReviewLat] = useState<number | null>(null);
  const [reviewLng, setReviewLng] = useState<number | null>(null);
  const [reviewActive, setReviewActive] = useState(true);
  const [isReviewBusy, setIsReviewBusy] = useState(false);

  // Live stalls search & edit modal
  const [searchQuery, setSearchQuery] = useState('');
  const [gateFilter, setGateFilter] = useState<string>('All');
  const [editingSpot, setEditingSpot] = useState<AdminFoodSpotRow | null>(null);
  const [editCuisineCsv, setEditCuisineCsv] = useState('');
  const [editPopularCsv, setEditPopularCsv] = useState('');
  const [editTagsCsv, setEditTagsCsv] = useState('');
  const [isSavingSpot, setIsSavingSpot] = useState(false);

  const loadDashboardData = useCallback(
    async (code: string, statusFilter = queueFilter) => {
      if (!code) return;
      setIsLoadingData(true);
      try {
        const [subRows, spotRows] = await Promise.all([
          adminListSubmissions(code, statusFilter),
          adminListAllSpots(code),
        ]);
        setSubmissions(subRows);
        setSpots(spotRows);
        setAuthError(null);
      } catch (err) {
        const msg = formatFriendlyError(err);
        if (/invalid developer passcode/i.test(msg)) {
          clearSavedAdminPasscode();
          setVerifiedPasscode('');
          setAuthError('Invalid developer passcode.');
        } else {
          showToast(msg);
        }
      } finally {
        setIsLoadingData(false);
      }
    },
    [queueFilter, showToast]
  );

  useEffect(() => {
    if (verifiedPasscode) {
      void loadDashboardData(verifiedPasscode, queueFilter);
    }
  }, [verifiedPasscode, queueFilter, loadDashboardData]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = passcodeInput.trim();
    if (!trimmed || isAuthenticating) return;

    setIsAuthenticating(true);
    setAuthError(null);
    try {
      const [subRows, spotRows] = await Promise.all([
        adminListSubmissions(trimmed, 'pending'),
        adminListAllSpots(trimmed),
      ]);
      setSavedAdminPasscode(trimmed);
      setVerifiedPasscode(trimmed);
      setSubmissions(subRows);
      setSpots(spotRows);
      setPasscodeInput('');
      playSave();
    } catch (err) {
      setAuthError(formatFriendlyError(err));
    } finally {
      setIsAuthenticating(false);
    }
  };

  const openSubmissionForReview = (sub: SpotSubmissionRecord) => {
    playTap();
    setSelectedSub(sub);
    const targetExisting = sub.target_spot_id
      ? spots.find((s) => s.id.toLowerCase() === sub.target_spot_id!.toLowerCase())
      : undefined;

    const fallbackGateCoords = getGateCoordinates(sub.nearest_gate || 'P. Noval');

    setReviewSpotId(sub.target_spot_id || computeNextSpotId(spots));
    setReviewName(sub.stall_name || targetExisting?.name || '');
    setReviewGate(sub.nearest_gate || targetExisting?.nearest_gate || 'Gate 7 (P. Noval)');
    setReviewAddress(sub.street_address || targetExisting?.street_address || '');
    setReviewWalk(sub.walking_time_minutes ?? targetExisting?.walking_time_minutes ?? 3);
    setReviewMeal(sub.proposed_price_php ?? targetExisting?.average_meal ?? 120);
    setReviewPopular(sub.popular_item || targetExisting?.popular_items[0] || '');
    setReviewHours(sub.operating_hours || targetExisting?.operating_hours || '09:00 - 21:00 (Daily)');
    setReviewLat(sub.latitude ?? targetExisting?.latitude ?? fallbackGateCoords.lat);
    setReviewLng(sub.longitude ?? targetExisting?.longitude ?? fallbackGateCoords.lng);
    setReviewActive(sub.submission_type === 'closed_report' ? false : true);
  };

  const handleReviewAction = async (action: 'approve' | 'reject') => {
    if (!selectedSub || !verifiedPasscode || isReviewBusy) return;
    setIsReviewBusy(true);
    try {
      await adminReviewSubmission({
        passcode: verifiedPasscode,
        submissionId: selectedSub.id,
        action,
        spotId: reviewSpotId,
        name: reviewName,
        nearestGate: reviewGate,
        streetAddress: reviewAddress,
        walkingTimeMinutes: Number(reviewWalk),
        averageMeal: Number(reviewMeal),
        popularItem: reviewPopular,
        operatingHours: reviewHours,
        latitude: reviewLat,
        longitude: reviewLng,
        isActive: reviewActive,
      });

      playSave();
      showToast(
        action === 'approve'
          ? `Approved & published ${reviewName} live!`
          : `Rejected submission for ${selectedSub.stall_name}.`
      );
      setSelectedSub(null);
      await loadDashboardData(verifiedPasscode, queueFilter);
    } catch (err) {
      showToast(formatFriendlyError(err));
    } finally {
      setIsReviewBusy(false);
    }
  };

  const openSpotEditor = (spot?: AdminFoodSpotRow) => {
    playTap();
    if (spot) {
      setEditingSpot({ ...spot });
      setEditCuisineCsv(spot.cuisine_type.join(', '));
      setEditPopularCsv(spot.popular_items.join(', '));
      setEditTagsCsv(spot.tags.join(', '));
    } else {
      const nextId = computeNextSpotId(spots);
      const coords = getGateCoordinates('P. Noval');
      setEditingSpot({
        id: nextId,
        name: '',
        street_address: '',
        nearest_gate: 'Gate 7 (P. Noval)',
        walking_time_minutes: 3,
        cuisine_type: ['Filipino'],
        price_min: 80,
        price_max: 160,
        average_meal: 120,
        popular_items: [],
        operating_hours: '09:00 - 21:00 (Daily)',
        tags: ['student-friendly'],
        image_url: null,
        latitude: coords.lat,
        longitude: coords.lng,
        is_active: true,
      });
      setEditCuisineCsv('Filipino');
      setEditPopularCsv('');
      setEditTagsCsv('student-friendly');
    }
  };

  const handleSaveSpotModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSpot || !verifiedPasscode || isSavingSpot) return;
    setIsSavingSpot(true);
    try {
      const parseCsv = (s: string) =>
        s
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean);

      await adminUpsertFoodSpot({
        passcode: verifiedPasscode,
        spot: {
          ...editingSpot,
          cuisine_type: parseCsv(editCuisineCsv),
          popular_items: parseCsv(editPopularCsv),
          tags: parseCsv(editTagsCsv),
        },
      });
      playSave();
      showToast(`Saved ${editingSpot.name} (${editingSpot.id})!`);
      setEditingSpot(null);
      await loadDashboardData(verifiedPasscode, queueFilter);
    } catch (err) {
      showToast(formatFriendlyError(err));
    } finally {
      setIsSavingSpot(false);
    }
  };

  const handleQuickToggleActive = async (spot: AdminFoodSpotRow) => {
    if (!verifiedPasscode) return;
    try {
      await adminUpsertFoodSpot({
        passcode: verifiedPasscode,
        spot: { ...spot, is_active: !spot.is_active },
      });
      playTap();
      showToast(`${spot.name} marked ${!spot.is_active ? 'active' : 'hidden'}.`);
      await loadDashboardData(verifiedPasscode, queueFilter);
    } catch (err) {
      showToast(formatFriendlyError(err));
    }
  };

  const filteredSpots = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return spots.filter((s) => {
      if (gateFilter !== 'All' && !s.nearest_gate.toLowerCase().includes(gateFilter.toLowerCase())) {
        return false;
      }
      if (!q) return true;
      return (
        s.id.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        s.street_address.toLowerCase().includes(q) ||
        s.popular_items.some((p) => p.toLowerCase().includes(q))
      );
    });
  }, [spots, searchQuery, gateFilter]);

  if (!verifiedPasscode) {
    return (
      <div className="min-h-[100dvh] w-full bg-[#F2E8D5] tinider-dot-backdrop flex items-center justify-center p-4">
        <form
          onSubmit={handleLogin}
          className="w-full max-w-[400px] rounded-[30px] bg-[#FFF8E9] border-[4px] border-[#382F27] shadow-[0_10px_0_#382F27] p-7 select-text"
        >
          <button
            type="button"
            onClick={() => {
              playTap();
              onExitAdmin();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FFFFFF] border-2 border-[#382F27] text-[13px] font-extrabold text-[#382F27] cursor-pointer"
          >
            <ArrowLeft size={15} />
            <span>Back to Tinider</span>
          </button>

          <div className="mt-5 flex items-center gap-3">
            <div className="w-[48px] h-[48px] rounded-[16px] bg-[#FFD84D] border-[3px] border-[#382F27] flex items-center justify-center text-[#382F27]">
              <Lock size={24} strokeWidth={2.6} />
            </div>
            <div>
              <h1 className="text-[26px] leading-none font-black text-[#382F27]">Admin Panel</h1>
              <p className="mt-1 text-[13px] font-bold text-[#796D61]">
                1-Click Stall & Price Verification
              </p>
            </div>
          </div>

          <div className="mt-5">
            <label className="block text-[13px] font-extrabold text-[#382F27] mb-1.5">
              Developer Passcode
            </label>
            <input
              type="password"
              required
              autoFocus
              value={passcodeInput}
              onChange={(e) => setPasscodeInput(e.target.value)}
              placeholder="Enter Supabase admin passcode"
              className="w-full h-[48px] px-4 rounded-[14px] bg-[#FFFFFF] border-[2.5px] border-[#382F27] text-[16px] font-bold text-[#382F27] outline-none focus:ring-2 focus:ring-[#FFD84D]"
            />
          </div>

          {authError && (
            <p className="mt-2.5 text-[13px] font-bold text-[#E74F44]">{authError}</p>
          )}

          <button
            type="submit"
            disabled={isAuthenticating || !passcodeInput.trim()}
            className="mt-5 w-full h-[54px] rounded-[16px] bg-[#FFD84D] border-[3px] border-[#382F27] shadow-[0_4px_0_#382F27] active:translate-y-[2px] active:shadow-[0_2px_0_#382F27] text-[17px] font-black text-[#382F27] cursor-pointer disabled:opacity-60"
          >
            {isAuthenticating ? 'Verifying...' : 'Unlock Dashboard'}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] w-full bg-[#F2E8D5] tinider-dot-backdrop p-3 md:p-6 select-text">
      <div className="max-w-[1040px] mx-auto rounded-[30px] bg-[#FFF8E9] border-[4px] border-[#382F27] shadow-[0_10px_0_#382F27] overflow-hidden">
        {/* Top Admin Header */}
        <header className="px-5 py-4 bg-[#FFD84D] border-b-[3px] border-[#382F27] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                playTap();
                onExitAdmin();
              }}
              className="w-[42px] h-[42px] rounded-full bg-[#FFF8E9] border-[2.5px] border-[#382F27] shadow-[0_3px_0_#382F27] flex items-center justify-center text-[#382F27] cursor-pointer"
              title="Back to Tinider App"
            >
              <ArrowLeft size={20} strokeWidth={2.6} />
            </button>
            <div>
              <div className="flex items-center gap-2">
                <ShieldCheck size={20} strokeWidth={2.6} />
                <h1 className="text-[22px] font-black text-[#382F27] leading-none">
                  Tinider Admin
                </h1>
              </div>
              <p className="mt-0.5 text-[12px] font-bold text-[#382F27]/80">
                {spots.length} total spots · {submissions.length} {queueFilter} submissions
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void loadDashboardData(verifiedPasscode, queueFilter)}
              className="px-3 py-2 rounded-[12px] bg-[#FFF8E9] border-2 border-[#382F27] text-[13px] font-extrabold text-[#382F27] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw size={14} className={isLoadingData ? 'animate-spin' : ''} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={() => {
                clearSavedAdminPasscode();
                setVerifiedPasscode('');
              }}
              className="px-3 py-2 rounded-[12px] bg-[#F3CACA] border-2 border-[#382F27] text-[13px] font-extrabold text-[#382F27] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut size={14} />
              <span>Lock</span>
            </button>
          </div>
        </header>

        {/* Primary Tabs */}
        <div className="px-5 pt-4 flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#382F27]/15 pb-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                playTap();
                setActiveTab('queue');
              }}
              className={`px-4 py-2 rounded-[14px] text-[14px] font-black border-[2.5px] transition-all cursor-pointer ${
                activeTab === 'queue'
                  ? 'bg-[#FFD84D] border-[#382F27] shadow-[0_3px_0_#382F27] text-[#382F27]'
                  : 'bg-[#FFFFFF] border-[#DFD3BE] text-[#796D61]'
              }`}
            >
              Pending Queue ({queueFilter === 'pending' ? submissions.length : '…'})
            </button>
            <button
              type="button"
              onClick={() => {
                playTap();
                setActiveTab('spots');
              }}
              className={`px-4 py-2 rounded-[14px] text-[14px] font-black border-[2.5px] transition-all cursor-pointer ${
                activeTab === 'spots'
                  ? 'bg-[#FFD84D] border-[#382F27] shadow-[0_3px_0_#382F27] text-[#382F27]'
                  : 'bg-[#FFFFFF] border-[#DFD3BE] text-[#796D61]'
              }`}
            >
              Live Stalls Editor ({spots.length})
            </button>
          </div>

          {activeTab === 'spots' && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  playTap();
                  triggerTextDownload(
                    'food_dataset.json',
                    generateDatasetJsonFromRows(spots),
                    'application/json'
                  );
                }}
                className="px-3 py-1.5 rounded-[12px] bg-[#A9F3D0] border-2 border-[#382F27] text-[12px] font-black text-[#382F27] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download size={14} />
                <span>Download food_dataset.json</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  playTap();
                  triggerTextDownload(
                    'seed_food_spots.sql',
                    generateSeedSqlFromRows(spots),
                    'text/sql'
                  );
                }}
                className="px-3 py-1.5 rounded-[12px] bg-[#D6EBCB] border-2 border-[#382F27] text-[12px] font-black text-[#382F27] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download size={14} />
                <span>Download seed_food_spots.sql</span>
              </button>
            </div>
          )}
        </div>

        {/* Body */}
        <div className="p-5">
          {isLoadingData && submissions.length === 0 && spots.length === 0 ? (
            <div className="py-16 flex justify-center">
              <TiniderSpinner size={42} />
            </div>
          ) : activeTab === 'queue' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Queue List */}
              <div className="lg:col-span-5 space-y-3">
                <div className="flex items-center gap-1.5">
                  {(['pending', 'approved', 'rejected'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setQueueFilter(st)}
                      className={`px-3 py-1 rounded-full text-[12px] font-extrabold border-2 capitalize cursor-pointer ${
                        queueFilter === st
                          ? 'bg-[#382F27] text-[#FFF8E9] border-[#382F27]'
                          : 'bg-[#FFFFFF] text-[#796D61] border-[#DFD3BE]'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>

                {submissions.length === 0 ? (
                  <div className="p-8 rounded-[20px] bg-[#FFFFFF] border-2 border-[#DFD3BE] text-center text-[14px] font-bold text-[#796D61]">
                    No {queueFilter} student submissions right now.
                  </div>
                ) : (
                  <div className="space-y-2.5 max-h-[560px] overflow-y-auto pr-1">
                    {submissions.map((sub) => {
                      const isSelected = selectedSub?.id === sub.id;
                      const badgeBg =
                        sub.submission_type === 'new_stall'
                          ? 'bg-[#FFD84D]'
                          : sub.submission_type === 'price_update'
                            ? 'bg-[#A9F3D0]'
                            : sub.submission_type === 'closed_report'
                              ? 'bg-[#F3CACA]'
                              : 'bg-[#D6EBCB]';

                      return (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => openSubmissionForReview(sub)}
                          className={`w-full text-left p-4 rounded-[18px] border-[2.5px] transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-[#FFD84D]/25 border-[#382F27] shadow-[0_4px_0_#382F27]'
                              : 'bg-[#FFFFFF] border-[#382F27] hover:bg-[#FFF8E9]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`px-2.5 py-0.5 rounded-full border-2 border-[#382F27] text-[11px] font-black uppercase ${badgeBg}`}
                            >
                              {sub.submission_type.replace('_', ' ')}
                            </span>
                            {sub.proposed_price_php !== null && (
                              <span className="text-[15px] font-black text-[#382F27]">
                                ₱{sub.proposed_price_php}
                              </span>
                            )}
                          </div>
                          <h3 className="mt-2 text-[17px] font-black text-[#382F27]">
                            {sub.stall_name}
                          </h3>
                          <p className="text-[12px] font-bold text-[#796D61]">
                            {sub.nearest_gate}
                            {sub.target_spot_id ? ` · ${sub.target_spot_id}` : ''}
                          </p>
                          {sub.details_note && (
                            <p className="mt-1.5 text-[12px] text-[#382F27] bg-[#FFF8E9] px-2.5 py-1.5 rounded-[10px] border border-[#382F27]/30">
                              “{sub.details_note}”
                            </p>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* 1-Click Review & Map Pin Pane */}
              <div className="lg:col-span-7">
                {!selectedSub ? (
                  <div className="h-full min-h-[300px] rounded-[22px] bg-[#FFFFFF] border-2 border-dashed border-[#796D61]/50 flex flex-col items-center justify-center p-6 text-center text-[#796D61]">
                    <MapPin size={36} className="mb-2 opacity-60" />
                    <p className="text-[15px] font-extrabold">
                      Select a student submission on the left to verify fields, drop a UST map pin, and publish in 1 click.
                    </p>
                  </div>
                ) : (
                  <div className="p-5 rounded-[22px] bg-[#FFFFFF] border-[3px] border-[#382F27] shadow-[0_5px_0_#382F27] space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="text-[19px] font-black text-[#382F27]">
                        Verify & Publish Submission
                      </h2>
                      <button
                        type="button"
                        onClick={() => setSelectedSub(null)}
                        className="text-[#796D61] hover:text-[#382F27] cursor-pointer"
                      >
                        <X size={20} />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div>
                        <label className="block text-[12px] font-extrabold mb-1">Spot ID</label>
                        <input
                          type="text"
                          value={reviewSpotId}
                          onChange={(e) => setReviewSpotId(e.target.value)}
                          className="w-full h-[38px] px-2.5 rounded-[10px] border-2 border-[#382F27] text-[13px] font-bold"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-[12px] font-extrabold mb-1">Stall Name</label>
                        <input
                          type="text"
                          value={reviewName}
                          onChange={(e) => setReviewName(e.target.value)}
                          className="w-full h-[38px] px-2.5 rounded-[10px] border-2 border-[#382F27] text-[13px] font-bold"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div>
                        <label className="block text-[12px] font-extrabold mb-1">Nearest Gate</label>
                        <input
                          type="text"
                          value={reviewGate}
                          onChange={(e) => setReviewGate(e.target.value)}
                          className="w-full h-[38px] px-2.5 rounded-[10px] border-2 border-[#382F27] text-[13px] font-bold"
                        />
                      </div>
                      <div>
                        <label className="block text-[12px] font-extrabold mb-1">Avg Meal (₱)</label>
                        <input
                          type="number"
                          value={reviewMeal}
                          onChange={(e) => setReviewMeal(Number(e.target.value))}
                          className="w-full h-[38px] px-2.5 rounded-[10px] border-2 border-[#382F27] text-[13px] font-bold"
                        />
                      </div>
                      <div>
                        <label className="block text-[12px] font-extrabold mb-1">Walk (min)</label>
                        <input
                          type="number"
                          value={reviewWalk}
                          onChange={(e) => setReviewWalk(Number(e.target.value))}
                          className="w-full h-[38px] px-2.5 rounded-[10px] border-2 border-[#382F27] text-[13px] font-bold"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[12px] font-extrabold mb-1">Street Address</label>
                        <input
                          type="text"
                          value={reviewAddress}
                          onChange={(e) => setReviewAddress(e.target.value)}
                          className="w-full h-[38px] px-2.5 rounded-[10px] border-2 border-[#382F27] text-[13px] font-bold"
                        />
                      </div>
                      <div>
                        <label className="block text-[12px] font-extrabold mb-1">Operating Hours</label>
                        <input
                          type="text"
                          value={reviewHours}
                          onChange={(e) => setReviewHours(e.target.value)}
                          className="w-full h-[38px] px-2.5 rounded-[10px] border-2 border-[#382F27] text-[13px] font-bold"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-center">
                      <div>
                        <label className="block text-[12px] font-extrabold mb-1">Popular Dish</label>
                        <input
                          type="text"
                          value={reviewPopular}
                          onChange={(e) => setReviewPopular(e.target.value)}
                          className="w-full h-[38px] px-2.5 rounded-[10px] border-2 border-[#382F27] text-[13px] font-bold"
                        />
                      </div>
                      <label className="inline-flex items-center gap-2 pt-4 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={reviewActive}
                          onChange={(e) => setReviewActive(e.target.checked)}
                          className="w-4 h-4 accent-[#382F27]"
                        />
                        <span className="text-[13px] font-extrabold text-[#382F27]">
                          Keep stall active in deck
                        </span>
                      </label>
                    </div>

                    {/* Interactive Pin Picker */}
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[12px] font-extrabold text-[#382F27]">
                          Click UST Map to Drop / Adjust Pin
                        </span>
                        <span className="text-[11px] font-bold text-[#796D61]">
                          {reviewLat?.toFixed(5) ?? '—'}, {reviewLng?.toFixed(5) ?? '—'}
                        </span>
                      </div>
                      <AdminPinPickerMap
                        lat={reviewLat}
                        lng={reviewLng}
                        onChange={(lat, lng) => {
                          setReviewLat(lat);
                          setReviewLng(lng);
                        }}
                      />
                    </div>

                    {queueFilter === 'pending' && (
                      <div className="pt-2 flex flex-wrap items-center justify-end gap-2.5">
                        <button
                          type="button"
                          disabled={isReviewBusy}
                          onClick={() => void handleReviewAction('reject')}
                          className="px-4 py-2.5 rounded-[14px] bg-[#F3CACA] border-2 border-[#382F27] text-[14px] font-black text-[#382F27] inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <X size={16} />
                          <span>Reject</span>
                        </button>
                        <button
                          type="button"
                          disabled={isReviewBusy}
                          onClick={() => void handleReviewAction('approve')}
                          className="px-5 py-2.5 rounded-[14px] bg-[#A9F3D0] border-2 border-[#382F27] shadow-[0_3px_0_#382F27] text-[14px] font-black text-[#382F27] inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Check size={16} strokeWidth={2.8} />
                          <span>{isReviewBusy ? 'Publishing...' : 'Approve & Publish Live'}</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* Tab 2 — Live Stalls Editor */
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
                  <div className="relative flex-1 max-w-[320px]">
                    <Search
                      size={16}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-[#796D61]"
                    />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search ID, stall, dish, street..."
                      className="w-full h-[40px] pl-9 pr-3 rounded-[12px] bg-[#FFFFFF] border-2 border-[#382F27] text-[13px] font-bold outline-none"
                    />
                  </div>
                  <select
                    value={gateFilter}
                    onChange={(e) => setGateFilter(e.target.value)}
                    className="h-[40px] px-3 rounded-[12px] bg-[#FFFFFF] border-2 border-[#382F27] text-[13px] font-extrabold outline-none"
                  >
                    <option value="All">All Gates</option>
                    <option value="Dapitan">Dapitan</option>
                    <option value="Noval">P. Noval</option>
                    <option value="Lacson">Lacson</option>
                    <option value="España">España</option>
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => openSpotEditor()}
                  className="px-4 py-2 rounded-[14px] bg-[#FFD84D] border-2 border-[#382F27] shadow-[0_3px_0_#382F27] text-[13px] font-black text-[#382F27] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus size={16} strokeWidth={2.8} />
                  <span>Add New Stall</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[540px] overflow-y-auto pr-1">
                {filteredSpots.map((spot) => (
                  <div
                    key={spot.id}
                    className={`p-4 rounded-[18px] border-[2.5px] border-[#382F27] flex items-start justify-between gap-3 ${
                      spot.is_active ? 'bg-[#FFFFFF]' : 'bg-[#E8E0D2]/70 opacity-80'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-black px-2 py-0.5 rounded-full bg-[#FFF8E9] border border-[#382F27]">
                          {spot.id}
                        </span>
                        <span className="text-[14px] font-black text-[#382F27]">
                          ₱{spot.average_meal}
                        </span>
                      </div>
                      <h3 className="mt-1 text-[16px] font-black text-[#382F27] truncate">
                        {spot.name}
                      </h3>
                      <p className="text-[12px] font-bold text-[#796D61] truncate">
                        {spot.nearest_gate} · {spot.walking_time_minutes}m · {spot.street_address}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleQuickToggleActive(spot)}
                        className={`px-2.5 py-1 rounded-full border-2 border-[#382F27] text-[11px] font-black cursor-pointer ${
                          spot.is_active ? 'bg-[#A9F3D0]' : 'bg-[#F3CACA]'
                        }`}
                      >
                        {spot.is_active ? 'Active' : 'Hidden'}
                      </button>
                      <button
                        type="button"
                        onClick={() => openSpotEditor(spot)}
                        className="w-[34px] h-[34px] rounded-full bg-[#FFF8E9] border-2 border-[#382F27] flex items-center justify-center text-[#382F27] cursor-pointer"
                        title="Edit stall"
                      >
                        <Edit3 size={15} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Inline Upsert Spot Modal */}
      {editingSpot && (
        <div className="fixed inset-0 z-50 bg-[#382F27]/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveSpotModal}
            role="dialog"
            aria-modal="true"
            className="w-full max-w-[540px] max-h-[90dvh] overflow-y-auto rounded-[26px] bg-[#FFF8E9] border-[3.5px] border-[#382F27] shadow-[0_8px_0_#382F27] p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-[20px] font-black text-[#382F27]">
                Edit Stall · {editingSpot.id}
              </h2>
              <button
                type="button"
                onClick={() => setEditingSpot(null)}
                className="w-[34px] h-[34px] rounded-full bg-[#FFFFFF] border-2 border-[#382F27] flex items-center justify-center cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[12px] font-extrabold mb-1">Spot ID *</label>
                <input
                  type="text"
                  required
                  value={editingSpot.id}
                  onChange={(e) => setEditingSpot({ ...editingSpot, id: e.target.value })}
                  className="w-full h-[38px] px-2.5 rounded-[10px] bg-[#FFFFFF] border-2 border-[#382F27] text-[13px] font-bold"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[12px] font-extrabold mb-1">Name *</label>
                <input
                  type="text"
                  required
                  value={editingSpot.name}
                  onChange={(e) => setEditingSpot({ ...editingSpot, name: e.target.value })}
                  className="w-full h-[38px] px-2.5 rounded-[10px] bg-[#FFFFFF] border-2 border-[#382F27] text-[13px] font-bold"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[12px] font-extrabold mb-1">Nearest Gate *</label>
                <input
                  type="text"
                  required
                  value={editingSpot.nearest_gate}
                  onChange={(e) => setEditingSpot({ ...editingSpot, nearest_gate: e.target.value })}
                  className="w-full h-[38px] px-2.5 rounded-[10px] bg-[#FFFFFF] border-2 border-[#382F27] text-[13px] font-bold"
                />
              </div>
              <div>
                <label className="block text-[12px] font-extrabold mb-1">Operating Hours *</label>
                <input
                  type="text"
                  required
                  value={editingSpot.operating_hours}
                  onChange={(e) =>
                    setEditingSpot({ ...editingSpot, operating_hours: e.target.value })
                  }
                  className="w-full h-[38px] px-2.5 rounded-[10px] bg-[#FFFFFF] border-2 border-[#382F27] text-[13px] font-bold"
                />
              </div>
            </div>

            <div>
              <label className="block text-[12px] font-extrabold mb-1">Street Address *</label>
              <input
                type="text"
                required
                value={editingSpot.street_address}
                onChange={(e) =>
                  setEditingSpot({ ...editingSpot, street_address: e.target.value })
                }
                className="w-full h-[38px] px-2.5 rounded-[10px] bg-[#FFFFFF] border-2 border-[#382F27] text-[13px] font-bold"
              />
            </div>

            <div className="grid grid-cols-4 gap-2">
              <div>
                <label className="block text-[11px] font-extrabold mb-1">Min ₱</label>
                <input
                  type="number"
                  value={editingSpot.price_min}
                  onChange={(e) =>
                    setEditingSpot({ ...editingSpot, price_min: Number(e.target.value) })
                  }
                  className="w-full h-[38px] px-2 rounded-[10px] bg-[#FFFFFF] border-2 border-[#382F27] text-[13px] font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-extrabold mb-1">Avg ₱</label>
                <input
                  type="number"
                  value={editingSpot.average_meal}
                  onChange={(e) =>
                    setEditingSpot({ ...editingSpot, average_meal: Number(e.target.value) })
                  }
                  className="w-full h-[38px] px-2 rounded-[10px] bg-[#FFFFFF] border-2 border-[#382F27] text-[13px] font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-extrabold mb-1">Max ₱</label>
                <input
                  type="number"
                  value={editingSpot.price_max}
                  onChange={(e) =>
                    setEditingSpot({ ...editingSpot, price_max: Number(e.target.value) })
                  }
                  className="w-full h-[38px] px-2 rounded-[10px] bg-[#FFFFFF] border-2 border-[#382F27] text-[13px] font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-extrabold mb-1">Walk (m)</label>
                <input
                  type="number"
                  value={editingSpot.walking_time_minutes}
                  onChange={(e) =>
                    setEditingSpot({
                      ...editingSpot,
                      walking_time_minutes: Number(e.target.value),
                    })
                  }
                  className="w-full h-[38px] px-2 rounded-[10px] bg-[#FFFFFF] border-2 border-[#382F27] text-[13px] font-bold"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[12px] font-extrabold mb-1">
                  Popular Items (comma-separated)
                </label>
                <input
                  type="text"
                  value={editPopularCsv}
                  onChange={(e) => setEditPopularCsv(e.target.value)}
                  className="w-full h-[38px] px-2.5 rounded-[10px] bg-[#FFFFFF] border-2 border-[#382F27] text-[13px] font-bold"
                />
              </div>
              <div>
                <label className="block text-[12px] font-extrabold mb-1">
                  Cuisine Types (comma-separated)
                </label>
                <input
                  type="text"
                  value={editCuisineCsv}
                  onChange={(e) => setEditCuisineCsv(e.target.value)}
                  className="w-full h-[38px] px-2.5 rounded-[10px] bg-[#FFFFFF] border-2 border-[#382F27] text-[13px] font-bold"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[12px] font-extrabold mb-1">
                  Tags (comma-separated)
                </label>
                <input
                  type="text"
                  value={editTagsCsv}
                  onChange={(e) => setEditTagsCsv(e.target.value)}
                  className="w-full h-[38px] px-2.5 rounded-[10px] bg-[#FFFFFF] border-2 border-[#382F27] text-[13px] font-bold"
                />
              </div>
              <div>
                <label className="block text-[12px] font-extrabold mb-1">Image URL</label>
                <input
                  type="text"
                  value={editingSpot.image_url ?? ''}
                  onChange={(e) =>
                    setEditingSpot({ ...editingSpot, image_url: e.target.value || null })
                  }
                  placeholder="/images/foodspots/..."
                  className="w-full h-[38px] px-2.5 rounded-[10px] bg-[#FFFFFF] border-2 border-[#382F27] text-[13px] font-bold"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-[12px] font-extrabold text-[#382F27]">
                  Click Map to Set Coordinates
                </span>
                <span className="text-[11px] font-bold text-[#796D61]">
                  {editingSpot.latitude?.toFixed(5) ?? '—'}, {editingSpot.longitude?.toFixed(5) ?? '—'}
                </span>
              </div>
              <AdminPinPickerMap
                lat={editingSpot.latitude}
                lng={editingSpot.longitude}
                onChange={(lat, lng) =>
                  setEditingSpot({ ...editingSpot, latitude: lat, longitude: lng })
                }
              />
            </div>

            <div className="pt-2 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingSpot(null)}
                className="px-4 py-2 rounded-[12px] text-[14px] font-extrabold text-[#796D61] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSavingSpot}
                className="px-5 py-2.5 rounded-[14px] bg-[#FFD84D] border-2 border-[#382F27] shadow-[0_3px_0_#382F27] text-[14px] font-black text-[#382F27] cursor-pointer"
              >
                {isSavingSpot ? 'Saving...' : 'Save Stall'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

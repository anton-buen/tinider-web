import React, { useEffect, useMemo, useState } from 'react';
import L from 'leaflet';
import { MapContainer, Marker, Polyline, Popup, TileLayer, useMap } from 'react-leaflet';
import { ExternalLink, MapPin } from 'lucide-react';
import type { FoodSpot } from '../types/tinider';
import { getGateCoordinates } from '../utils/ustCoordinates';

interface WalkCardMapProps {
  gate: string;
  spot: FoodSpot;
}

const FitRouteBounds: React.FC<{
  gatePos: [number, number];
  spotPos: [number, number];
}> = ({ gatePos, spotPos }) => {
  const map = useMap();

  useEffect(() => {
    const bounds = L.latLngBounds([gatePos, spotPos]);
    map.fitBounds(bounds, { padding: [34, 34], maxZoom: 17, animate: false });
  }, [map, gatePos, spotPos]);

  return null;
};

export const WalkCardMap: React.FC<WalkCardMapProps> = ({ gate, spot }) => {
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine
  );
  const [tileFailed, setTileFailed] = useState(false);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setTileFailed(false);
    };
    const handleOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    setTileFailed(false);
  }, [spot.id, gate]);

  const gateCoords = useMemo(() => getGateCoordinates(gate), [gate]);

  const hasValidSpotCoords =
    typeof spot.latitude === 'number' &&
    Number.isFinite(spot.latitude) &&
    typeof spot.longitude === 'number' &&
    Number.isFinite(spot.longitude);

  const gateIcon = useMemo(
    () =>
      L.divIcon({
        className: 'tinider-gate-pin',
        html: `<div style="width:30px;height:30px;border-radius:9999px;background:#A9F3D0;border:3px solid #382F27;box-shadow:0 3px 0 #382F27;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:12px;color:#382F27;">G</div>`,
        iconSize: [30, 30],
        iconAnchor: [15, 15],
      }),
    []
  );

  const spotIcon = useMemo(
    () =>
      L.divIcon({
        className: 'tinider-spot-pin',
        html: `<div style="width:34px;height:34px;border-radius:9999px;background:#FFD84D;border:3px solid #382F27;box-shadow:0 3px 0 #382F27;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:15px;color:#382F27;">🍴</div>`,
        iconSize: [34, 34],
        iconAnchor: [17, 17],
      }),
    []
  );

  const cleanSpotName = spot.name.replace(/ \(.+\)$/, '');

  const googleMapsUrl = hasValidSpotCoords
    ? `https://www.google.com/maps/dir/?api=1&destination=${spot.latitude},${spot.longitude}&travelmode=walking`
    : `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
        `${cleanSpotName}, ${spot.streetAddress}`
      )}&travelmode=walking`;

  const showOfflineFallback = !isOnline || !hasValidSpotCoords || tileFailed;

  const gatePos: [number, number] = [gateCoords.lat, gateCoords.lng];
  const spotPos: [number, number] = hasValidSpotCoords
    ? [spot.latitude as number, spot.longitude as number]
    : gatePos;

  return (
    <div>
      {showOfflineFallback ? (
        <div
          data-testid="walkcard-offline-fallback"
          className="h-[170px] w-full rounded-[16px] bg-[#D6EBCB] border-2 border-[#382F27] flex flex-col items-center justify-center text-[#382F27] px-4 text-center"
        >
          <MapPin size={64} strokeWidth={2.3} />
        </div>
      ) : (
        <div
          data-testid="walkcard-interactive-map"
          className="walkcard-leaflet-container h-[185px] w-full rounded-[16px] border-2 border-[#382F27] overflow-hidden bg-[#D6EBCB] relative"
        >
          <MapContainer
            center={spotPos}
            zoom={16}
            scrollWheelZoom={false}
            zoomControl={false}
            zoomAnimation={false}
            className="h-full w-full"
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              eventHandlers={{
                tileerror: () => {
                  setTileFailed(true);
                },
              }}
            />
            <FitRouteBounds gatePos={gatePos} spotPos={spotPos} />
            <Polyline
              positions={[gatePos, spotPos]}
              pathOptions={{
                color: '#382F27',
                weight: 4,
                dashArray: '8, 8',
                opacity: 0.9,
              }}
            />
            <Marker position={gatePos} icon={gateIcon}>
              <Popup>{gate} Gate (UST)</Popup>
            </Marker>
            <Marker position={spotPos} icon={spotIcon}>
              <Popup>{cleanSpotName}</Popup>
            </Marker>
          </MapContainer>
        </div>
      )}

      <a
        href={googleMapsUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-3 w-full h-[42px] rounded-[14px] bg-[#FFF8E9] border-2 border-[#382F27] shadow-[0_3px_0_#382F27] px-3 flex items-center justify-center gap-2 text-[14px] font-extrabold text-[#382F27] no-underline active:translate-y-[1px] active:shadow-[0_2px_0_#382F27] transition-transform"
      >
        <span>Open in Google Maps</span>
        <ExternalLink size={16} strokeWidth={2.5} />
      </a>
    </div>
  );
};

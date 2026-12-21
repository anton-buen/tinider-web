import React, { useEffect, useState } from 'react';
import { Coffee, Drumstick, Soup, Utensils } from 'lucide-react';
import type { FoodSpot } from '../types/tinider';
import { resolveFoodSpotImageUrl } from '../utils/foodImageLookup';
import { TiniderColors } from '../theme/tiniderTheme';

interface FoodImagePlaceholderProps {
  spot: FoodSpot;
}

const BACKGROUNDS = [
  TiniderColors.yellow,
  TiniderColors.mint,
  TiniderColors.green,
  TiniderColors.pink,
] as const;

function getDeterministicBg(spotId: string): string {
  let sum = 0;
  for (let i = 0; i < spotId.length; i++) {
    sum += spotId.charCodeAt(i);
  }
  return BACKGROUNDS[sum % BACKGROUNDS.length];
}

export const FoodImagePlaceholder: React.FC<FoodImagePlaceholderProps> = ({ spot }) => {
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    setImageFailed(false);
  }, [spot.id, spot.imageUrl]);

  const resolvedUrl = resolveFoodSpotImageUrl(spot.id, spot.imageUrl);

  if (resolvedUrl && !imageFailed) {
    return (
      <img
        src={resolvedUrl}
        alt={spot.name}
        draggable={false}
        onError={() => setImageFailed(true)}
        className="w-full h-full object-cover block select-none pointer-events-none"
      />
    );
  }

  const cuisines = spot.cuisineType.join(' ').toLowerCase();
  let IconComponent = Utensils;
  if (cuisines.includes('dimsum') || cuisines.includes('chinese') || cuisines.includes('noodle')) {
    IconComponent = Soup;
  } else if (cuisines.includes('coffee') || cuisines.includes('dessert')) {
    IconComponent = Coffee;
  } else if (cuisines.includes('chicken') || cuisines.includes('wings')) {
    IconComponent = Drumstick;
  }

  const displayName = spot.name.replace(/ \(.+\)$/, '');
  const bgColor = getDeterministicBg(spot.id);

  return (
    <div
      style={{ backgroundColor: bgColor }}
      className="w-full h-full p-4 flex items-center justify-center overflow-hidden relative"
    >
      <div className="relative w-[220px] h-[220px] flex items-center justify-center">
        <div
          aria-hidden="true"
          className="absolute inset-0 rounded-full bg-[#FFF8E9]/55"
        />
        <div className="relative z-10 flex flex-col items-center text-center px-3">
          <div className="w-[100px] h-[100px] rounded-full bg-[#FFF8E9] flex items-center justify-center text-[#382F27]">
            <IconComponent size={54} strokeWidth={2.2} />
          </div>
          <p className="mt-3 text-[20px] font-black text-[#382F27] leading-tight line-clamp-2">
            {displayName}
          </p>
          <p className="mt-1 text-[13px] font-bold text-[#796D61]">
            Photo coming soon
          </p>
        </div>
      </div>
    </div>
  );
};

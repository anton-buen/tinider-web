import React, { useEffect, useState } from 'react';
import { Coffee, Drumstick, Soup, Utensils } from 'lucide-react';
import { TiniderColors } from '../theme/tiniderTheme';
import type { FoodSpot } from '../types/tinider';
import { resolveFoodSpotImageUrl } from '../utils/foodImageLookup';

export interface FoodImageProps {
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

export const FoodImage: React.FC<FoodImageProps> = ({ spot }) => {
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    setImageFailed(false);
  }, [spot.id, spot.imageUrl]);

  const resolvedUrl = resolveFoodSpotImageUrl(spot.id, spot.imageUrl);
  const isCuisinePreview = Boolean(resolvedUrl && resolvedUrl.startsWith('/images/cuisines/'));

  if (resolvedUrl && !imageFailed) {
    return (
      <div className="w-full h-full relative overflow-hidden">
        <img
          src={resolvedUrl}
          alt={spot.name}
          draggable={false}
          onError={() => setImageFailed(true)}
          className="w-full h-full object-cover block select-none pointer-events-none"
        />
        {isCuisinePreview && (
          <span className="pointer-events-none select-none absolute bottom-3 right-3 px-2.5 py-1 rounded-full bg-[#FFF8E9]/95 backdrop-blur-sm border-[1.5px] border-[#382F27] shadow-[0_2px_0_#382F27] text-[11px] font-extrabold text-[#382F27] leading-none">
            Dish preview
          </span>
        )}
      </div>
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

export const FoodImagePlaceholder = FoodImage;

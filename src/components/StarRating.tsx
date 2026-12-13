import { Star } from 'lucide-react';
import { clampRating, formatRating } from '../utils/reviewLogic';

interface StarRatingProps {
  value: number;
  onChange?: (next: number) => void;
  size?: 'sm' | 'md' | 'lg';
  showNumeric?: boolean;
  labelPrefix?: string;
}

export function StarRating({
  value,
  onChange,
  size = 'sm',
  showNumeric = true,
  labelPrefix = 'Rate',
}: StarRatingProps) {
  const safeValue = clampRating(value);
  const interactive = typeof onChange === 'function';

  const iconClass =
    size === 'lg' ? 'w-5 h-5' : size === 'md' ? 'w-4 h-4' : 'w-3.5 h-3.5';

  const renderStarVisual = (starIndex: number) => {
    const filled = safeValue >= starIndex;
    const half = !filled && safeValue >= starIndex - 0.5;

    if (half) {
      return (
        <span className="relative inline-flex items-center justify-center">
          <Star className={`${iconClass} text-[#D4D2CA]`} strokeWidth={1.75} />
          <span className="absolute inset-0 overflow-hidden w-1/2">
            <Star
              className={`${iconClass} text-[#B8860B] fill-[#B8860B]`}
              strokeWidth={1.75}
            />
          </span>
        </span>
      );
    }

    return (
      <Star
        className={`${iconClass} ${
          filled ? 'text-[#B8860B] fill-[#B8860B]' : 'text-[#D4D2CA]'
        }`}
        strokeWidth={1.75}
      />
    );
  };

  if (!interactive) {
    return (
      <div
        className="inline-flex items-center gap-1.5"
        aria-label={`Rated ${formatRating(safeValue)} out of 5 stars`}
      >
        <div className="inline-flex items-center gap-0.5" aria-hidden="true">
          {[1, 2, 3, 4, 5].map((starIndex) => (
            <span key={starIndex}>{renderStarVisual(starIndex)}</span>
          ))}
        </div>
        {showNumeric && (
          <span className="text-xs font-medium text-[#5C5C59] tabular-nums">
            {formatRating(safeValue)}
          </span>
        )}
      </div>
    );
  }

  return (
    <div className="inline-flex items-center gap-2 flex-wrap">
      <div className="inline-flex items-center gap-0.5" role="group" aria-label="Star rating">
        {[1, 2, 3, 4, 5].map((starIndex) => (
          <button
            key={starIndex}
            type="button"
            onClick={() => {
              // Clicking the exact current whole star toggles to half-star below (e.g. 5 -> 4.5)
              if (safeValue === starIndex) {
                onChange(starIndex - 0.5);
              } else {
                onChange(starIndex);
              }
            }}
            aria-label={`${labelPrefix} ${starIndex} out of 5 stars`}
            aria-pressed={safeValue >= starIndex - 0.5}
            className="p-1.5 rounded-md hover:bg-[#EFECE6] transition-colors cursor-pointer"
          >
            {renderStarVisual(starIndex)}
          </button>
        ))}
      </div>
      {showNumeric && (
        <span className="text-sm font-medium text-[#141413] tabular-nums">
          {formatRating(safeValue)} / 5
        </span>
      )}
    </div>
  );
}

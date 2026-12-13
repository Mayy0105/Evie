import { Bookmark } from 'lucide-react';
import type { Category, Review } from '../types/review';
import { CoverArt } from './CoverArt';
import { StarRating } from './StarRating';

interface ReviewCardProps {
  review: Review;
  category?: Category;
  pointCount: number;
  onOpen: (reviewId: string) => void;
}

export function ReviewCard({ review, category, pointCount, onOpen }: ReviewCardProps) {
  const categoryName = category?.name || 'Review';

  return (
    <article className="group flex flex-col">
      <button
        type="button"
        onClick={() => onOpen(review.id)}
        aria-label={`Open review for ${review.title}`}
        className="text-left flex flex-col flex-1 focus-visible:outline-2 focus-visible:outline-[#C83E2B] focus-visible:outline-offset-4 rounded-xl cursor-pointer"
      >
        <div className="relative w-full overflow-hidden rounded-xl border border-[#E6E5E1] bg-white transition-transform duration-200 ease-out group-hover:-translate-y-0.5">
          <CoverArt
            title={review.title}
            creator={review.creator}
            categoryName={categoryName}
            coverUrl={review.coverUrl}
            coverTone={review.coverTone}
            size="card"
          />
          {review.favorite && (
            <span
              className="absolute top-3 right-3 p-1.5 rounded-md bg-white/90 text-[#C83E2B] backdrop-blur-xs"
              aria-label="Favorite"
            >
              <Bookmark className="w-3.5 h-3.5 fill-current" />
            </span>
          )}
        </div>

        <div className="pt-3.5 space-y-1.5 flex-1 flex flex-col">
          {/* Clean unboxed metadata with typographic separators */}
          <div className="flex items-center gap-1.5 text-xs text-[#6B6B67] truncate">
            <span className="truncate">{categoryName}</span>
            {review.subcategory && (
              <>
                <span aria-hidden="true">·</span>
                <span className="truncate">{review.subcategory}</span>
              </>
            )}
            {review.year && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums shrink-0">{review.year}</span>
              </>
            )}
          </div>

          <h3 className="font-editorial text-lg font-semibold leading-snug text-[#141413] group-hover:text-[#C83E2B] transition-colors line-clamp-2">
            {review.title}
          </h3>

          {review.creator && (
            <p className="text-xs text-[#5C5C59] truncate">{review.creator}</p>
          )}

          <div className="pt-0.5 flex items-center justify-between gap-2">
            <StarRating value={review.rating} size="sm" />
            <span className="text-xs text-[#6B6B67] tabular-nums whitespace-nowrap">
              {pointCount} {pointCount === 1 ? 'note' : 'notes'}
            </span>
          </div>

          {(review.summary || review.reviewText) && (
            <p className="pt-1 text-xs leading-relaxed text-[#5C5C59] line-clamp-2">
              {review.summary || review.reviewText}
            </p>
          )}
        </div>
      </button>
    </article>
  );
}

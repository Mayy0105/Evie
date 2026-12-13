import { ArrowRight, Plus } from 'lucide-react';
import type { Category, Review } from '../types/review';
import { CoverArt } from './CoverArt';

interface CategoriesOverviewProps {
  categories: Category[];
  reviews: Review[];
  onSelectCategory: (categoryId: string) => void;
  onSelectSubcategory: (categoryId: string, subcategory: string) => void;
  onOpenReview: (reviewId: string) => void;
  onOpenNewCategory: () => void;
}

export function CategoriesOverview({
  categories,
  reviews,
  onSelectCategory,
  onSelectSubcategory,
  onOpenReview,
  onOpenNewCategory,
}: CategoriesOverviewProps) {
  return (
    <div className="space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-[#E6E5E1]">
        <div className="space-y-1.5">
          <h1 className="font-editorial text-3xl sm:text-4xl font-semibold tracking-tight text-[#141413]">
            Categories &amp; Shelves
          </h1>
          <p className="text-sm text-[#5C5C59]">
            Browse your collection by medium and dive into subcategory shelves.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenNewCategory}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-[#141413] bg-white border border-[#D4D2CA] rounded-lg hover:bg-[#EFECE6] transition-colors cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Category</span>
        </button>
      </div>

      <div className="divide-y divide-[#E6E5E1]">
        {categories.map((cat) => {
          const catReviews = reviews.filter((r) => r.categoryId === cat.id);
          return (
            <section key={cat.id} className="py-8 first:pt-2 space-y-5">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-baseline gap-3">
                    <button
                      type="button"
                      onClick={() => onSelectCategory(cat.id)}
                      className="font-editorial text-2xl font-semibold text-[#141413] hover:text-[#C83E2B] transition-colors cursor-pointer"
                    >
                      {cat.name}
                    </button>
                    <span className="text-xs text-[#6B6B67] tabular-nums">
                      {catReviews.length} {catReviews.length === 1 ? 'entry' : 'entries'}
                    </span>
                  </div>
                  <p className="text-xs text-[#6B6B67]">
                    Pointwise notes default: {cat.defaultPointwiseTitle}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectCategory(cat.id)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#C83E2B] hover:text-[#A12E1F] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>Open shelf</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Subcategory interactive buttons */}
              {cat.subcategories.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  {cat.subcategories.map((sub) => {
                    const count = catReviews.filter(
                      (r) => r.subcategory.toLowerCase() === sub.toLowerCase()
                    ).length;
                    return (
                      <button
                        key={sub}
                        type="button"
                        onClick={() => onSelectSubcategory(cat.id, sub)}
                        className="px-3 py-1.5 text-xs font-medium text-[#3A3A38] bg-white border border-[#DFDDD7] rounded-lg hover:border-[#141413] hover:text-[#141413] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {sub}{' '}
                        <span className="text-[#7A7A75] tabular-nums ml-1">{count}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Cover thumbnails preview row */}
              {catReviews.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-4">
                  {catReviews.slice(0, 5).map((rev) => (
                    <button
                      key={rev.id}
                      type="button"
                      onClick={() => onOpenReview(rev.id)}
                      aria-label={`Open ${rev.title} in ${cat.name}`}
                      className="group text-left space-y-2 cursor-pointer"
                    >
                      <div className="overflow-hidden rounded-lg border border-[#E6E5E1] bg-white">
                        <CoverArt
                          title={rev.title}
                          creator={rev.creator}
                          categoryName={cat.name}
                          coverUrl={rev.coverUrl}
                          coverTone={rev.coverTone}
                          size="thumb"
                        />
                      </div>
                      <p className="text-xs font-medium text-[#141413] group-hover:text-[#C83E2B] truncate">
                        {rev.title}
                      </p>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#6B6B67]">
                  No reviews in {cat.name} yet.
                </p>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}

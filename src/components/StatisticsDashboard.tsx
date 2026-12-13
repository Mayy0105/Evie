import { useMemo, useState } from 'react';
import { ArrowRight, BookOpen, Clock, Film, Plus, Star } from 'lucide-react';
import type { Category, PointwiseItem, Review } from '../types/review';
import {
  computeLibraryStatistics,
  formatDuration,
} from '../utils/statsLogic';

type StatsScope = 'all' | 'favorites' | 'top-rated';

interface StatisticsDashboardProps {
  categories: Category[];
  reviews: Review[];
  points: PointwiseItem[];
  onSelectCategory: (categoryId: string) => void;
  onOpenReview: (reviewId: string) => void;
  onNewReview: () => void;
}

export function StatisticsDashboard({
  categories,
  reviews,
  points,
  onSelectCategory,
  onOpenReview,
  onNewReview,
}: StatisticsDashboardProps) {
  const [scope, setScope] = useState<StatsScope>('all');

  const scopedReviews = useMemo(() => {
    if (scope === 'favorites') return reviews.filter((r) => r.favorite);
    if (scope === 'top-rated') return reviews.filter((r) => r.rating >= 4.5);
    return reviews;
  }, [reviews, scope]);

  const stats = useMemo(
    () => computeLibraryStatistics(categories, scopedReviews, points),
    [categories, scopedReviews, points]
  );

  const activeCategoriesCount = stats.categoryStats.filter((c) => c.count > 0).length;
  const maxRatingBucket = Math.max(1, ...stats.ratingDistribution.map((b) => b.count));

  return (
    <div className="px-4 sm:px-8 py-8 max-w-6xl space-y-8">
      {/* Header & Scope Filter */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 pb-6 border-b border-[#E6E5E1]">
        <div className="space-y-1.5">
          <h1 className="font-editorial text-3xl sm:text-4xl font-semibold tracking-tight text-[#141413] [text-wrap:balance]">
            Statistics
          </h1>
          <p className="text-sm text-[#5C5C59]">
            Overview of reviewed works, category ratings, and reading or viewing time invested.
          </p>
        </div>

        <div
          role="group"
          aria-label="Filter statistics scope"
          className="inline-flex items-center gap-1 p-1 bg-[#EFECE6] rounded-lg self-start md:self-auto"
        >
          {(
            [
              { id: 'all', label: 'All Entries' },
              { id: 'favorites', label: 'Favorites' },
              { id: 'top-rated', label: 'Rated 4.5+' },
            ] as { id: StatsScope; label: string }[]
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setScope(item.id)}
              aria-pressed={scope === item.id}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                scope === item.id
                  ? 'bg-white text-[#141413] shadow-2xs'
                  : 'text-[#5C5C59] hover:text-[#141413]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {stats.totalReviewed === 0 ? (
        <div className="py-16 px-6 text-center bg-white border border-[#E6E5E1] rounded-2xl space-y-4">
          <p className="font-editorial text-xl font-semibold text-[#141413]">
            No entries in this summary yet
          </p>
          <p className="text-sm text-[#5C5C59] max-w-md mx-auto">
            {scope === 'all'
              ? 'Log your first book, movie, manga, anime, or restaurant review to populate your personal archive statistics.'
              : 'No reviews match the selected filter. Switch back to All Entries or add a new review.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            {scope !== 'all' && (
              <button
                type="button"
                onClick={() => setScope('all')}
                className="px-4 py-2 text-xs font-medium text-[#141413] bg-[#F8F8F7] border border-[#D4D2CA] rounded-lg hover:bg-[#EFECE6] cursor-pointer whitespace-nowrap"
              >
                Show All Entries
              </button>
            )}
            <button
              type="button"
              onClick={onNewReview}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#C83E2B] rounded-lg hover:bg-[#A83121] cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Log First Review</span>
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* 4-Column Architectural KPI Strip */}
          <section aria-label="Summary metrics">
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 bg-white border border-[#E6E5E1] rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-[#E6E5E1]">
              <div className="p-5 space-y-1.5">
                <p className="text-xs font-medium text-[#6B6B67]">Total Items Reviewed</p>
                <p
                  data-testid="stat-total-reviewed"
                  className="font-editorial text-3xl font-semibold text-[#141413] tabular-nums"
                >
                  {stats.totalReviewed}
                </p>
                <p className="text-xs text-[#6B6B67] tabular-nums">
                  Across {activeCategoriesCount}{' '}
                  {activeCategoriesCount === 1 ? 'category' : 'categories'} · {stats.totalPointsLogged}{' '}
                  {stats.totalPointsLogged === 1 ? 'note' : 'notes'}
                </p>
              </div>

              <div className="p-5 space-y-1.5">
                <p className="text-xs font-medium text-[#6B6B67]">Overall Average Rating</p>
                <div className="flex items-baseline gap-2">
                  <p
                    data-testid="stat-average-rating"
                    className="font-editorial text-3xl font-semibold text-[#141413] tabular-nums"
                  >
                    {stats.overallAverageRating !== null
                      ? stats.overallAverageRating.toFixed(2)
                      : '—'}
                  </p>
                  <span className="inline-flex items-center gap-1 text-xs text-[#B8860B] font-medium">
                    <Star className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                    <span className="tabular-nums">/ 5.0</span>
                  </span>
                </div>
                <p className="text-xs text-[#6B6B67] tabular-nums">
                  {stats.fiveStarCount} five-star · {stats.totalFavorites} saved favorites
                </p>
              </div>

              <div className="p-5 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-medium text-[#6B6B67]">
                  <span>Reading Time</span>
                  <BookOpen className="w-3.5 h-3.5 text-[#8E8E88]" aria-hidden="true" />
                </div>
                <p
                  data-testid="stat-reading-time"
                  className="font-editorial text-3xl font-semibold text-[#141413] tabular-nums"
                >
                  {formatDuration(stats.readingMinutes)}
                </p>
                <p className="text-xs text-[#6B6B67] tabular-nums">
                  {stats.readingCount > 0
                    ? `${stats.readingCount} titles · avg ${formatDuration(stats.averageReadingMinutes)} each`
                    : 'No reading durations logged yet'}
                </p>
              </div>

              <div className="p-5 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-medium text-[#6B6B67]">
                  <span>Viewing Time</span>
                  <Film className="w-3.5 h-3.5 text-[#8E8E88]" aria-hidden="true" />
                </div>
                <p
                  data-testid="stat-viewing-time"
                  className="font-editorial text-3xl font-semibold text-[#141413] tabular-nums"
                >
                  {formatDuration(stats.viewingMinutes)}
                </p>
                <p className="text-xs text-[#6B6B67] tabular-nums">
                  {stats.viewingCount > 0
                    ? `${stats.viewingCount} titles · avg ${formatDuration(stats.averageViewingMinutes)} each`
                    : 'No viewing durations logged yet'}
                </p>
              </div>
            </div>
          </section>

          {/* Main Analytical Two-Column Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Column: Average Rating by Category Table & Visual Bars */}
            <section
              aria-labelledby="category-ratings-heading"
              className="lg:col-span-7 bg-white border border-[#E6E5E1] rounded-xl overflow-hidden"
            >
              <div className="px-6 py-5 border-b border-[#E6E5E1] flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h2
                    id="category-ratings-heading"
                    className="font-editorial text-xl font-semibold text-[#141413]"
                  >
                    Average Rating by Category
                  </h2>
                  <p className="text-xs text-[#6B6B67] mt-0.5">
                    Select any category to open its shelf.
                  </p>
                </div>
                {stats.highestRatedCategory && (
                  <span className="text-xs text-[#5C5C59] tabular-nums">
                    Highest: <strong className="font-medium text-[#141413]">{stats.highestRatedCategory.categoryName}</strong>{' '}
                    ({stats.highestRatedCategory.averageRating?.toFixed(2)})
                  </span>
                )}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E6E5E1] text-[11px] font-medium text-[#6B6B67]">
                      <th scope="col" className="py-3 pl-6 pr-3">Category</th>
                      <th scope="col" className="py-3 px-3 text-right">Items</th>
                      <th scope="col" className="py-3 px-3">Average Rating</th>
                      <th scope="col" className="py-3 px-3 text-right">Time</th>
                      <th scope="col" className="py-3 pl-3 pr-6 text-right">Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFECE6] text-sm">
                    {stats.categoryStats.map((cat) => {
                      const pct =
                        cat.averageRating !== null
                          ? Math.min(100, Math.max(0, (cat.averageRating / 5) * 100))
                          : 0;
                      return (
                        <tr
                          key={cat.categoryId}
                          className="hover:bg-[#F8F8F7] transition-colors"
                        >
                          <td className="py-3.5 pl-6 pr-3">
                            <button
                              type="button"
                              onClick={() => onSelectCategory(cat.categoryId)}
                              className="group inline-flex items-center gap-1.5 font-medium text-[#141413] hover:text-[#C83E2B] transition-colors cursor-pointer text-left"
                            >
                              <span>{cat.categoryName}</span>
                              <ArrowRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                            </button>
                          </td>
                          <td className="py-3.5 px-3 text-right text-xs text-[#3A3A38] tabular-nums">
                            {cat.count}
                          </td>
                          <td className="py-3.5 px-3 min-w-[150px]">
                            {cat.averageRating !== null ? (
                              <div className="flex items-center gap-2.5">
                                <div
                                  className="flex-1 h-2 bg-[#EFECE6] rounded-xs overflow-hidden"
                                  aria-hidden="true"
                                >
                                  <div
                                    className="h-full bg-[#B8860B] rounded-xs"
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                                <span className="text-xs font-semibold text-[#141413] tabular-nums w-9 text-right">
                                  {cat.averageRating.toFixed(2)}
                                </span>
                              </div>
                            ) : (
                              <span className="text-xs text-[#8E8E88]">No ratings</span>
                            )}
                          </td>
                          <td className="py-3.5 px-3 text-right text-xs text-[#5C5C59] tabular-nums whitespace-nowrap">
                            {cat.totalMinutes > 0 ? formatDuration(cat.totalMinutes) : '—'}
                          </td>
                          <td className="py-3.5 pl-3 pr-6 text-right text-xs text-[#5C5C59] tabular-nums">
                            {cat.pointCount}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Right Column: Reading/Viewing Time Insights & Rating Distribution */}
            <div className="lg:col-span-5 space-y-6">
              {/* Time Investment Breakdown */}
              <section
                aria-labelledby="time-insights-heading"
                className="bg-white border border-[#E6E5E1] rounded-xl p-6 space-y-5"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <h2
                    id="time-insights-heading"
                    className="font-editorial text-xl font-semibold text-[#141413]"
                  >
                    Time Insights
                  </h2>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-[#5C5C59] tabular-nums">
                    <Clock className="w-3.5 h-3.5 text-[#8E8E88]" aria-hidden="true" />
                    <span>{formatDuration(stats.totalMinutes)} total</span>
                  </span>
                </div>

                {stats.totalMinutes > 0 ? (
                  <>
                    {/* Stacked proportion bar */}
                    <div className="space-y-2.5">
                      <div
                        className="h-3 w-full rounded-xs bg-[#EFECE6] overflow-hidden flex"
                        role="img"
                        aria-label={`Time breakdown: ${stats.readingSharePercent}% reading, ${stats.viewingSharePercent}% viewing, ${stats.otherSharePercent}% other`}
                      >
                        {stats.readingSharePercent > 0 && (
                          <div
                            className="h-full bg-[#141413]"
                            style={{ width: `${stats.readingSharePercent}%` }}
                          />
                        )}
                        {stats.viewingSharePercent > 0 && (
                          <div
                            className="h-full bg-[#C83E2B]"
                            style={{ width: `${stats.viewingSharePercent}%` }}
                          />
                        )}
                        {stats.otherSharePercent > 0 && (
                          <div
                            className="h-full bg-[#B8860B]"
                            style={{ width: `${stats.otherSharePercent}%` }}
                          />
                        )}
                      </div>

                      <dl className="grid grid-cols-3 gap-3 pt-1 text-xs">
                        <div>
                          <dt className="flex items-center gap-1.5 text-[#5C5C59]">
                            <span className="w-2 h-2 bg-[#141413] rounded-xs shrink-0" aria-hidden="true" />
                            <span>Reading</span>
                          </dt>
                          <dd className="mt-1 font-semibold text-[#141413] tabular-nums">
                            {formatDuration(stats.readingMinutes)}
                            <span className="font-normal text-[#6B6B67] ml-1">
                              ({stats.readingSharePercent}%)
                            </span>
                          </dd>
                        </div>
                        <div>
                          <dt className="flex items-center gap-1.5 text-[#5C5C59]">
                            <span className="w-2 h-2 bg-[#C83E2B] rounded-xs shrink-0" aria-hidden="true" />
                            <span>Viewing</span>
                          </dt>
                          <dd className="mt-1 font-semibold text-[#141413] tabular-nums">
                            {formatDuration(stats.viewingMinutes)}
                            <span className="font-normal text-[#6B6B67] ml-1">
                              ({stats.viewingSharePercent}%)
                            </span>
                          </dd>
                        </div>
                        <div>
                          <dt className="flex items-center gap-1.5 text-[#5C5C59]">
                            <span className="w-2 h-2 bg-[#B8860B] rounded-xs shrink-0" aria-hidden="true" />
                            <span>Dining &amp; Other</span>
                          </dt>
                          <dd className="mt-1 font-semibold text-[#141413] tabular-nums">
                            {formatDuration(stats.otherMinutes)}
                            <span className="font-normal text-[#6B6B67] ml-1">
                              ({stats.otherSharePercent}%)
                            </span>
                          </dd>
                        </div>
                      </dl>
                    </div>

                    {stats.longestEntry && (
                      <div className="pt-4 border-t border-[#EFECE6] flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-[11px] text-[#6B6B67]">Longest Logged Entry</p>
                          <button
                            type="button"
                            onClick={() => onOpenReview(stats.longestEntry!.id)}
                            className="text-sm font-medium text-[#141413] hover:text-[#C83E2B] transition-colors truncate block max-w-full cursor-pointer text-left"
                          >
                            {stats.longestEntry.title}
                          </button>
                        </div>
                        <span className="text-sm font-semibold text-[#141413] tabular-nums shrink-0">
                          {formatDuration(stats.longestEntry.timeMinutes)}
                        </span>
                      </div>
                    )}
                  </>
                ) : (
                  <p className="text-xs text-[#6B6B67] leading-relaxed">
                    Add reading or viewing duration in minutes when creating or editing a review to unlock time insights.
                  </p>
                )}
              </section>

              {/* Rating Distribution */}
              <section
                aria-labelledby="rating-distribution-heading"
                className="bg-white border border-[#E6E5E1] rounded-xl p-6 space-y-4"
              >
                <h2
                  id="rating-distribution-heading"
                  className="font-editorial text-xl font-semibold text-[#141413]"
                >
                  Rating Distribution
                </h2>

                <div className="space-y-2.5">
                  {stats.ratingDistribution.map((bucket) => {
                    const widthPct = Math.round((bucket.count / maxRatingBucket) * 100);
                    return (
                      <div key={bucket.label} className="flex items-center gap-3 text-xs">
                        <span className="w-11 font-medium text-[#3A3A38] tabular-nums shrink-0">
                          {bucket.label} ★
                        </span>
                        <div
                          className="flex-1 h-2 bg-[#EFECE6] rounded-xs overflow-hidden"
                          aria-hidden="true"
                        >
                          <div
                            className="h-full bg-[#C83E2B] rounded-xs transition-all duration-200"
                            style={{ width: bucket.count > 0 ? `${Math.max(6, widthPct)}%` : '0%' }}
                          />
                        </div>
                        <span className="w-14 text-right text-[#5C5C59] tabular-nums shrink-0">
                          {bucket.count} ({bucket.percent}%)
                        </span>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
          </div>

          {/* Monthly Activity Breakdown */}
          {stats.monthlyActivity.length > 0 && (
            <section
              aria-labelledby="monthly-activity-heading"
              className="bg-white border border-[#E6E5E1] rounded-xl p-6 space-y-4"
            >
              <div className="flex items-baseline justify-between gap-2">
                <h2
                  id="monthly-activity-heading"
                  className="font-editorial text-xl font-semibold text-[#141413]"
                >
                  Recent Logging Pace
                </h2>
                <span className="text-xs text-[#6B6B67]">
                  Items logged &amp; time recorded by month
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4 pt-1">
                {stats.monthlyActivity.map((m) => (
                  <div
                    key={m.monthKey}
                    className="pt-3 border-t border-[#E6E5E1] space-y-1"
                  >
                    <p className="text-xs text-[#6B6B67]">{m.label}</p>
                    <p className="text-lg font-semibold text-[#141413] tabular-nums">
                      {m.count} {m.count === 1 ? 'item' : 'items'}
                    </p>
                    <p className="text-xs text-[#5C5C59] tabular-nums">
                      {m.minutes > 0 ? formatDuration(m.minutes) : 'No time logged'}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}

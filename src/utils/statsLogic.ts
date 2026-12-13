import type { Category, PointwiseItem, Review } from '../types/review';

export type TimeMode = 'reading' | 'viewing' | 'other';

export interface CategoryStat {
  categoryId: string;
  categoryName: string;
  count: number;
  averageRating: number | null;
  totalMinutes: number;
  averageMinutes: number;
  pointCount: number;
  sharePercent: number;
  timeMode: TimeMode;
}

export interface RatingBucket {
  label: string;
  min: number;
  max: number;
  count: number;
  percent: number;
}

export interface MonthlyInsight {
  monthKey: string;
  label: string;
  count: number;
  minutes: number;
}

export interface LibraryStatistics {
  totalReviewed: number;
  overallAverageRating: number | null;
  fiveStarCount: number;
  totalFavorites: number;
  totalPointsLogged: number;
  totalMinutes: number;
  readingMinutes: number;
  readingCount: number;
  averageReadingMinutes: number;
  viewingMinutes: number;
  viewingCount: number;
  averageViewingMinutes: number;
  otherMinutes: number;
  otherCount: number;
  readingSharePercent: number;
  viewingSharePercent: number;
  otherSharePercent: number;
  categoryStats: CategoryStat[];
  ratingDistribution: RatingBucket[];
  longestEntry: Review | null;
  highestRatedCategory: CategoryStat | null;
  monthlyActivity: MonthlyInsight[];
}

const READING_KEYWORDS = ['book', 'manga', 'comic', 'novel', 'essay', 'article', 'read', 'manhwa', 'zine', 'poetry'];
const VIEWING_KEYWORDS = ['movie', 'film', 'anime', 'tv', 'show', 'series', 'cinema', 'documentary', 'drama', 'video'];

export function classifyTimeMode(category?: Pick<Category, 'name' | 'slug'>): TimeMode {
  if (!category) return 'other';
  const haystack = `${category.name} ${category.slug}`.toLowerCase();
  if (READING_KEYWORDS.some((kw) => haystack.includes(kw))) {
    return 'reading';
  }
  if (VIEWING_KEYWORDS.some((kw) => haystack.includes(kw))) {
    return 'viewing';
  }
  return 'other';
}

export function getTimeInputLabel(category?: Pick<Category, 'name' | 'slug'>): string {
  const mode = classifyTimeMode(category);
  if (mode === 'reading') return 'Reading Time (minutes)';
  if (mode === 'viewing') return 'Viewing / Runtime (minutes)';
  return 'Time Spent (minutes)';
}

export function clampTimeMinutes(value: number): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  return Math.min(100000, Math.round(value));
}

export function formatDuration(totalMinutes: number): string {
  const safe = clampTimeMinutes(totalMinutes);
  if (safe === 0) return '0m';
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  if (hours === 0) return `${mins}m`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}m`;
}

export function computeLibraryStatistics(
  categories: Category[],
  reviews: Review[],
  points: PointwiseItem[]
): LibraryStatistics {
  const totalReviewed = reviews.length;
  const ratedReviews = reviews.filter((r) => Number.isFinite(r.rating) && r.rating > 0);
  const overallAverageRating =
    ratedReviews.length > 0
      ? Number(
          (
            ratedReviews.reduce((acc, r) => acc + r.rating, 0) / ratedReviews.length
          ).toFixed(2)
        )
      : null;

  const fiveStarCount = reviews.filter((r) => r.rating >= 5).length;
  const totalFavorites = reviews.filter((r) => r.favorite).length;

  const reviewIds = new Set(reviews.map((r) => r.id));
  const scopedPoints = points.filter((p) => reviewIds.has(p.reviewId));
  const totalPointsLogged = scopedPoints.length;

  const pointsByReview: Record<string, number> = {};
  for (const pt of scopedPoints) {
    pointsByReview[pt.reviewId] = (pointsByReview[pt.reviewId] || 0) + 1;
  }

  const categoryById: Record<string, Category> = {};
  for (const cat of categories) {
    categoryById[cat.id] = cat;
  }

  let readingMinutes = 0;
  let readingCount = 0;
  let viewingMinutes = 0;
  let viewingCount = 0;
  let otherMinutes = 0;
  let otherCount = 0;
  let longestEntry: Review | null = null;

  for (const rev of reviews) {
    const mins = clampTimeMinutes(rev.timeMinutes ?? 0);
    const mode = classifyTimeMode(categoryById[rev.categoryId]);

    if (mode === 'reading') {
      readingMinutes += mins;
      if (mins > 0) readingCount += 1;
    } else if (mode === 'viewing') {
      viewingMinutes += mins;
      if (mins > 0) viewingCount += 1;
    } else {
      otherMinutes += mins;
      if (mins > 0) otherCount += 1;
    }

    if (mins > 0 && (!longestEntry || mins > clampTimeMinutes(longestEntry.timeMinutes ?? 0))) {
      longestEntry = rev;
    }
  }

  const totalMinutes = readingMinutes + viewingMinutes + otherMinutes;
  const readingSharePercent = totalMinutes > 0 ? Math.round((readingMinutes / totalMinutes) * 100) : 0;
  const viewingSharePercent = totalMinutes > 0 ? Math.round((viewingMinutes / totalMinutes) * 100) : 0;
  const otherSharePercent =
    totalMinutes > 0 ? Math.max(0, 100 - readingSharePercent - viewingSharePercent) : 0;

  const categoryStats: CategoryStat[] = categories
    .map((cat) => {
      const catReviews = reviews.filter((r) => r.categoryId === cat.id);
      const count = catReviews.length;
      const catRated = catReviews.filter((r) => Number.isFinite(r.rating) && r.rating > 0);
      const averageRating =
        catRated.length > 0
          ? Number(
              (catRated.reduce((sum, r) => sum + r.rating, 0) / catRated.length).toFixed(2)
            )
          : null;
      const catMinutes = catReviews.reduce(
        (sum, r) => sum + clampTimeMinutes(r.timeMinutes ?? 0),
        0
      );
      const timedCount = catReviews.filter((r) => clampTimeMinutes(r.timeMinutes ?? 0) > 0).length;
      const pointCount = catReviews.reduce(
        (sum, r) => sum + (pointsByReview[r.id] || 0),
        0
      );

      return {
        categoryId: cat.id,
        categoryName: cat.name,
        count,
        averageRating,
        totalMinutes: catMinutes,
        averageMinutes: timedCount > 0 ? Math.round(catMinutes / timedCount) : 0,
        pointCount,
        sharePercent: totalReviewed > 0 ? Math.round((count / totalReviewed) * 100) : 0,
        timeMode: classifyTimeMode(cat),
      };
    })
    .sort((a, b) => b.count - a.count || (b.averageRating ?? 0) - (a.averageRating ?? 0));

  const ratedCategories = categoryStats.filter((c) => c.count > 0 && c.averageRating !== null);
  const highestRatedCategory =
    ratedCategories.length > 0
      ? [...ratedCategories].sort(
          (a, b) => (b.averageRating ?? 0) - (a.averageRating ?? 0) || b.count - a.count
        )[0]
      : null;

  const bucketsSpec = [
    { label: '5.0', min: 5, max: 5 },
    { label: '4.5', min: 4.5, max: 4.99 },
    { label: '4.0', min: 4, max: 4.49 },
    { label: '3.5', min: 3.5, max: 3.99 },
    { label: '3.0', min: 3, max: 3.49 },
    { label: '≤ 2.5', min: 0, max: 2.99 },
  ];

  const ratingDistribution: RatingBucket[] = bucketsSpec.map((b) => {
    const count = reviews.filter((r) => r.rating >= b.min && r.rating <= b.max).length;
    return {
      ...b,
      count,
      percent: totalReviewed > 0 ? Math.round((count / totalReviewed) * 100) : 0,
    };
  });

  // Monthly activity grouped by YYYY-MM
  const monthMap: Record<string, { count: number; minutes: number }> = {};
  for (const rev of reviews) {
    const dt = new Date(rev.createdAt);
    if (Number.isNaN(dt.getTime())) continue;
    const key = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`;
    if (!monthMap[key]) {
      monthMap[key] = { count: 0, minutes: 0 };
    }
    monthMap[key].count += 1;
    monthMap[key].minutes += clampTimeMinutes(rev.timeMinutes ?? 0);
  }

  const monthlyActivity: MonthlyInsight[] = Object.keys(monthMap)
    .sort()
    .slice(-6)
    .map((key) => {
      const [yearStr, monthStr] = key.split('-');
      const d = new Date(Date.UTC(Number(yearStr), Number(monthStr) - 1, 1));
      const label = d.toLocaleDateString('en-US', {
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
      });
      return {
        monthKey: key,
        label,
        count: monthMap[key].count,
        minutes: monthMap[key].minutes,
      };
    });

  return {
    totalReviewed,
    overallAverageRating,
    fiveStarCount,
    totalFavorites,
    totalPointsLogged,
    totalMinutes,
    readingMinutes,
    readingCount,
    averageReadingMinutes: readingCount > 0 ? Math.round(readingMinutes / readingCount) : 0,
    viewingMinutes,
    viewingCount,
    averageViewingMinutes: viewingCount > 0 ? Math.round(viewingMinutes / viewingCount) : 0,
    otherMinutes,
    otherCount,
    readingSharePercent,
    viewingSharePercent,
    otherSharePercent,
    categoryStats,
    ratingDistribution,
    longestEntry,
    highestRatedCategory,
    monthlyActivity,
  };
}

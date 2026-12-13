import {
  SCHEMA_LIMITS,
  type Category,
  type NavSection,
  type PointwiseItem,
  type Review,
  type SortOption,
} from '../types/review';

export function slugify(value: string): string {
  const cleaned = value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return (cleaned || 'item').slice(0, SCHEMA_LIMITS.CATEGORY_SLUG_MAX);
}

export function generateDocId(prefix: string): string {
  const safePrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 16) || 'doc';
  const rand = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36);
  return `${safePrefix}-${ts}-${rand}`.slice(0, SCHEMA_LIMITS.ID_MAX);
}

export function clampRating(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const clamped = Math.max(0, Math.min(5, value));
  return Math.round(clamped * 2) / 2;
}

export function formatRating(rating: number): string {
  const safe = clampRating(rating);
  return safe % 1 === 0 ? `${safe.toFixed(1)}` : `${safe.toFixed(1)}`;
}

export interface ValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

export function validateCategoryInput(input: {
  name: string;
  defaultPointwiseTitle: string;
  subcategories: string[];
}): ValidationResult {
  const errors: Record<string, string> = {};
  const name = input.name.trim();
  const defaultPointwiseTitle = input.defaultPointwiseTitle.trim();

  if (!name) {
    errors.name = 'Enter a category name.';
  } else if (name.length > SCHEMA_LIMITS.CATEGORY_NAME_MAX) {
    errors.name = `Keep category name under ${SCHEMA_LIMITS.CATEGORY_NAME_MAX} characters.`;
  }

  if (!defaultPointwiseTitle) {
    errors.defaultPointwiseTitle = 'Enter a default heading for pointwise notes.';
  } else if (defaultPointwiseTitle.length > SCHEMA_LIMITS.POINTWISE_TITLE_MAX) {
    errors.defaultPointwiseTitle = `Keep heading under ${SCHEMA_LIMITS.POINTWISE_TITLE_MAX} characters.`;
  }

  if (input.subcategories.length > SCHEMA_LIMITS.SUBCATEGORY_MAX_COUNT) {
    errors.subcategories = `You can add up to ${SCHEMA_LIMITS.SUBCATEGORY_MAX_COUNT} subcategories.`;
  } else if (input.subcategories.some((s) => s.trim().length > SCHEMA_LIMITS.SUBCATEGORY_MAX_LENGTH)) {
    errors.subcategories = `Each subcategory must be under ${SCHEMA_LIMITS.SUBCATEGORY_MAX_LENGTH} characters.`;
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateReviewInput(input: {
  title: string;
  categoryId: string;
  subcategory: string;
  creator: string;
  year: string;
  rating: number;
  summary: string;
  reviewText: string;
  coverUrl: string;
  pointwiseTitle: string;
}): ValidationResult {
  const errors: Record<string, string> = {};
  const title = input.title.trim();
  const pointwiseTitle = input.pointwiseTitle.trim();
  const coverUrl = input.coverUrl.trim();

  if (!title) {
    errors.title = 'Enter a title for this entry.';
  } else if (title.length > SCHEMA_LIMITS.REVIEW_TITLE_MAX) {
    errors.title = `Title must be under ${SCHEMA_LIMITS.REVIEW_TITLE_MAX} characters.`;
  }

  if (!input.categoryId || !SCHEMA_LIMITS.ID_PATTERN.test(input.categoryId)) {
    errors.categoryId = 'Select a valid category.';
  }

  if (input.subcategory.trim().length > SCHEMA_LIMITS.SUBCATEGORY_MAX_LENGTH) {
    errors.subcategory = `Subcategory must be under ${SCHEMA_LIMITS.SUBCATEGORY_MAX_LENGTH} characters.`;
  }

  if (input.creator.trim().length > SCHEMA_LIMITS.REVIEW_CREATOR_MAX) {
    errors.creator = `Creator/location must be under ${SCHEMA_LIMITS.REVIEW_CREATOR_MAX} characters.`;
  }

  if (input.year.trim().length > SCHEMA_LIMITS.REVIEW_YEAR_MAX) {
    errors.year = `Year must be under ${SCHEMA_LIMITS.REVIEW_YEAR_MAX} characters.`;
  }

  if (!Number.isFinite(input.rating) || input.rating < 0 || input.rating > 5) {
    errors.rating = 'Rating must be between 0 and 5 stars.';
  }

  if (input.summary.trim().length > SCHEMA_LIMITS.REVIEW_SUMMARY_MAX) {
    errors.summary = `Short takeaway must be under ${SCHEMA_LIMITS.REVIEW_SUMMARY_MAX} characters.`;
  }

  if (input.reviewText.trim().length > SCHEMA_LIMITS.REVIEW_TEXT_MAX) {
    errors.reviewText = `Review must be under ${SCHEMA_LIMITS.REVIEW_TEXT_MAX} characters.`;
  }

  if (coverUrl.length > SCHEMA_LIMITS.COVER_URL_MAX) {
    errors.coverUrl = `Cover URL must be under ${SCHEMA_LIMITS.COVER_URL_MAX} characters.`;
  } else if (
    coverUrl &&
    !coverUrl.startsWith('/') &&
    !coverUrl.startsWith('https://') &&
    !coverUrl.startsWith('http://') &&
    !coverUrl.startsWith('local-cover:')
  ) {
    errors.coverUrl = 'Cover URL must start with https:// or be an uploaded cover.';
  }

  if (!pointwiseTitle) {
    errors.pointwiseTitle = 'Enter a pointwise section heading (e.g. Favorite Quotes or Dishes I Liked).';
  } else if (pointwiseTitle.length > SCHEMA_LIMITS.POINTWISE_TITLE_MAX) {
    errors.pointwiseTitle = `Heading must be under ${SCHEMA_LIMITS.POINTWISE_TITLE_MAX} characters.`;
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export function validatePointInput(input: { text: string; note: string }): ValidationResult {
  const errors: Record<string, string> = {};
  const text = input.text.trim();

  if (!text) {
    errors.text = 'Write a quote, dish, or pointwise highlight before adding.';
  } else if (text.length > SCHEMA_LIMITS.POINT_TEXT_MAX) {
    errors.text = `Point must be under ${SCHEMA_LIMITS.POINT_TEXT_MAX} characters.`;
  }

  if (input.note.trim().length > SCHEMA_LIMITS.POINT_NOTE_MAX) {
    errors.note = `Note must be under ${SCHEMA_LIMITS.POINT_NOTE_MAX} characters.`;
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export function addSubcategoryToList(existing: string[], candidate: string): string[] {
  const clean = candidate.trim().slice(0, SCHEMA_LIMITS.SUBCATEGORY_MAX_LENGTH);
  if (!clean) return existing;
  const duplicate = existing.some((item) => item.toLowerCase() === clean.toLowerCase());
  if (duplicate || existing.length >= SCHEMA_LIMITS.SUBCATEGORY_MAX_COUNT) {
    return existing;
  }
  return [...existing, clean];
}

export function filterReviews(params: {
  reviews: Review[];
  pointsByReviewId: Record<string, PointwiseItem[]>;
  navSection: NavSection;
  selectedCategoryId: string | null;
  selectedSubcategory: string | null;
  searchQuery: string;
}): Review[] {
  const { reviews, pointsByReviewId, navSection, selectedCategoryId, selectedSubcategory, searchQuery } = params;
  const q = searchQuery.trim().toLowerCase();

  return reviews.filter((review) => {
    if (navSection === 'top-rated' && review.rating < 4.5) {
      return false;
    }

    if (navSection === 'highlights') {
      const pts = pointsByReviewId[review.id] || [];
      if (pts.length === 0) return false;
    }

    if (selectedCategoryId && review.categoryId !== selectedCategoryId) {
      return false;
    }

    if (selectedSubcategory && review.subcategory.toLowerCase() !== selectedSubcategory.toLowerCase()) {
      return false;
    }

    if (!q) return true;

    const points = pointsByReviewId[review.id] || [];
    const matchesCore =
      review.title.toLowerCase().includes(q) ||
      review.creator.toLowerCase().includes(q) ||
      review.subcategory.toLowerCase().includes(q) ||
      review.summary.toLowerCase().includes(q) ||
      review.reviewText.toLowerCase().includes(q) ||
      review.pointwiseTitle.toLowerCase().includes(q);

    if (matchesCore) return true;

    return points.some(
      (pt) => pt.text.toLowerCase().includes(q) || pt.note.toLowerCase().includes(q)
    );
  });
}

export function sortReviews(reviews: Review[], sortBy: SortOption): Review[] {
  const copy = [...reviews];
  if (sortBy === 'highest-rated') {
    return copy.sort((a, b) => b.rating - a.rating || b.updatedAt.localeCompare(a.updatedAt));
  }
  if (sortBy === 'title') {
    return copy.sort((a, b) => a.title.localeCompare(b.title));
  }
  return copy.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function getCategoryCounts(categories: Category[], reviews: Review[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const cat of categories) {
    counts[cat.id] = 0;
  }
  for (const review of reviews) {
    counts[review.categoryId] = (counts[review.categoryId] || 0) + 1;
  }
  return counts;
}

export function getSubcategoryCounts(reviews: Review[], categoryId: string): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const review of reviews) {
    if (review.categoryId !== categoryId || !review.subcategory.trim()) continue;
    counts[review.subcategory] = (counts[review.subcategory] || 0) + 1;
  }
  return counts;
}

export function groupPointsByReviewId(points: PointwiseItem[]): Record<string, PointwiseItem[]> {
  const grouped: Record<string, PointwiseItem[]> = {};
  for (const pt of points) {
    if (!grouped[pt.reviewId]) {
      grouped[pt.reviewId] = [];
    }
    grouped[pt.reviewId].push(pt);
  }
  for (const key of Object.keys(grouped)) {
    grouped[key].sort((a, b) => a.order - b.order || a.createdAt.localeCompare(b.createdAt));
  }
  return grouped;
}

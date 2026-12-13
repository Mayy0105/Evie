export type CoverTone = 'slate' | 'ink' | 'forest' | 'ochre' | 'cobalt' | 'plum';

export type NavSection = 'all' | 'wishlist' | 'categories' | 'top-rated' | 'highlights' | 'stats';

export type SortOption = 'newest' | 'highest-rated' | 'title';

export type WishlistPriority = 'high' | 'medium' | 'low';

export type WishlistSortOption = 'priority' | 'newest' | 'title';

export interface Category {
  id: string;
  ownerId: string;
  name: string;
  slug: string;
  defaultPointwiseTitle: string;
  subcategories: string[];
  createdAt: string;
  updatedAt: string;
}

export interface PointwiseItem {
  id: string;
  ownerId: string;
  reviewId: string;
  text: string;
  note: string;
  order: number;
  createdAt: string;
  updatedAt: string;
}

export interface Review {
  id: string;
  ownerId: string;
  categoryId: string;
  subcategory: string;
  title: string;
  creator: string;
  year: string;
  rating: number;
  summary: string;
  reviewText: string;
  coverUrl: string;
  coverTone: CoverTone;
  pointwiseTitle: string;
  favorite: boolean;
  timeMinutes: number;
  createdAt: string;
  updatedAt: string;
}

export interface WishlistItem {
  id: string;
  ownerId: string;
  categoryId: string;
  subcategory: string;
  title: string;
  creator: string;
  coverUrl: string;
  coverTone: CoverTone;
  priority: WishlistPriority;
  note: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Validation constants synced verbatim with firebase-blueprint.json and firestore.rules
 */
export const SCHEMA_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  SLUG_PATTERN: /^[a-z0-9-]+$/,
  ID_MAX: 128,
  CATEGORY_NAME_MAX: 50,
  CATEGORY_SLUG_MAX: 50,
  SUBCATEGORY_MAX_LENGTH: 60,
  SUBCATEGORY_MAX_COUNT: 30,
  POINTWISE_TITLE_MAX: 60,
  REVIEW_TITLE_MAX: 140,
  REVIEW_CREATOR_MAX: 120,
  REVIEW_YEAR_MAX: 20,
  REVIEW_SUMMARY_MAX: 300,
  REVIEW_TEXT_MAX: 10000,
  COVER_URL_MAX: 500,
  COVER_TONE_MAX: 30,
  POINT_TEXT_MAX: 1000,
  POINT_NOTE_MAX: 300,
  TIME_MINUTES_MAX: 100000,
  WISHLIST_NOTE_MAX: 400,
} as const;

export const COVER_TONES: { id: CoverTone; label: string; bg: string; ink: string; border: string }[] = [
  { id: 'ink', label: 'Charcoal', bg: 'bg-[#1A1A19]', ink: 'text-[#F5F4F0]', border: 'border-[#333330]' },
  { id: 'slate', label: 'Alabaster', bg: 'bg-[#E9E8E3]', ink: 'text-[#1A1A19]', border: 'border-[#D4D2CA]' },
  { id: 'cobalt', label: 'Indigo', bg: 'bg-[#1D3252]', ink: 'text-[#F3F5F8]', border: 'border-[#334B70]' },
  { id: 'forest', label: 'Moss', bg: 'bg-[#1F3A31]', ink: 'text-[#F2F5F3]', border: 'border-[#35564B]' },
  { id: 'ochre', label: 'Ochre', bg: 'bg-[#7A4E24]', ink: 'text-[#FBF8F3]', border: 'border-[#96683C]' },
  { id: 'plum', label: 'Burgundy', bg: 'bg-[#4D222D]', ink: 'text-[#FAF3F5]', border: 'border-[#6D3845]' },
];

export const CURATED_COVERS: { label: string; url: string }[] = [
  { label: 'Lagoon Monograph', url: '/src/assets/images/cover_book_cities_1797166210671.jpg' },
  { label: 'Midnight Boulevard', url: '/src/assets/images/cover_movie_noir_1797166213183.jpg' },
  { label: 'Sumi-e Bamboo', url: '/src/assets/images/cover_manga_ink_1797166212481.jpg' },
  { label: 'Lantern Bridge', url: '/src/assets/images/cover_anime_lanterns_1797166212702.jpg' },
  { label: 'Stoneware Ramen', url: '/src/assets/images/cover_restaurant_ramen_1797166213924.jpg' },
];

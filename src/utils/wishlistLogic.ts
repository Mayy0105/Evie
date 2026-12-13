import {
  SCHEMA_LIMITS,
  type Category,
  type CoverTone,
  type WishlistItem,
  type WishlistPriority,
  type WishlistSortOption,
} from '../types/review.ts';
import type { AssistDepth } from './aiAssistLogic.ts';
import type { ValidationResult } from './reviewLogic.ts';

export const WISHLIST_PRIORITIES: {
  id: WishlistPriority;
  label: string;
  shortLabel: string;
  rank: number;
}[] = [
  { id: 'high', label: 'High priority', shortLabel: 'High', rank: 0 },
  { id: 'medium', label: 'Medium priority', shortLabel: 'Medium', rank: 1 },
  { id: 'low', label: 'Someday', shortLabel: 'Someday', rank: 2 },
];

export const VALID_PRIORITIES = new Set<WishlistPriority>(['high', 'medium', 'low']);

export function getPriorityMeta(priority: WishlistPriority) {
  return (
    WISHLIST_PRIORITIES.find((p) => p.id === priority) || WISHLIST_PRIORITIES[1]
  );
}

export function normalizePriority(value: unknown): WishlistPriority {
  if (value === 'high' || value === 'medium' || value === 'low') {
    return value;
  }
  return 'medium';
}

export function cyclePriority(current: WishlistPriority): WishlistPriority {
  if (current === 'high') return 'medium';
  if (current === 'medium') return 'low';
  return 'high';
}

export function validateWishlistInput(input: {
  title: string;
  categoryId: string;
  subcategory: string;
  creator: string;
  coverUrl: string;
  priority: WishlistPriority;
  note: string;
}): ValidationResult {
  const errors: Record<string, string> = {};
  const title = input.title.trim();
  const coverUrl = input.coverUrl.trim();

  if (!title) {
    errors.title = 'Enter a title to add to your wishlist.';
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

  if (!VALID_PRIORITIES.has(input.priority)) {
    errors.priority = 'Select a valid priority level.';
  }

  if (input.note.trim().length > SCHEMA_LIMITS.WISHLIST_NOTE_MAX) {
    errors.note = `Quick note must be under ${SCHEMA_LIMITS.WISHLIST_NOTE_MAX} characters.`;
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

  return { valid: Object.keys(errors).length === 0, errors };
}

export function filterWishlistItems(params: {
  items: WishlistItem[];
  categoryId: string | null;
  priority: WishlistPriority | 'all';
  searchQuery: string;
}): WishlistItem[] {
  const { items, categoryId, priority, searchQuery } = params;
  const q = searchQuery.trim().toLowerCase();

  return items.filter((item) => {
    if (categoryId && item.categoryId !== categoryId) {
      return false;
    }
    if (priority !== 'all' && item.priority !== priority) {
      return false;
    }
    if (!q) return true;

    return (
      item.title.toLowerCase().includes(q) ||
      item.creator.toLowerCase().includes(q) ||
      item.subcategory.toLowerCase().includes(q) ||
      item.note.toLowerCase().includes(q)
    );
  });
}

export function sortWishlistItems(
  items: WishlistItem[],
  sortBy: WishlistSortOption
): WishlistItem[] {
  const copy = [...items];
  if (sortBy === 'title') {
    return copy.sort((a, b) => a.title.localeCompare(b.title));
  }
  if (sortBy === 'newest') {
    return copy.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }
  return copy.sort((a, b) => {
    const rankDiff = getPriorityMeta(a.priority).rank - getPriorityMeta(b.priority).rank;
    if (rankDiff !== 0) return rankDiff;
    return b.updatedAt.localeCompare(a.updatedAt);
  });
}

export interface ReviewPrefillFromWishlist {
  sourceWishlistId: string;
  title: string;
  categoryId: string;
  subcategory: string;
  creator: string;
  coverUrl: string;
  coverTone: CoverTone;
  pointwiseTitle: string;
  reviewText: string;
}

export function buildReviewPrefillFromWishlist(
  item: WishlistItem,
  category?: Category
): ReviewPrefillFromWishlist {
  return {
    sourceWishlistId: item.id,
    title: item.title,
    categoryId: item.categoryId,
    subcategory: item.subcategory || category?.subcategories[0] || '',
    creator: item.creator,
    coverUrl: item.coverUrl,
    coverTone: item.coverTone,
    pointwiseTitle: category?.defaultPointwiseTitle || 'Favorite Notes',
    reviewText: item.note.trim() ? `Wishlist note: ${item.note.trim()}\n\n` : '',
  };
}

// --- AI Next-Pick Logic (shared between Express server and unit tests) ---

export interface WishlistPickCandidate {
  id: string;
  title: string;
  categoryName: string;
  subcategory: string;
  creator: string;
  priority: WishlistPriority;
  note: string;
}

export interface WishlistTasteRef {
  title: string;
  categoryName: string;
  rating: number;
  summary: string;
}

export interface WishlistPickRequest {
  items: WishlistPickCandidate[];
  topReviews: WishlistTasteRef[];
  moodPrompt: string;
  depth: AssistDepth;
}

export interface WishlistPickRecommendation {
  itemId: string;
  headline: string;
  reason: string;
}

export interface WishlistPickAlternative {
  itemId: string;
  reason: string;
}

export interface WishlistPickResponse {
  topPick: WishlistPickRecommendation | null;
  alternatives: WishlistPickAlternative[];
}

export type WishlistPickValidation =
  | { ok: true; data: WishlistPickRequest }
  | { ok: false; error: string };

const MAX_PICK_ITEMS = 30;
const MAX_TASTE_REFS = 12;
const MAX_MOOD_LEN = 280;

function safeString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

export function validateWishlistPickRequest(raw: unknown): WishlistPickValidation {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Request body must be a JSON object.' };
  }

  const body = raw as Record<string, unknown>;
  if (!Array.isArray(body.items) || body.items.length === 0) {
    return {
      ok: false,
      error: 'Add at least one item to your Up Next wishlist before asking EVIE to pick.',
    };
  }

  const items: WishlistPickCandidate[] = [];
  const seenIds = new Set<string>();
  for (const entry of body.items.slice(0, MAX_PICK_ITEMS)) {
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Record<string, unknown>;
    const id = safeString(obj.id, SCHEMA_LIMITS.ID_MAX);
    const title = safeString(obj.title, SCHEMA_LIMITS.REVIEW_TITLE_MAX);
    if (!id || !title || seenIds.has(id)) continue;
    seenIds.add(id);

    items.push({
      id,
      title,
      categoryName: safeString(obj.categoryName, SCHEMA_LIMITS.CATEGORY_NAME_MAX) || 'General',
      subcategory: safeString(obj.subcategory, SCHEMA_LIMITS.SUBCATEGORY_MAX_LENGTH),
      creator: safeString(obj.creator, SCHEMA_LIMITS.REVIEW_CREATOR_MAX),
      priority: normalizePriority(obj.priority),
      note: safeString(obj.note, SCHEMA_LIMITS.WISHLIST_NOTE_MAX),
    });
  }

  if (items.length === 0) {
    return {
      ok: false,
      error: 'No valid wishlist items were provided to choose from.',
    };
  }

  const topReviews: WishlistTasteRef[] = [];
  if (Array.isArray(body.topReviews)) {
    for (const ref of body.topReviews.slice(0, MAX_TASTE_REFS)) {
      if (!ref || typeof ref !== 'object') continue;
      const obj = ref as Record<string, unknown>;
      const title = safeString(obj.title, SCHEMA_LIMITS.REVIEW_TITLE_MAX);
      if (!title) continue;
      const numRating = Number(obj.rating);
      topReviews.push({
        title,
        categoryName: safeString(obj.categoryName, SCHEMA_LIMITS.CATEGORY_NAME_MAX) || 'General',
        rating: Number.isFinite(numRating) ? Math.max(0, Math.min(5, numRating)) : 0,
        summary: safeString(obj.summary, 180),
      });
    }
  }

  const moodPrompt = safeString(body.moodPrompt, MAX_MOOD_LEN);
  const rawDepth = body.depth;
  const depth: AssistDepth = rawDepth === 'deep' ? 'deep' : 'fast';

  return {
    ok: true,
    data: {
      items,
      topReviews,
      moodPrompt,
      depth,
    },
  };
}

export function buildWishlistPickSystemInstruction(): string {
  return [
    'You are EVIE, a thoughtful personal editorial curator helping the user choose what to read, watch, or visit next from their own Up Next wishlist.',
    'You MUST ONLY recommend items whose exact itemId appears in the provided Wishlist Queue. Never invent titles or IDs that are not in the list.',
    'Weigh three signals: the user’s stated mood/request (highest weight), the item’s priority level and quick note, and subtle taste patterns from their top-rated past reviews.',
    'Keep the tone warm, crisp, and human—no hype clichés or generic fluff.',
    'Return strictly valid JSON matching the requested schema.',
  ].join(' ');
}

export function buildWishlistPickPrompt(req: WishlistPickRequest): string {
  const lines: string[] = [];

  if (req.moodPrompt) {
    lines.push(`User request / mood right now: "${req.moodPrompt}"`);
  } else {
    lines.push('User request / mood right now: Recommend the single most compelling item to start next.');
  }

  lines.push('');
  lines.push('Wishlist Queue (pick ONLY from these exact itemId values):');
  for (const item of req.items) {
    const meta = [
      `itemId="${item.id}"`,
      `title="${item.title}"`,
      `category="${item.categoryName}"`,
      item.subcategory ? `subcategory="${item.subcategory}"` : '',
      item.creator ? `creator="${item.creator}"` : '',
      `priority="${item.priority}"`,
      item.note ? `note="${item.note}"` : '',
    ]
      .filter(Boolean)
      .join(' | ');
    lines.push(`- ${meta}`);
  }

  if (req.topReviews.length > 0) {
    lines.push('');
    lines.push('User’s past high-rated favorites (for taste context only — DO NOT pick these):');
    for (const rev of req.topReviews) {
      lines.push(
        `- ${rev.title} (${rev.categoryName}, ${rev.rating.toFixed(1)}/5)${rev.summary ? `: ${rev.summary}` : ''}`
      );
    }
  }

  lines.push('');
  lines.push(
    'Return one topPick (itemId, a short editorial headline under 80 chars, and a 2-3 sentence grounded reason) and up to 2 distinct alternatives (itemId and a 1-sentence reason each).'
  );

  return lines.join('\n');
}

export function normalizeWishlistPickResult(
  raw: unknown,
  validItemIds: Set<string>
): WishlistPickResponse {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  let topPick: WishlistPickRecommendation | null = null;
  const usedIds = new Set<string>();

  if (obj.topPick && typeof obj.topPick === 'object') {
    const tp = obj.topPick as Record<string, unknown>;
    const itemId = safeString(tp.itemId, SCHEMA_LIMITS.ID_MAX);
    if (itemId && validItemIds.has(itemId)) {
      usedIds.add(itemId);
      topPick = {
        itemId,
        headline: safeString(tp.headline, 100) || 'Recommended Next Pick',
        reason:
          safeString(tp.reason, 420) ||
          'Strong match for your current priority and personal taste.',
      };
    }
  }

  const alternatives: WishlistPickAlternative[] = [];
  if (Array.isArray(obj.alternatives)) {
    for (const alt of obj.alternatives) {
      if (!alt || typeof alt !== 'object') continue;
      const a = alt as Record<string, unknown>;
      const itemId = safeString(a.itemId, SCHEMA_LIMITS.ID_MAX);
      const reason = safeString(a.reason, 240);
      if (!itemId || !validItemIds.has(itemId) || usedIds.has(itemId)) continue;
      usedIds.add(itemId);
      alternatives.push({
        itemId,
        reason: reason || 'Another strong contender from your queue.',
      });
      if (alternatives.length >= 2) break;
    }
  }

  // If the model returned valid alternatives but an invalid topPick, promote the first valid alternative
  if (!topPick && alternatives.length > 0) {
    const promoted = alternatives.shift()!;
    topPick = {
      itemId: promoted.itemId,
      headline: 'Recommended Next Pick',
      reason: promoted.reason,
    };
  }

  return { topPick, alternatives };
}

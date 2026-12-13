import test from 'node:test';
import assert from 'node:assert/strict';
import { SEED_CATEGORIES, SEED_WISHLIST } from '../data/seedData.ts';
import {
  buildReviewPrefillFromWishlist,
  buildWishlistPickPrompt,
  cyclePriority,
  filterWishlistItems,
  normalizeWishlistPickResult,
  sortWishlistItems,
  validateWishlistInput,
  validateWishlistPickRequest,
} from './wishlistLogic.ts';

test('validateWishlistInput rejects empty title and bad cover URLs', () => {
  const res = validateWishlistInput({
    title: '   ',
    categoryId: 'cat-books',
    subcategory: '',
    creator: '',
    coverUrl: 'javascript:alert(1)',
    priority: 'high',
    note: '',
  });
  assert.equal(res.valid, false);
  assert.ok(res.errors.title);
  assert.ok(res.errors.coverUrl);
});

test('validateWishlistInput accepts valid entry with local or https cover', () => {
  const res = validateWishlistInput({
    title: 'Piranesi',
    categoryId: 'cat-books',
    subcategory: 'Literary Fiction',
    creator: 'Susanna Clarke',
    coverUrl: 'https://example.com/cover.jpg',
    priority: 'high',
    note: 'Short atmospheric read.',
  });
  assert.equal(res.valid, true);
  assert.deepEqual(res.errors, {});
});

test('cyclePriority rotates high -> medium -> low -> high', () => {
  assert.equal(cyclePriority('high'), 'medium');
  assert.equal(cyclePriority('medium'), 'low');
  assert.equal(cyclePriority('low'), 'high');
});

test('filterWishlistItems filters by category, priority, and search query', () => {
  const highItems = filterWishlistItems({
    items: SEED_WISHLIST,
    categoryId: null,
    priority: 'high',
    searchQuery: '',
  });
  assert.equal(highItems.length, 2);

  const booksOnly = filterWishlistItems({
    items: SEED_WISHLIST,
    categoryId: 'cat-books',
    priority: 'all',
    searchQuery: '',
  });
  assert.equal(booksOnly.length, 1);
  assert.equal(booksOnly[0].title, 'Piranesi');

  const queryMatch = filterWishlistItems({
    items: SEED_WISHLIST,
    categoryId: null,
    priority: 'all',
    searchQuery: 'yakitori',
  });
  assert.equal(queryMatch.length, 1);
  assert.equal(queryMatch[0].id, 'wish-soba-totto');
});

test('sortWishlistItems sorts priority first (high -> medium -> low), newest, and A-Z', () => {
  const byPriority = sortWishlistItems(SEED_WISHLIST, 'priority');
  assert.equal(byPriority[0].priority, 'high');
  assert.equal(byPriority[1].priority, 'high');
  assert.equal(byPriority[2].priority, 'medium');
  assert.equal(byPriority[3].priority, 'low');
  assert.equal(byPriority[0].id, 'wish-piranesi');

  const byTitle = sortWishlistItems(SEED_WISHLIST, 'title');
  assert.equal(byTitle[0].title, 'Past Lives');
  assert.equal(byTitle[3].title, 'Soba Totto');
});

test('buildReviewPrefillFromWishlist carries wishlist fields and note cleanly', () => {
  const item = SEED_WISHLIST[0];
  const bookCat = SEED_CATEGORIES.find((c) => c.id === 'cat-books');
  const prefill = buildReviewPrefillFromWishlist(item, bookCat);

  assert.equal(prefill.sourceWishlistId, 'wish-piranesi');
  assert.equal(prefill.title, 'Piranesi');
  assert.equal(prefill.categoryId, 'cat-books');
  assert.equal(prefill.pointwiseTitle, 'Favorite Quotes');
  assert.match(prefill.reviewText, /Wishlist note: Short, atmospheric labyrinth novel/);
});

test('validateWishlistPickRequest enforces non-empty items and defaults depth to fast', () => {
  const bad = validateWishlistPickRequest({ items: [] });
  assert.equal(bad.ok, false);

  const ok = validateWishlistPickRequest({
    items: [
      {
        id: 'wish-piranesi',
        title: 'Piranesi',
        categoryName: 'Books',
        subcategory: 'Literary Fiction',
        creator: 'Susanna Clarke',
        priority: 'high',
        note: 'Go in blind',
      },
    ],
    topReviews: [
      {
        title: 'Invisible Cities',
        categoryName: 'Books',
        rating: 5,
        summary: 'Prose poems',
      },
    ],
    moodPrompt: 'cozy weekend read',
  });
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.data.depth, 'fast');
    assert.equal(ok.data.items.length, 1);
    const prompt = buildWishlistPickPrompt(ok.data);
    assert.match(prompt, /itemId="wish-piranesi"/);
    assert.match(prompt, /cozy weekend read/);
  }
});

test('normalizeWishlistPickResult strips hallucinated IDs and deduplicates', () => {
  const validIds = new Set(['wish-piranesi', 'wish-past-lives']);
  const normalized = normalizeWishlistPickResult(
    {
      topPick: {
        itemId: 'wish-fake-book',
        headline: 'Fake',
        reason: 'Hallucinated',
      },
      alternatives: [
        { itemId: 'wish-piranesi', reason: 'Matches your love of Calvino.' },
        { itemId: 'wish-piranesi', reason: 'Duplicate entry.' },
        { itemId: 'wish-past-lives', reason: 'Atmospheric and quiet.' },
      ],
    },
    validIds
  );

  assert.ok(normalized.topPick);
  assert.equal(normalized.topPick?.itemId, 'wish-piranesi');
  assert.equal(normalized.alternatives.length, 1);
  assert.equal(normalized.alternatives[0].itemId, 'wish-past-lives');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addSubcategoryToList,
  clampRating,
  filterReviews,
  formatRating,
  generateDocId,
  getCategoryCounts,
  getSubcategoryCounts,
  groupPointsByReviewId,
  slugify,
  sortReviews,
  validateCategoryInput,
  validatePointInput,
  validateReviewInput,
} from './reviewLogic';
import { SEED_CATEGORIES, SEED_POINTS, SEED_REVIEWS } from '../data/seedData';
import { SCHEMA_LIMITS } from '../types/review';

test('slugify and generateDocId match Firestore rules patterns', () => {
  assert.equal(slugify('Sci-Fi & Neo-Noir!'), 'sci-fi-neo-noir');
  assert.equal(slugify('   '), 'item');
  const id = generateDocId('rev');
  assert.match(id, SCHEMA_LIMITS.ID_PATTERN);
  assert.ok(id.length <= SCHEMA_LIMITS.ID_MAX);
});

test('clampRating and formatRating normalize ratings to 0.5 steps within 0..5', () => {
  assert.equal(clampRating(4.7), 4.5);
  assert.equal(clampRating(6.2), 5);
  assert.equal(clampRating(-1), 0);
  assert.equal(formatRating(5), '5.0');
  assert.equal(formatRating(4.5), '4.5');
});

test('validateCategoryInput enforces required fields and limits', () => {
  const bad = validateCategoryInput({ name: '', defaultPointwiseTitle: '', subcategories: [] });
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.name);
  assert.ok(bad.errors.defaultPointwiseTitle);

  const ok = validateCategoryInput({
    name: 'Podcasts',
    defaultPointwiseTitle: 'Key Takeaways',
    subcategories: ['Design', 'History'],
  });
  assert.equal(ok.valid, true);
});

test('validateReviewInput catches missing title, invalid rating, and oversized text', () => {
  const bad = validateReviewInput({
    title: '  ',
    categoryId: 'cat-books',
    subcategory: '',
    creator: '',
    year: '',
    rating: 7,
    summary: '',
    reviewText: 'x'.repeat(10001),
    coverUrl: 'javascript:alert(1)',
    pointwiseTitle: '',
  });
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.title);
  assert.ok(bad.errors.rating);
  assert.ok(bad.errors.reviewText);
  assert.ok(bad.errors.coverUrl);
  assert.ok(bad.errors.pointwiseTitle);

  const good = validateReviewInput({
    title: 'Dune',
    categoryId: 'cat-books',
    subcategory: 'Sci-Fi',
    creator: 'Frank Herbert',
    year: '1965',
    rating: 4.5,
    summary: 'Desert worldbuilding.',
    reviewText: 'Great classic.',
    coverUrl: 'https://example.com/cover.jpg',
    pointwiseTitle: 'Favorite Quotes',
  });
  assert.equal(good.valid, true);
});

test('validatePointInput enforces non-empty text and max lengths', () => {
  assert.equal(validatePointInput({ text: '', note: '' }).valid, false);
  assert.equal(validatePointInput({ text: 'Spicy Miso Ramen', note: 'Extra garlic' }).valid, true);
});

test('addSubcategoryToList deduplicates case-insensitively', () => {
  const list = ['Sci-Fi', 'Drama'];
  assert.deepEqual(addSubcategoryToList(list, 'sci-fi'), ['Sci-Fi', 'Drama']);
  assert.deepEqual(addSubcategoryToList(list, 'Documentary'), ['Sci-Fi', 'Drama', 'Documentary']);
});

test('filterReviews filters by category, subcategory, top-rated, and pointwise search query', () => {
  const pointsByReviewId = groupPointsByReviewId(SEED_POINTS);

  const movies = filterReviews({
    reviews: SEED_REVIEWS,
    pointsByReviewId,
    navSection: 'all',
    selectedCategoryId: 'cat-movies',
    selectedSubcategory: null,
    searchQuery: '',
  });
  assert.equal(movies.length, 2);

  const noir = filterReviews({
    reviews: SEED_REVIEWS,
    pointsByReviewId,
    navSection: 'all',
    selectedCategoryId: 'cat-movies',
    selectedSubcategory: 'Sci-Fi & Neo-Noir',
    searchQuery: '',
  });
  assert.equal(noir.length, 1);
  assert.equal(noir[0].id, 'rev-blade-runner-2049');

  // Search inside pointwise dishes
  const dishMatch = filterReviews({
    reviews: SEED_REVIEWS,
    pointsByReviewId,
    navSection: 'all',
    selectedCategoryId: null,
    selectedSubcategory: null,
    searchQuery: 'Maitake Karaage',
  });
  assert.equal(dishMatch.length, 1);
  assert.equal(dishMatch[0].id, 'rev-kuro-ramen-bar');
});

test('sortReviews and count helpers return accurate ordering and counts', () => {
  const byTitle = sortReviews(SEED_REVIEWS, 'title');
  assert.equal(byTitle[0].title, 'Blade Runner 2049');

  const counts = getCategoryCounts(SEED_CATEGORIES, SEED_REVIEWS);
  assert.equal(counts['cat-movies'], 2);
  assert.equal(counts['cat-manga'], 2);
  assert.equal(counts['cat-restaurants'], 1);

  const subCounts = getSubcategoryCounts(SEED_REVIEWS, 'cat-movies');
  assert.equal(subCounts['Sci-Fi & Neo-Noir'], 1);
  assert.equal(subCounts['World Cinema'], 1);
});

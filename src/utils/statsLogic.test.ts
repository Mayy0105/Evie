import test from 'node:test';
import assert from 'node:assert/strict';
import { SEED_CATEGORIES, SEED_POINTS, SEED_REVIEWS } from '../data/seedData';
import {
  clampTimeMinutes,
  classifyTimeMode,
  computeLibraryStatistics,
  formatDuration,
  getTimeInputLabel,
} from './statsLogic';

test('classifyTimeMode categorizes books/manga as reading, movies/anime as viewing, restaurants as other', () => {
  assert.equal(classifyTimeMode({ name: 'Books', slug: 'books' }), 'reading');
  assert.equal(classifyTimeMode({ name: 'Manga', slug: 'manga' }), 'reading');
  assert.equal(classifyTimeMode({ name: 'Movies', slug: 'movies' }), 'viewing');
  assert.equal(classifyTimeMode({ name: 'Anime', slug: 'anime' }), 'viewing');
  assert.equal(classifyTimeMode({ name: 'Restaurants', slug: 'restaurants' }), 'other');
  assert.equal(getTimeInputLabel({ name: 'Books', slug: 'books' }), 'Reading Time (minutes)');
  assert.equal(getTimeInputLabel({ name: 'Movies', slug: 'movies' }), 'Viewing / Runtime (minutes)');
});

test('formatDuration and clampTimeMinutes produce clean hour/minute formatting', () => {
  assert.equal(formatDuration(0), '0m');
  assert.equal(formatDuration(45), '45m');
  assert.equal(formatDuration(120), '2h');
  assert.equal(formatDuration(164), '2h 44m');
  assert.equal(clampTimeMinutes(-50), 0);
  assert.equal(clampTimeMinutes(500000), 100000);
});

test('computeLibraryStatistics computes accurate totals, category averages, and reading/viewing splits', () => {
  const stats = computeLibraryStatistics(SEED_CATEGORIES, SEED_REVIEWS, SEED_POINTS);

  assert.equal(stats.totalReviewed, 7);
  assert.equal(stats.fiveStarCount, 4);
  assert.equal(stats.totalPointsLogged, SEED_POINTS.length);
  // Seed reading: 270 (Invisible Cities) + 1680 (Vagabond) + 660 (YKK) = 2610m
  assert.equal(stats.readingMinutes, 2610);
  assert.equal(stats.readingCount, 3);
  // Seed viewing: 164 (BR2049) + 98 (ITMFL) + 125 (Spirited Away) = 387m
  assert.equal(stats.viewingMinutes, 387);
  assert.equal(stats.viewingCount, 3);
  // Seed dining/other: 75 (Kuro Ramen)
  assert.equal(stats.otherMinutes, 75);
  assert.equal(stats.totalMinutes, 3072);
  assert.equal(stats.longestEntry?.id, 'rev-vagabond');

  const moviesStat = stats.categoryStats.find((c) => c.categoryId === 'cat-movies');
  assert.ok(moviesStat);
  assert.equal(moviesStat.count, 2);
  assert.equal(moviesStat.averageRating, 4.75);
  assert.equal(moviesStat.totalMinutes, 262);
});

test('computeLibraryStatistics handles empty reviews cleanly without NaN', () => {
  const stats = computeLibraryStatistics(SEED_CATEGORIES, [], []);
  assert.equal(stats.totalReviewed, 0);
  assert.equal(stats.overallAverageRating, null);
  assert.equal(stats.totalMinutes, 0);
  assert.equal(stats.readingSharePercent, 0);
  assert.equal(stats.longestEntry, null);
  assert.equal(stats.highestRatedCategory, null);
});

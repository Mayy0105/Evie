import test from 'node:test';
import assert from 'node:assert/strict';
import { SCHEMA_LIMITS } from '../types/review';
import {
  buildReviewAssistPrompt,
  normalizeAssistResult,
  validateAssistRequest,
} from './aiAssistLogic';

test('validateAssistRequest rejects empty payload, invalid mode, and invalid depth', () => {
  const empty = validateAssistRequest({ title: '   ', mode: 'all' });
  assert.equal(empty.ok, false);

  const badMode = validateAssistRequest({ title: 'Dune', mode: 'invalid' });
  assert.equal(badMode.ok, false);

  const badDepth = validateAssistRequest({ title: 'Dune', mode: 'all', depth: 'ultra' });
  assert.equal(badDepth.ok, false);
});

test('validateAssistRequest defaults depth to fast and clamps rating and existingHighlights', () => {
  const valid = validateAssistRequest({
    title: '  Spirited Away ',
    categoryName: 'Anime',
    subcategory: 'Fantasy & Folklore',
    rating: 4.8,
    pointwiseTitle: 'Favorite Moments',
    existingReviewText: 'Loved the train scene, felt lonely yet hopeful.',
    existingHighlights: ['Train over flooded tracks', '   ', 'No-Face bathhouse'],
    userInstruction: 'Make sense of why this scene hits so hard',
    mode: 'all',
  });

  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.data.title, 'Spirited Away');
    assert.equal(valid.data.rating, 5);
    assert.equal(valid.data.mode, 'all');
    assert.equal(valid.data.depth, 'fast');
    assert.deepEqual(valid.data.existingHighlights, [
      'Train over flooded tracks',
      'No-Face bathhouse',
    ]);
  }
});

test('buildReviewAssistPrompt includes rough notes, saved highlights deduplication, and depth', () => {
  const validated = validateAssistRequest({
    title: 'Kuro Counter Ramen',
    categoryName: 'Restaurants',
    pointwiseTitle: 'Dishes I Liked',
    rating: 4.5,
    existingReviewText: 'smoky broth, chewy noodles, yuzu tare was unreal',
    existingHighlights: ['Smoked Shoyu Ramen'],
    userInstruction: 'Organize my rough tasting notes',
    mode: 'all',
    depth: 'deep',
  });
  assert.equal(validated.ok, true);
  if (!validated.ok) return;

  const prompt = buildReviewAssistPrompt(validated.data);
  assert.match(prompt, /Depth: deep/);
  assert.match(prompt, /Kuro Counter Ramen/);
  assert.match(prompt, /Dishes I Liked/);
  assert.match(prompt, /Already Saved Highlights/);
  assert.match(prompt, /Smoked Shoyu Ramen/);
  assert.match(prompt, /Organize my rough tasting notes/);
});

test('normalizeAssistResult respects mode filtering and clamps oversized text', () => {
  const highlightsOnly = normalizeAssistResult(
    {
      summary: 'Should be stripped in highlights mode',
      reviewInsight: 'Should also be stripped',
      highlights: [
        { text: 'Smoked Shoyu Ramen', note: 'Deep bonito finish' },
        { text: '   ', note: 'ignored empty' },
      ],
    },
    'highlights'
  );

  assert.equal(highlightsOnly.summary, '');
  assert.equal(highlightsOnly.reviewInsight, '');
  assert.equal(highlightsOnly.highlights.length, 1);
  assert.equal(highlightsOnly.highlights[0].text, 'Smoked Shoyu Ramen');

  const summaryOnly = normalizeAssistResult(
    {
      summary: 'A'.repeat(500),
      reviewInsight: 'Clear synthesis of your notes.',
      highlights: [{ text: 'Ignored in summary mode', note: '' }],
    },
    'summary'
  );
  assert.equal(summaryOnly.summary.length, SCHEMA_LIMITS.REVIEW_SUMMARY_MAX);
  assert.equal(summaryOnly.highlights.length, 0);
});

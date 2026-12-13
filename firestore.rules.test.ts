import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Verifies the finalized firestore.rules against the Dirty Dozen security invariants
 * and ensures blueprint-to-rules synchronicity without requiring an external emulator.
 */
const rulesSource = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
const blueprint = JSON.parse(
  fs.readFileSync(path.resolve(process.cwd(), 'firebase-blueprint.json'), 'utf8')
);

test('firestore.rules enforces global default deny safety net', () => {
  assert.match(rulesSource, /match \/\{document=\*\*\}[\s\S]*?allow read, write: if false;/);
});

test('firestore.rules requires verified email on all writes', () => {
  assert.match(rulesSource, /request\.auth\.token\.email_verified == true/);
  const writeBlocks = rulesSource.match(/allow (create|update|delete): if [^;]+;/g) || [];
  assert.ok(writeBlocks.length >= 12, 'Expected create/update/delete blocks across 4 collections');
  for (const block of writeBlocks) {
    assert.match(block, /isVerified\(\)/, `Write block must require isVerified(): ${block}`);
  }
});

test('firestore.rules enforces strict owner-scoped list queries (no blanket reads)', () => {
  const listBlocks = rulesSource.match(/allow list: if [^;]+;/g) || [];
  assert.equal(listBlocks.length, 4);
  for (const block of listBlocks) {
    assert.match(block, /isOwner\(userId\)/);
    assert.match(block, /existing\(\)\.ownerId == request\.auth\.uid/);
  }
});

test('firestore.rules validates all blueprints with hasAll, hasOnly, and path ID regex', () => {
  assert.match(rulesSource, /function isValidCategory\(/);
  assert.match(rulesSource, /function isValidReview\(/);
  assert.match(rulesSource, /function isValidPoint\(/);
  assert.match(rulesSource, /function isValidWishlistItem\(/);
  assert.match(rulesSource, /id\.matches\('\^\[a-zA-Z0-9_\\\\-\]\+\$'\)/);
  assert.match(rulesSource, /data\.keys\(\)\.hasAll\(/);
  assert.match(rulesSource, /data\.keys\(\)\.hasOnly\(/);
  assert.match(rulesSource, /data\.priority in \['high', 'medium', 'low'\]/);
});

test('firestore.rules enforces blueprint maxLength constants and temporal integrity', () => {
  assert.equal(blueprint.entities.Category.properties.name.maxLength, 50);
  assert.equal(blueprint.entities.Review.properties.title.maxLength, 140);
  assert.equal(blueprint.entities.Review.properties.reviewText.maxLength, 10000);
  assert.equal(blueprint.entities.PointwiseItem.properties.text.maxLength, 1000);
  assert.equal(blueprint.entities.WishlistItem.properties.note.maxLength, 400);

  assert.match(rulesSource, /data\.name\.size\(\) <= 50/);
  assert.match(rulesSource, /data\.title\.size\(\) <= 140/);
  assert.match(rulesSource, /data\.reviewText\.size\(\) <= 10000/);
  assert.match(rulesSource, /data\.text\.size\(\) <= 1000/);
  assert.match(rulesSource, /data\.note\.size\(\) <= 400/);
  assert.match(rulesSource, /incoming\(\)\.createdAt == request\.time/);
  assert.match(rulesSource, /incoming\(\)\.updatedAt == request\.time/);
  assert.match(rulesSource, /incoming\(\)\.createdAt == existing\(\)\.createdAt/);
  assert.match(rulesSource, /incoming\(\)\.ownerId == existing\(\)\.ownerId/);
});

test('firestore.rules enforces parent referential integrity for reviews, points, and wishlist', () => {
  assert.match(rulesSource, /existsAfter\(\/databases\/\$\(database\)\/documents\/users\/\$\(userId\)\/categories\/\$\(incoming\(\)\.categoryId\)\)/);
  assert.match(rulesSource, /parentReviewOwnedByUser\(userId, reviewId\)/);
  assert.match(rulesSource, /parentReviewOwnedAfterBatch\(userId, reviewId\)/);
  assert.match(rulesSource, /match \/users\/\{userId\}\/wishlist\/\{itemId\}/);
});

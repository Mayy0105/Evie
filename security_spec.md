# Folio Security Specification (Phase 0: Payload-First Security TDD)

## 1. Data Invariants
1. **Strict Ownership**: Every document under `/users/{userId}/categories/{categoryId}`, `/users/{userId}/reviews/{reviewId}`, and `/users/{userId}/reviews/{reviewId}/points/{pointId}` MUST belong exclusively to `userId == request.auth.uid` with `data.ownerId == request.auth.uid`.
2. **Verified Writes**: Every create, update, and delete operation requires `request.auth != null && request.auth.token.email_verified == true`.
3. **Referential Integrity (Master Gate)**:
   - A `Review` cannot be created unless its referenced `categoryId` exists (or is created atomically in the same batch via `existsAfter`) under `/users/{userId}/categories/{categoryId}`.
   - A `PointwiseItem` cannot be read, created, updated, or deleted unless its parent `Review` under `/users/{userId}/reviews/{reviewId}` exists (or `existsAfter` on create) and is owned by `request.auth.uid`.
4. **Immutable Ownership & Temporal Integrity**:
   - `ownerId` and `createdAt` (and `reviewId` on points) are strictly immutable after creation.
   - `createdAt == request.time` on create; `updatedAt == request.time` on create and update.
5. **Bounded Payloads & Path Hardening**:
   - All document IDs match `^[a-zA-Z0-9_\-]+$` and length <= 128.
   - All strings have explicit `.size()` bounds; `subcategories` array is bounded `<= 30` with element type/length validation; no shadow/ghost fields permitted.

## 2. The "Dirty Dozen" Attack Payloads
1. **Unauthenticated Read**: `GET /users/u1/reviews/r1` without `request.auth` -> `PERMISSION_DENIED`.
2. **Cross-User Read (PII / Private Data Leak)**: User `u2` calls `GET /users/u1/reviews/r1` -> `PERMISSION_DENIED`.
3. **Unverified Email Write**: User `u1` with `email_verified: false` creates a review -> `PERMISSION_DENIED`.
4. **Identity Spoofing on Create**: User `u1` writes `ownerId: "u2"` under `/users/u1/reviews/r1` -> `PERMISSION_DENIED`.
5. **Shadow / Ghost Field Injection**: User `u1` creates a review including `isAdmin: true` -> `PERMISSION_DENIED`.
6. **Orphaned Review Create**: User `u1` creates a review pointing to nonexistent `categoryId: "missing-cat"` -> `PERMISSION_DENIED`.
7. **Orphaned Pointwise Create**: User `u1` creates a point under `/users/u1/reviews/missing-rev/points/p1` -> `PERMISSION_DENIED`.
8. **Path ID Poisoning**: User `u1` attempts write to `/users/u1/reviews/` with 200-char or symbol-injected ID `bad$id!` -> `PERMISSION_DENIED`.
9. **Value Poisoning on Update**: User `u1` updates `rating` to `"five"` or `99` -> `PERMISSION_DENIED`.
10. **Immutable Field Tampering**: User `u1` updates `createdAt` or `ownerId` on an existing review -> `PERMISSION_DENIED`.
11. **Client Timestamp Forgery**: User `u1` sends a custom `updatedAt` timestamp not equal to `request.time` -> `PERMISSION_DENIED`.
12. **Array / Resource Exhaustion**: User `u1` submits a category with 35 subcategories or a 20,000-character reviewText -> `PERMISSION_DENIED`.

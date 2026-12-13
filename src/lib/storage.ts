import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { SEED_CATEGORIES, SEED_POINTS, SEED_REVIEWS, SEED_WISHLIST } from '../data/seedData';
import type {
  Category,
  CoverTone,
  PointwiseItem,
  Review,
  WishlistItem,
  WishlistPriority,
} from '../types/review';
import { SCHEMA_LIMITS } from '../types/review';
import { clampRating, slugify } from '../utils/reviewLogic';
import { normalizePriority } from '../utils/wishlistLogic';
import { db, handleFirestoreError, OperationType } from './firebase';

const LOCAL_STORAGE_KEY = 'folio_review_journal_v1';
const LOCAL_COVERS_KEY = 'folio_local_covers_v1';

export interface LibrarySnapshot {
  categories: Category[];
  reviews: Review[];
  points: PointwiseItem[];
  wishlist: WishlistItem[];
}

function toIsoString(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string') {
    return value;
  }
  return new Date().toISOString();
}

export function loadLocalLibrary(): LibrarySnapshot {
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) {
      const seeded: LibrarySnapshot = {
        categories: SEED_CATEGORIES,
        reviews: SEED_REVIEWS,
        points: SEED_POINTS,
        wishlist: SEED_WISHLIST,
      };
      saveLocalLibrary(seeded);
      return seeded;
    }
    const parsed = JSON.parse(raw) as Partial<LibrarySnapshot>;
    const seedTimeById = new Map(SEED_REVIEWS.map((r) => [r.id, r.timeMinutes]));
    const hydratedReviews = Array.isArray(parsed.reviews)
      ? parsed.reviews.map((rev) => ({
          ...rev,
          timeMinutes:
            typeof rev.timeMinutes === 'number'
              ? rev.timeMinutes
              : (seedTimeById.get(rev.id) ?? 0),
        }))
      : SEED_REVIEWS;

    const hydratedWishlist: WishlistItem[] = Array.isArray(parsed.wishlist)
      ? parsed.wishlist.map((item) => ({
          ...item,
          priority: normalizePriority(item.priority),
        }))
      : SEED_WISHLIST;

    return {
      categories: Array.isArray(parsed.categories) ? parsed.categories : SEED_CATEGORIES,
      reviews: hydratedReviews,
      points: Array.isArray(parsed.points) ? parsed.points : SEED_POINTS,
      wishlist: hydratedWishlist,
    };
  } catch {
    return {
      categories: SEED_CATEGORIES,
      reviews: SEED_REVIEWS,
      points: SEED_POINTS,
      wishlist: SEED_WISHLIST,
    };
  }
}

export function saveLocalLibrary(snapshot: LibrarySnapshot): void {
  try {
    window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function getLocalCoverMap(): Record<string, string> {
  try {
    const raw = window.localStorage.getItem(LOCAL_COVERS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, string>) : {};
  } catch {
    return {};
  }
}

export function resolveCoverImageSrc(coverUrl: string): string {
  if (!coverUrl) return '';
  if (coverUrl.startsWith('local-cover:')) {
    const key = coverUrl.slice('local-cover:'.length);
    const map = getLocalCoverMap();
    return map[key] || '';
  }
  return coverUrl;
}

export async function storeUploadedCoverFile(file: File): Promise<string> {
  const dataUrl = await compressImageToDataUrl(file, 640, 0.82);
  const coverId = `cov-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  const map = getLocalCoverMap();
  map[coverId] = dataUrl;
  try {
    window.localStorage.setItem(LOCAL_COVERS_KEY, JSON.stringify(map));
  } catch {
    // If localStorage is tight, prune oldest entries and retry
    const keys = Object.keys(map);
    if (keys.length > 4) {
      delete map[keys[0]];
      window.localStorage.setItem(LOCAL_COVERS_KEY, JSON.stringify(map));
    }
  }
  return `local-cover:${coverId}`;
}

function compressImageToDataUrl(file: File, maxDimension: number, quality: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Selected file is not a valid image.'));
      img.onload = () => {
        const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

// --- Cloud Firestore Repository (Bounded Queries + Structured Error Handling) ---

export async function loadCloudLibrary(uid: string): Promise<LibrarySnapshot> {
  const categoriesPath = `users/${uid}/categories`;
  const reviewsPath = `users/${uid}/reviews`;

  let categories: Category[] = [];
  let reviews: Review[] = [];
  const points: PointwiseItem[] = [];

  try {
    const catQuery = query(
      collection(db, categoriesPath),
      where('ownerId', '==', uid),
      limit(100)
    );
    const catSnap = await getDocs(catQuery);
    categories = catSnap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        id: docSnap.id,
        ownerId: String(d.ownerId || uid),
        name: String(d.name || 'Untitled'),
        slug: String(d.slug || slugify(String(d.name || 'untitled'))),
        defaultPointwiseTitle: String(d.defaultPointwiseTitle || 'Favorite Notes'),
        subcategories: Array.isArray(d.subcategories) ? d.subcategories.map(String) : [],
        createdAt: toIsoString(d.createdAt),
        updatedAt: toIsoString(d.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, categoriesPath);
  }

  try {
    const revQuery = query(
      collection(db, reviewsPath),
      where('ownerId', '==', uid),
      limit(150)
    );
    const revSnap = await getDocs(revQuery);
    reviews = revSnap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        id: docSnap.id,
        ownerId: String(d.ownerId || uid),
        categoryId: String(d.categoryId || ''),
        subcategory: String(d.subcategory || ''),
        title: String(d.title || 'Untitled'),
        creator: String(d.creator || ''),
        year: String(d.year || ''),
        rating: clampRating(Number(d.rating ?? 0)),
        summary: String(d.summary || ''),
        reviewText: String(d.reviewText || ''),
        coverUrl: String(d.coverUrl || ''),
        coverTone: (String(d.coverTone || 'ink') as CoverTone),
        pointwiseTitle: String(d.pointwiseTitle || 'Highlights'),
        favorite: Boolean(d.favorite),
        timeMinutes: Math.max(0, Math.min(SCHEMA_LIMITS.TIME_MINUTES_MAX, Math.round(Number(d.timeMinutes ?? 0)))),
        createdAt: toIsoString(d.createdAt),
        updatedAt: toIsoString(d.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, reviewsPath);
  }

  // Load pointwise highlights for each review (bounded per review)
  for (const rev of reviews) {
    const ptsPath = `users/${uid}/reviews/${rev.id}/points`;
    try {
      const ptsQuery = query(
        collection(db, ptsPath),
        where('ownerId', '==', uid),
        where('reviewId', '==', rev.id),
        limit(100)
      );
      const ptsSnap = await getDocs(ptsQuery);
      for (const ptDoc of ptsSnap.docs) {
        const d = ptDoc.data();
        points.push({
          id: ptDoc.id,
          ownerId: String(d.ownerId || uid),
          reviewId: String(d.reviewId || rev.id),
          text: String(d.text || ''),
          note: String(d.note || ''),
          order: Number(d.order ?? 0),
          createdAt: toIsoString(d.createdAt),
          updatedAt: toIsoString(d.updatedAt),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, ptsPath);
    }
  }

  const wishlistPath = `users/${uid}/wishlist`;
  let wishlist: WishlistItem[] = [];
  try {
    const wishQuery = query(
      collection(db, wishlistPath),
      where('ownerId', '==', uid),
      limit(150)
    );
    const wishSnap = await getDocs(wishQuery);
    wishlist = wishSnap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        id: docSnap.id,
        ownerId: String(d.ownerId || uid),
        categoryId: String(d.categoryId || ''),
        subcategory: String(d.subcategory || ''),
        title: String(d.title || 'Untitled'),
        creator: String(d.creator || ''),
        coverUrl: String(d.coverUrl || ''),
        coverTone: String(d.coverTone || 'ink') as CoverTone,
        priority: normalizePriority(d.priority),
        note: String(d.note || ''),
        createdAt: toIsoString(d.createdAt),
        updatedAt: toIsoString(d.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, wishlistPath);
  }

  return { categories, reviews, points, wishlist };
}

export async function seedCloudLibrary(uid: string, snapshot: LibrarySnapshot): Promise<void> {
  const batch = writeBatch(db);

  for (const cat of snapshot.categories.slice(0, 10)) {
    const ref = doc(db, `users/${uid}/categories`, cat.id);
    batch.set(ref, {
      ownerId: uid,
      name: cat.name.slice(0, SCHEMA_LIMITS.CATEGORY_NAME_MAX),
      slug: slugify(cat.slug || cat.name),
      defaultPointwiseTitle: cat.defaultPointwiseTitle.slice(0, SCHEMA_LIMITS.POINTWISE_TITLE_MAX),
      subcategories: cat.subcategories.slice(0, SCHEMA_LIMITS.SUBCATEGORY_MAX_COUNT),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  for (const rev of snapshot.reviews.slice(0, 10)) {
    const ref = doc(db, `users/${uid}/reviews`, rev.id);
    batch.set(ref, {
      ownerId: uid,
      categoryId: rev.categoryId,
      subcategory: rev.subcategory.slice(0, SCHEMA_LIMITS.SUBCATEGORY_MAX_LENGTH),
      title: rev.title.slice(0, SCHEMA_LIMITS.REVIEW_TITLE_MAX),
      creator: rev.creator.slice(0, SCHEMA_LIMITS.REVIEW_CREATOR_MAX),
      year: rev.year.slice(0, SCHEMA_LIMITS.REVIEW_YEAR_MAX),
      rating: clampRating(rev.rating),
      summary: rev.summary.slice(0, SCHEMA_LIMITS.REVIEW_SUMMARY_MAX),
      reviewText: rev.reviewText.slice(0, SCHEMA_LIMITS.REVIEW_TEXT_MAX),
      coverUrl: rev.coverUrl.slice(0, SCHEMA_LIMITS.COVER_URL_MAX),
      coverTone: rev.coverTone.slice(0, SCHEMA_LIMITS.COVER_TONE_MAX),
      pointwiseTitle: rev.pointwiseTitle.slice(0, SCHEMA_LIMITS.POINTWISE_TITLE_MAX),
      favorite: Boolean(rev.favorite),
      timeMinutes: Math.max(0, Math.min(SCHEMA_LIMITS.TIME_MINUTES_MAX, Math.round(rev.timeMinutes ?? 0))),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  for (const pt of snapshot.points.slice(0, 30)) {
    const ref = doc(db, `users/${uid}/reviews/${pt.reviewId}/points`, pt.id);
    batch.set(ref, {
      ownerId: uid,
      reviewId: pt.reviewId,
      text: pt.text.slice(0, SCHEMA_LIMITS.POINT_TEXT_MAX),
      note: pt.note.slice(0, SCHEMA_LIMITS.POINT_NOTE_MAX),
      order: Math.max(0, Math.min(10000, pt.order)),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  for (const item of snapshot.wishlist.slice(0, 10)) {
    const ref = doc(db, `users/${uid}/wishlist`, item.id);
    batch.set(ref, {
      ownerId: uid,
      categoryId: item.categoryId,
      subcategory: item.subcategory.slice(0, SCHEMA_LIMITS.SUBCATEGORY_MAX_LENGTH),
      title: item.title.slice(0, SCHEMA_LIMITS.REVIEW_TITLE_MAX),
      creator: item.creator.slice(0, SCHEMA_LIMITS.REVIEW_CREATOR_MAX),
      coverUrl: item.coverUrl.slice(0, SCHEMA_LIMITS.COVER_URL_MAX),
      coverTone: item.coverTone.slice(0, SCHEMA_LIMITS.COVER_TONE_MAX),
      priority: normalizePriority(item.priority),
      note: item.note.slice(0, SCHEMA_LIMITS.WISHLIST_NOTE_MAX),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }
}

export async function createCloudCategory(uid: string, category: Category): Promise<void> {
  const path = `users/${uid}/categories/${category.id}`;
  try {
    await setDoc(doc(db, path), {
      ownerId: uid,
      name: category.name.trim().slice(0, SCHEMA_LIMITS.CATEGORY_NAME_MAX),
      slug: slugify(category.slug || category.name),
      defaultPointwiseTitle: category.defaultPointwiseTitle
        .trim()
        .slice(0, SCHEMA_LIMITS.POINTWISE_TITLE_MAX),
      subcategories: category.subcategories
        .map((s) => s.trim().slice(0, SCHEMA_LIMITS.SUBCATEGORY_MAX_LENGTH))
        .filter(Boolean)
        .slice(0, SCHEMA_LIMITS.SUBCATEGORY_MAX_COUNT),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCloudCategorySubcategories(
  uid: string,
  categoryId: string,
  subcategories: string[]
): Promise<void> {
  const path = `users/${uid}/categories/${categoryId}`;
  try {
    await updateDoc(doc(db, path), {
      subcategories: subcategories
        .map((s) => s.trim().slice(0, SCHEMA_LIMITS.SUBCATEGORY_MAX_LENGTH))
        .filter(Boolean)
        .slice(0, SCHEMA_LIMITS.SUBCATEGORY_MAX_COUNT),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createCloudReviewWithPoints(
  uid: string,
  review: Review,
  initialPoints: PointwiseItem[]
): Promise<void> {
  const reviewPath = `users/${uid}/reviews/${review.id}`;
  const batch = writeBatch(db);

  batch.set(doc(db, reviewPath), {
    ownerId: uid,
    categoryId: review.categoryId,
    subcategory: review.subcategory.trim().slice(0, SCHEMA_LIMITS.SUBCATEGORY_MAX_LENGTH),
    title: review.title.trim().slice(0, SCHEMA_LIMITS.REVIEW_TITLE_MAX),
    creator: review.creator.trim().slice(0, SCHEMA_LIMITS.REVIEW_CREATOR_MAX),
    year: review.year.trim().slice(0, SCHEMA_LIMITS.REVIEW_YEAR_MAX),
    rating: clampRating(review.rating),
    summary: review.summary.trim().slice(0, SCHEMA_LIMITS.REVIEW_SUMMARY_MAX),
    reviewText: review.reviewText.trim().slice(0, SCHEMA_LIMITS.REVIEW_TEXT_MAX),
    coverUrl: review.coverUrl.trim().slice(0, SCHEMA_LIMITS.COVER_URL_MAX),
    coverTone: review.coverTone.slice(0, SCHEMA_LIMITS.COVER_TONE_MAX),
    pointwiseTitle: review.pointwiseTitle.trim().slice(0, SCHEMA_LIMITS.POINTWISE_TITLE_MAX),
    favorite: Boolean(review.favorite),
    timeMinutes: Math.max(0, Math.min(SCHEMA_LIMITS.TIME_MINUTES_MAX, Math.round(review.timeMinutes ?? 0))),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  for (const pt of initialPoints) {
    const ptRef = doc(db, `users/${uid}/reviews/${review.id}/points`, pt.id);
    batch.set(ptRef, {
      ownerId: uid,
      reviewId: review.id,
      text: pt.text.trim().slice(0, SCHEMA_LIMITS.POINT_TEXT_MAX),
      note: pt.note.trim().slice(0, SCHEMA_LIMITS.POINT_NOTE_MAX),
      order: Math.max(0, Math.min(10000, pt.order)),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, reviewPath);
  }
}

export async function updateCloudReview(uid: string, review: Review): Promise<void> {
  const path = `users/${uid}/reviews/${review.id}`;
  try {
    await updateDoc(doc(db, path), {
      categoryId: review.categoryId,
      subcategory: review.subcategory.trim().slice(0, SCHEMA_LIMITS.SUBCATEGORY_MAX_LENGTH),
      title: review.title.trim().slice(0, SCHEMA_LIMITS.REVIEW_TITLE_MAX),
      creator: review.creator.trim().slice(0, SCHEMA_LIMITS.REVIEW_CREATOR_MAX),
      year: review.year.trim().slice(0, SCHEMA_LIMITS.REVIEW_YEAR_MAX),
      rating: clampRating(review.rating),
      summary: review.summary.trim().slice(0, SCHEMA_LIMITS.REVIEW_SUMMARY_MAX),
      reviewText: review.reviewText.trim().slice(0, SCHEMA_LIMITS.REVIEW_TEXT_MAX),
      coverUrl: review.coverUrl.trim().slice(0, SCHEMA_LIMITS.COVER_URL_MAX),
      coverTone: review.coverTone.slice(0, SCHEMA_LIMITS.COVER_TONE_MAX),
      pointwiseTitle: review.pointwiseTitle.trim().slice(0, SCHEMA_LIMITS.POINTWISE_TITLE_MAX),
      favorite: Boolean(review.favorite),
      timeMinutes: Math.max(0, Math.min(SCHEMA_LIMITS.TIME_MINUTES_MAX, Math.round(review.timeMinutes ?? 0))),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateCloudReviewRating(
  uid: string,
  reviewId: string,
  rating: number
): Promise<void> {
  const path = `users/${uid}/reviews/${reviewId}`;
  try {
    await updateDoc(doc(db, path), {
      rating: clampRating(rating),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateCloudReviewFavorite(
  uid: string,
  reviewId: string,
  favorite: boolean
): Promise<void> {
  const path = `users/${uid}/reviews/${reviewId}`;
  try {
    await updateDoc(doc(db, path), {
      favorite: Boolean(favorite),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateCloudReviewCover(
  uid: string,
  reviewId: string,
  coverUrl: string,
  coverTone: CoverTone
): Promise<void> {
  const path = `users/${uid}/reviews/${reviewId}`;
  try {
    await updateDoc(doc(db, path), {
      coverUrl: coverUrl.trim().slice(0, SCHEMA_LIMITS.COVER_URL_MAX),
      coverTone: coverTone.slice(0, SCHEMA_LIMITS.COVER_TONE_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateCloudReviewPointwiseTitle(
  uid: string,
  reviewId: string,
  pointwiseTitle: string
): Promise<void> {
  const path = `users/${uid}/reviews/${reviewId}`;
  try {
    await updateDoc(doc(db, path), {
      pointwiseTitle: pointwiseTitle.trim().slice(0, SCHEMA_LIMITS.POINTWISE_TITLE_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudReviewAndPoints(
  uid: string,
  reviewId: string,
  pointIds: string[]
): Promise<void> {
  const path = `users/${uid}/reviews/${reviewId}`;
  try {
    const batch = writeBatch(db);
    for (const ptId of pointIds) {
      batch.delete(doc(db, `users/${uid}/reviews/${reviewId}/points`, ptId));
    }
    batch.delete(doc(db, path));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createCloudPoint(uid: string, point: PointwiseItem): Promise<void> {
  const path = `users/${uid}/reviews/${point.reviewId}/points/${point.id}`;
  try {
    await setDoc(doc(db, path), {
      ownerId: uid,
      reviewId: point.reviewId,
      text: point.text.trim().slice(0, SCHEMA_LIMITS.POINT_TEXT_MAX),
      note: point.note.trim().slice(0, SCHEMA_LIMITS.POINT_NOTE_MAX),
      order: Math.max(0, Math.min(10000, point.order)),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCloudPoint(
  uid: string,
  reviewId: string,
  pointId: string,
  text: string,
  note: string
): Promise<void> {
  const path = `users/${uid}/reviews/${reviewId}/points/${pointId}`;
  try {
    await updateDoc(doc(db, path), {
      text: text.trim().slice(0, SCHEMA_LIMITS.POINT_TEXT_MAX),
      note: note.trim().slice(0, SCHEMA_LIMITS.POINT_NOTE_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudPoint(
  uid: string,
  reviewId: string,
  pointId: string
): Promise<void> {
  const path = `users/${uid}/reviews/${reviewId}/points/${pointId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createCloudWishlistItem(
  uid: string,
  item: WishlistItem
): Promise<void> {
  const path = `users/${uid}/wishlist/${item.id}`;
  try {
    await setDoc(doc(db, path), {
      ownerId: uid,
      categoryId: item.categoryId,
      subcategory: item.subcategory.trim().slice(0, SCHEMA_LIMITS.SUBCATEGORY_MAX_LENGTH),
      title: item.title.trim().slice(0, SCHEMA_LIMITS.REVIEW_TITLE_MAX),
      creator: item.creator.trim().slice(0, SCHEMA_LIMITS.REVIEW_CREATOR_MAX),
      coverUrl: item.coverUrl.trim().slice(0, SCHEMA_LIMITS.COVER_URL_MAX),
      coverTone: item.coverTone.slice(0, SCHEMA_LIMITS.COVER_TONE_MAX),
      priority: normalizePriority(item.priority),
      note: item.note.trim().slice(0, SCHEMA_LIMITS.WISHLIST_NOTE_MAX),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCloudWishlistItem(
  uid: string,
  item: WishlistItem
): Promise<void> {
  const path = `users/${uid}/wishlist/${item.id}`;
  try {
    await updateDoc(doc(db, path), {
      categoryId: item.categoryId,
      subcategory: item.subcategory.trim().slice(0, SCHEMA_LIMITS.SUBCATEGORY_MAX_LENGTH),
      title: item.title.trim().slice(0, SCHEMA_LIMITS.REVIEW_TITLE_MAX),
      creator: item.creator.trim().slice(0, SCHEMA_LIMITS.REVIEW_CREATOR_MAX),
      coverUrl: item.coverUrl.trim().slice(0, SCHEMA_LIMITS.COVER_URL_MAX),
      coverTone: item.coverTone.slice(0, SCHEMA_LIMITS.COVER_TONE_MAX),
      priority: normalizePriority(item.priority),
      note: item.note.trim().slice(0, SCHEMA_LIMITS.WISHLIST_NOTE_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateCloudWishlistPriority(
  uid: string,
  itemId: string,
  priority: WishlistPriority
): Promise<void> {
  const path = `users/${uid}/wishlist/${itemId}`;
  try {
    await updateDoc(doc(db, path), {
      priority: normalizePriority(priority),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudWishlistItem(
  uid: string,
  itemId: string
): Promise<void> {
  const path = `users/${uid}/wishlist/${itemId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { Plus, Search } from 'lucide-react';
import { CategoryModal } from './components/CategoryModal';
import { CategorySidebar } from './components/CategorySidebar';
import { CategoriesOverview } from './components/CategoriesOverview';
import { ErrorBoundary } from './components/ErrorBoundary';
import { EvieLogo } from './components/EvieLogo';
import { ReviewCard } from './components/ReviewCard';
import { ReviewDetailView } from './components/ReviewDetailView';
import { ReviewModal, type ReviewDraftPayload } from './components/ReviewModal';
import { StatisticsDashboard } from './components/StatisticsDashboard';
import { WishlistModal, type WishlistDraftPayload } from './components/WishlistModal';
import { WishlistView } from './components/WishlistView';
import {
  SEED_CATEGORIES,
  SEED_POINTS,
  SEED_REVIEWS,
  SEED_WISHLIST,
} from './data/seedData';
import { auth, googleProvider } from './lib/firebase';
import {
  createCloudCategory,
  createCloudPoint,
  createCloudReviewWithPoints,
  createCloudWishlistItem,
  deleteCloudPoint,
  deleteCloudReviewAndPoints,
  deleteCloudWishlistItem,
  loadCloudLibrary,
  loadLocalLibrary,
  saveLocalLibrary,
  seedCloudLibrary,
  updateCloudCategorySubcategories,
  updateCloudPoint,
  updateCloudReview,
  updateCloudReviewCover,
  updateCloudReviewFavorite,
  updateCloudReviewPointwiseTitle,
  updateCloudReviewRating,
  updateCloudWishlistItem,
  updateCloudWishlistPriority,
} from './lib/storage';
import type {
  Category,
  CoverTone,
  NavSection,
  PointwiseItem,
  Review,
  SortOption,
  WishlistItem,
  WishlistPriority,
} from './types/review';
import {
  addSubcategoryToList,
  filterReviews,
  generateDocId,
  getCategoryCounts,
  getSubcategoryCounts,
  groupPointsByReviewId,
  slugify,
  sortReviews,
} from './utils/reviewLogic';
import { buildReviewPrefillFromWishlist } from './utils/wishlistLogic';

function FolioApp() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [loadingCloud, setLoadingCloud] = useState(false);
  const [syncingCloud, setSyncingCloud] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const [categories, setCategories] = useState<Category[]>(() => loadLocalLibrary().categories);
  const [reviews, setReviews] = useState<Review[]>(() => loadLocalLibrary().reviews);
  const [points, setPoints] = useState<PointwiseItem[]>(() => loadLocalLibrary().points);
  const [wishlist, setWishlist] = useState<WishlistItem[]>(() => loadLocalLibrary().wishlist);

  const [navSection, setNavSection] = useState<NavSection>('all');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [selectedSubcategory, setSelectedSubcategory] = useState<string | null>(null);
  const [activeReviewId, setActiveReviewId] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('newest');

  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [editingReview, setEditingReview] = useState<Review | null>(null);
  const [convertingWishlistItem, setConvertingWishlistItem] = useState<WishlistItem | null>(null);
  const [wishlistModalOpen, setWishlistModalOpen] = useState(false);
  const [editingWishlistItem, setEditingWishlistItem] = useState<WishlistItem | null>(null);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);

  // Sync local storage whenever working in local mode (signed out)
  useEffect(() => {
    if (authReady && !user) {
      saveLocalLibrary({ categories, reviews, points, wishlist });
    }
  }, [categories, reviews, points, wishlist, authReady, user]);

  // Subscribe to Firebase Auth readiness
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);

      if (nextUser) {
        setLoadingCloud(true);
        try {
          const cloudData = await loadCloudLibrary(nextUser.uid);
          setCategories(cloudData.categories);
          setReviews(cloudData.reviews);
          setPoints(cloudData.points);
          setWishlist(cloudData.wishlist);
          setActiveReviewId(null);
        } catch (err) {
          setStatusNotice(
            err instanceof Error ? 'Unable to load cloud library. Showing local view.' : null
          );
        } finally {
          setLoadingCloud(false);
        }
      } else {
        const local = loadLocalLibrary();
        setCategories(local.categories);
        setReviews(local.reviews);
        setPoints(local.points);
        setWishlist(local.wishlist);
      }
    });
    return unsubscribe;
  }, []);

  const showNotice = (msg: string) => {
    setStatusNotice(msg);
    window.setTimeout(() => {
      setStatusNotice((curr) => (curr === msg ? null : curr));
    }, 3500);
  };

  const handleSignIn = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch {
      showNotice('Sign-in was canceled or blocked by the browser.');
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setActiveReviewId(null);
    showNotice('Signed out. Viewing local shelves.');
  };

  const handleImportStarterToCloud = async () => {
    if (!user) return;
    setSyncingCloud(true);
    try {
      const starter = {
        categories: SEED_CATEGORIES.map((c) => ({ ...c, ownerId: user.uid })),
        reviews: SEED_REVIEWS.map((r) => ({ ...r, ownerId: user.uid })),
        points: SEED_POINTS.map((p) => ({ ...p, ownerId: user.uid })),
        wishlist: SEED_WISHLIST.map((w) => ({ ...w, ownerId: user.uid })),
      };
      await seedCloudLibrary(user.uid, starter);
      const refreshed = await loadCloudLibrary(user.uid);
      setCategories(refreshed.categories);
      setReviews(refreshed.reviews);
      setPoints(refreshed.points);
      setWishlist(refreshed.wishlist);
      showNotice('Starter shelf imported to your cloud account.');
    } finally {
      setSyncingCloud(false);
    }
  };

  // Derived maps & filtered lists
  const categoryById = useMemo(() => {
    const map: Record<string, Category> = {};
    for (const c of categories) map[c.id] = c;
    return map;
  }, [categories]);

  const pointsByReviewId = useMemo(() => groupPointsByReviewId(points), [points]);

  const highlightsCount = useMemo(
    () => reviews.filter((r) => (pointsByReviewId[r.id] || []).length > 0).length,
    [reviews, pointsByReviewId]
  );

  const categoryCounts = useMemo(
    () => getCategoryCounts(categories, reviews),
    [categories, reviews]
  );

  const subcategoryCountsByCategory = useMemo(() => {
    const map: Record<string, Record<string, number>> = {};
    for (const c of categories) {
      map[c.id] = getSubcategoryCounts(reviews, c.id);
    }
    return map;
  }, [categories, reviews]);

  const visibleReviews = useMemo(() => {
    const filtered = filterReviews({
      reviews,
      pointsByReviewId,
      navSection,
      selectedCategoryId,
      selectedSubcategory,
      searchQuery,
    });
    return sortReviews(filtered, sortBy);
  }, [reviews, pointsByReviewId, navSection, selectedCategoryId, selectedSubcategory, searchQuery, sortBy]);

  const activeReview = activeReviewId
    ? reviews.find((r) => r.id === activeReviewId) || null
    : null;

  const selectedCategory = selectedCategoryId ? categoryById[selectedCategoryId] || null : null;

  // --- CRUD Handlers ---

  const handleCreateCategory = async (input: {
    name: string;
    defaultPointwiseTitle: string;
    subcategories: string[];
  }) => {
    const now = new Date().toISOString();
    const newCat: Category = {
      id: generateDocId('cat'),
      ownerId: user?.uid || 'local-user',
      name: input.name,
      slug: slugify(input.name),
      defaultPointwiseTitle: input.defaultPointwiseTitle,
      subcategories: input.subcategories,
      createdAt: now,
      updatedAt: now,
    };

    setCategories((prev) => [...prev, newCat]);
    setSelectedCategoryId(newCat.id);
    setSelectedSubcategory(null);
    setNavSection('all');
    setActiveReviewId(null);

    if (user) {
      await createCloudCategory(user.uid, newCat);
    }
  };

  const handleQuickAddSubcategory = async (categoryId: string, subName: string) => {
    const target = categoryById[categoryId];
    if (!target) return;
    const nextSubs = addSubcategoryToList(target.subcategories, subName);
    if (nextSubs.length === target.subcategories.length) return;

    const now = new Date().toISOString();
    setCategories((prev) =>
      prev.map((c) =>
        c.id === categoryId ? { ...c, subcategories: nextSubs, updatedAt: now } : c
      )
    );
    setSelectedCategoryId(categoryId);
    setSelectedSubcategory(subName.trim());

    if (user) {
      await updateCloudCategorySubcategories(user.uid, categoryId, nextSubs);
    }
  };

  const handleSaveReview = async (payload: ReviewDraftPayload, editingId?: string) => {
    const now = new Date().toISOString();

    // If user typed a brand-new subcategory inside the modal, persist it to the category too
    if (payload.newSubcategoryToSave) {
      await handleQuickAddSubcategory(payload.categoryId, payload.newSubcategoryToSave);
    }

    if (editingId) {
      const existing = reviews.find((r) => r.id === editingId);
      if (!existing) return;
      const updated: Review = {
        ...existing,
        categoryId: payload.categoryId,
        subcategory: payload.subcategory,
        title: payload.title,
        creator: payload.creator,
        year: payload.year,
        rating: payload.rating,
        summary: payload.summary,
        reviewText: payload.reviewText,
        coverUrl: payload.coverUrl,
        coverTone: payload.coverTone,
        pointwiseTitle: payload.pointwiseTitle,
        favorite: payload.favorite,
        timeMinutes: payload.timeMinutes,
        updatedAt: now,
      };
      setReviews((prev) => prev.map((r) => (r.id === editingId ? updated : r)));

      const appendedPoints: PointwiseItem[] =
        payload.initialPoints.length > 0
          ? payload.initialPoints.map((pt, index) => ({
              id: generateDocId('pt'),
              ownerId: existing.ownerId,
              reviewId: editingId,
              text: pt.text,
              note: pt.note,
              order: (pointsByReviewId[editingId] || []).length + index,
              createdAt: now,
              updatedAt: now,
            }))
          : [];

      if (appendedPoints.length > 0) {
        setPoints((prev) => [...prev, ...appendedPoints]);
      }

      setReviewModalOpen(false);
      setEditingReview(null);

      if (user) {
        await updateCloudReview(user.uid, updated);
        for (const pt of appendedPoints) {
          await createCloudPoint(user.uid, pt);
        }
      }
      return;
    }

    const reviewId = generateDocId('rev');
    const ownerId = user?.uid || 'local-user';
    const createdReview: Review = {
      id: reviewId,
      ownerId,
      categoryId: payload.categoryId,
      subcategory: payload.subcategory,
      title: payload.title,
      creator: payload.creator,
      year: payload.year,
      rating: payload.rating,
      summary: payload.summary,
      reviewText: payload.reviewText,
      coverUrl: payload.coverUrl,
      coverTone: payload.coverTone,
      pointwiseTitle: payload.pointwiseTitle,
      favorite: payload.favorite,
      timeMinutes: payload.timeMinutes,
      createdAt: now,
      updatedAt: now,
    };

    const createdPoints: PointwiseItem[] = payload.initialPoints.map((pt, index) => ({
      id: generateDocId('pt'),
      ownerId,
      reviewId,
      text: pt.text,
      note: pt.note,
      order: index,
      createdAt: now,
      updatedAt: now,
    }));

    const sourceWishlist = convertingWishlistItem;

    setReviews((prev) => [createdReview, ...prev]);
    if (createdPoints.length > 0) {
      setPoints((prev) => [...prev, ...createdPoints]);
    }
    if (sourceWishlist) {
      setWishlist((prev) => prev.filter((item) => item.id !== sourceWishlist.id));
    }

    setReviewModalOpen(false);
    setEditingReview(null);
    setConvertingWishlistItem(null);
    setActiveReviewId(reviewId);

    if (sourceWishlist) {
      showNotice(`Moved "${createdReview.title}" from Up Next to your reviews.`);
    }

    if (user) {
      await createCloudReviewWithPoints(user.uid, createdReview, createdPoints);
      if (sourceWishlist) {
        await deleteCloudWishlistItem(user.uid, sourceWishlist.id);
      }
    }
  };

  const handleDeleteReview = async (reviewId: string) => {
    const relatedPointIds = points.filter((p) => p.reviewId === reviewId).map((p) => p.id);
    setReviews((prev) => prev.filter((r) => r.id !== reviewId));
    setPoints((prev) => prev.filter((p) => p.reviewId !== reviewId));
    setActiveReviewId(null);

    if (user) {
      await deleteCloudReviewAndPoints(user.uid, reviewId, relatedPointIds);
    }
  };

  const handleUpdateRating = async (reviewId: string, rating: number) => {
    const now = new Date().toISOString();
    setReviews((prev) =>
      prev.map((r) => (r.id === reviewId ? { ...r, rating, updatedAt: now } : r))
    );
    if (user) {
      await updateCloudReviewRating(user.uid, reviewId, rating);
    }
  };

  const handleToggleFavorite = async (reviewId: string, favorite: boolean) => {
    const now = new Date().toISOString();
    setReviews((prev) =>
      prev.map((r) => (r.id === reviewId ? { ...r, favorite, updatedAt: now } : r))
    );
    if (user) {
      await updateCloudReviewFavorite(user.uid, reviewId, favorite);
    }
  };

  const handleUpdateCover = async (
    reviewId: string,
    coverUrl: string,
    coverTone: CoverTone
  ) => {
    const now = new Date().toISOString();
    setReviews((prev) =>
      prev.map((r) =>
        r.id === reviewId ? { ...r, coverUrl, coverTone, updatedAt: now } : r
      )
    );
    if (user) {
      await updateCloudReviewCover(user.uid, reviewId, coverUrl, coverTone);
    }
  };

  const handleUpdatePointwiseTitle = async (reviewId: string, pointwiseTitle: string) => {
    const now = new Date().toISOString();
    setReviews((prev) =>
      prev.map((r) =>
        r.id === reviewId ? { ...r, pointwiseTitle, updatedAt: now } : r
      )
    );
    if (user) {
      await updateCloudReviewPointwiseTitle(user.uid, reviewId, pointwiseTitle);
    }
  };

  const handleUpdateReviewCopy = async (
    reviewId: string,
    patch: { summary?: string; reviewText?: string }
  ) => {
    const existing = reviews.find((r) => r.id === reviewId);
    if (!existing) return;
    const now = new Date().toISOString();
    const updated: Review = {
      ...existing,
      ...(patch.summary !== undefined ? { summary: patch.summary } : {}),
      ...(patch.reviewText !== undefined ? { reviewText: patch.reviewText } : {}),
      updatedAt: now,
    };
    setReviews((prev) => prev.map((r) => (r.id === reviewId ? updated : r)));
    if (user) {
      await updateCloudReview(user.uid, updated);
    }
  };

  const handleAddPoint = async (reviewId: string, text: string, note: string) => {
    const now = new Date().toISOString();
    const existingCount = (pointsByReviewId[reviewId] || []).length;
    const newPt: PointwiseItem = {
      id: generateDocId('pt'),
      ownerId: user?.uid || 'local-user',
      reviewId,
      text,
      note,
      order: existingCount,
      createdAt: now,
      updatedAt: now,
    };
    setPoints((prev) => [...prev, newPt]);

    if (user) {
      await createCloudPoint(user.uid, newPt);
    }
  };

  const handleUpdatePoint = async (
    reviewId: string,
    pointId: string,
    text: string,
    note: string
  ) => {
    const now = new Date().toISOString();
    setPoints((prev) =>
      prev.map((p) => (p.id === pointId ? { ...p, text, note, updatedAt: now } : p))
    );
    if (user) {
      await updateCloudPoint(user.uid, reviewId, pointId, text, note);
    }
  };

  const handleDeletePoint = async (reviewId: string, pointId: string) => {
    setPoints((prev) => prev.filter((p) => p.id !== pointId));
    if (user) {
      await deleteCloudPoint(user.uid, reviewId, pointId);
    }
  };

  const handleSaveWishlistItem = async (
    payload: WishlistDraftPayload,
    editingItemId?: string
  ) => {
    const now = new Date().toISOString();

    if (payload.newSubcategoryToSave) {
      await handleQuickAddSubcategory(payload.categoryId, payload.newSubcategoryToSave);
    }

    if (editingItemId) {
      const existing = wishlist.find((w) => w.id === editingItemId);
      if (!existing) return;
      const updated: WishlistItem = {
        ...existing,
        categoryId: payload.categoryId,
        subcategory: payload.subcategory,
        title: payload.title,
        creator: payload.creator,
        coverUrl: payload.coverUrl,
        coverTone: payload.coverTone,
        priority: payload.priority,
        note: payload.note,
        updatedAt: now,
      };
      setWishlist((prev) => prev.map((w) => (w.id === editingItemId ? updated : w)));
      setWishlistModalOpen(false);
      setEditingWishlistItem(null);

      if (user) {
        await updateCloudWishlistItem(user.uid, updated);
      }
      return;
    }

    const created: WishlistItem = {
      id: generateDocId('wish'),
      ownerId: user?.uid || 'local-user',
      categoryId: payload.categoryId,
      subcategory: payload.subcategory,
      title: payload.title,
      creator: payload.creator,
      coverUrl: payload.coverUrl,
      coverTone: payload.coverTone,
      priority: payload.priority,
      note: payload.note,
      createdAt: now,
      updatedAt: now,
    };

    setWishlist((prev) => [created, ...prev]);
    setWishlistModalOpen(false);
    setEditingWishlistItem(null);
    showNotice(`Saved "${created.title}" to Up Next.`);

    if (user) {
      await createCloudWishlistItem(user.uid, created);
    }
  };

  const handleDeleteWishlistItem = async (itemId: string) => {
    setWishlist((prev) => prev.filter((item) => item.id !== itemId));
    if (user) {
      await deleteCloudWishlistItem(user.uid, itemId);
    }
  };

  const handleCycleWishlistPriority = async (
    itemId: string,
    nextPriority: WishlistPriority
  ) => {
    const now = new Date().toISOString();
    setWishlist((prev) =>
      prev.map((item) =>
        item.id === itemId ? { ...item, priority: nextPriority, updatedAt: now } : item
      )
    );
    if (user) {
      await updateCloudWishlistPriority(user.uid, itemId, nextPriority);
    }
  };

  const handleStartMoveToReview = (item: WishlistItem) => {
    setEditingReview(null);
    setConvertingWishlistItem(item);
    setReviewModalOpen(true);
  };

  // --- Navigation helpers ---
  const navigateToSection = (section: NavSection) => {
    setNavSection(section);
    setActiveReviewId(null);
    if (
      section === 'all' ||
      section === 'wishlist' ||
      section === 'categories' ||
      section === 'highlights' ||
      section === 'stats'
    ) {
      setSelectedCategoryId(null);
      setSelectedSubcategory(null);
    }
  };

  const selectCategory = (categoryId: string) => {
    setSelectedCategoryId(categoryId);
    setSelectedSubcategory(null);
    setNavSection('all');
    setActiveReviewId(null);
  };

  const selectSubcategory = (categoryId: string, sub: string) => {
    setSelectedCategoryId(categoryId);
    setSelectedSubcategory(sub);
    setNavSection('all');
    setActiveReviewId(null);
  };

  const openNewReview = () => {
    if (categories.length === 0) {
      setCategoryModalOpen(true);
      return;
    }
    setEditingReview(null);
    setConvertingWishlistItem(null);
    setReviewModalOpen(true);
  };

  const openNewWishlistItem = () => {
    if (categories.length === 0) {
      setCategoryModalOpen(true);
      return;
    }
    setEditingWishlistItem(null);
    setWishlistModalOpen(true);
  };

  const shelfTitle = selectedSubcategory
    ? selectedSubcategory
    : selectedCategory
    ? selectedCategory.name
    : navSection === 'top-rated'
    ? 'Top Rated'
    : navSection === 'highlights'
    ? 'With Pointwise Notes'
    : 'All Reviews';

  const shelfSubtitle = selectedCategory
    ? selectedSubcategory
      ? `${selectedCategory.name} · ${visibleReviews.length} ${
          visibleReviews.length === 1 ? 'entry' : 'entries'
        }`
      : `${selectedCategory.subcategories.length} subcategories · ${visibleReviews.length} ${
          visibleReviews.length === 1 ? 'entry' : 'entries'
        }`
    : `${visibleReviews.length} ${visibleReviews.length === 1 ? 'entry' : 'entries'} across ${
        categories.length
      } categories`;

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F8F7] text-[#141413]">
      {/* Exact 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-[#F8F8F7]/95 backdrop-blur-xs border-b border-[#E6E5E1]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand mark & wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              navigateToSection('all');
            }}
            aria-label="EVIE home"
            className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 group"
          >
            <EvieLogo
              size={28}
              className="transition-transform duration-200 group-hover:scale-[1.03]"
            />
            <span className="font-editorial text-2xl font-bold tracking-[0.06em] text-[#141413]">
              EVIE
            </span>
          </a>

          {/* Zone 2: 5 concise single-line nav links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#5C5C59]"
          >
            {(
              [
                { id: 'all', label: 'All Shelves' },
                { id: 'wishlist', label: 'Up Next' },
                { id: 'categories', label: 'Categories' },
                { id: 'top-rated', label: 'Top Rated' },
                { id: 'stats', label: 'Statistics' },
              ] as { id: NavSection; label: string }[]
            ).map((item) => {
              const isCurrent =
                !activeReview &&
                navSection === item.id &&
                !(item.id === 'all' && selectedCategoryId !== null);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateToSection(item.id)}
                  className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isCurrent
                      ? 'border-[#C83E2B] text-[#141413]'
                      : 'border-transparent hover:text-[#141413] hover:border-[#D4D2CA]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={openNewReview}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#C83E2B] rounded-lg hover:bg-[#A83121] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Review</span>
            </button>
          </div>
        </div>
      </header>

      {statusNotice && (
        <div
          role="status"
          className="bg-[#141413] text-white text-xs text-center py-2 px-4"
        >
          {statusNotice}
        </div>
      )}

      {/* Main Workspace Frame */}
      <div className="flex-1 max-w-[1440px] w-full mx-auto flex flex-col lg:flex-row">
        <CategorySidebar
          categories={categories}
          totalReviewCount={reviews.length}
          wishlistCount={wishlist.length}
          highlightsCount={highlightsCount}
          categoryCounts={categoryCounts}
          subcategoryCountsByCategory={subcategoryCountsByCategory}
          selectedCategoryId={selectedCategoryId}
          selectedSubcategory={selectedSubcategory}
          isAllReviewsActive={!activeReview && navSection === 'all' && selectedCategoryId === null}
          isWishlistActive={!activeReview && navSection === 'wishlist'}
          isHighlightsActive={!activeReview && navSection === 'highlights'}
          onSelectAll={() => navigateToSection('all')}
          onSelectWishlist={() => navigateToSection('wishlist')}
          onSelectHighlights={() => navigateToSection('highlights')}
          onSelectCategory={selectCategory}
          onSelectSubcategory={selectSubcategory}
          onOpenNewCategory={() => setCategoryModalOpen(true)}
          onQuickAddSubcategory={handleQuickAddSubcategory}
          user={user}
          authReady={authReady}
          syncingCloud={syncingCloud}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
          onImportStarterToCloud={handleImportStarterToCloud}
          showCloudImportPrompt={Boolean(user && !loadingCloud && categories.length === 0)}
        />

        <main className="flex-1 min-w-0">
          {loadingCloud ? (
            <div className="p-12 text-center text-sm text-[#5C5C59]">
              Loading your cloud shelves...
            </div>
          ) : activeReview ? (
            <ReviewDetailView
              review={activeReview}
              category={categoryById[activeReview.categoryId]}
              points={pointsByReviewId[activeReview.id] || []}
              onBack={() => setActiveReviewId(null)}
              onNavigateCategory={selectCategory}
              onNavigateSubcategory={selectSubcategory}
              onEditReview={() => {
                setEditingReview(activeReview);
                setReviewModalOpen(true);
              }}
              onDeleteReview={handleDeleteReview}
              onUpdateRating={handleUpdateRating}
              onToggleFavorite={handleToggleFavorite}
              onUpdateCover={handleUpdateCover}
              onUpdatePointwiseTitle={handleUpdatePointwiseTitle}
              onUpdateReviewCopy={handleUpdateReviewCopy}
              onAddPoint={handleAddPoint}
              onUpdatePoint={handleUpdatePoint}
              onDeletePoint={handleDeletePoint}
            />
          ) : (
            <>
              {/* Mobile Nav Switcher (visible across Shelves, Categories, and Statistics) */}
              <div className="px-4 sm:px-8 pt-5 md:hidden">
                <div className="flex items-center justify-between gap-1 p-1 bg-[#EFECE6] rounded-lg">
                  {(
                    [
                      { id: 'all', label: 'Shelves' },
                      { id: 'wishlist', label: 'Up Next' },
                      { id: 'categories', label: 'Categories' },
                      { id: 'top-rated', label: 'Top Rated' },
                      { id: 'stats', label: 'Stats' },
                    ] as { id: NavSection; label: string }[]
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => navigateToSection(item.id)}
                      className={`flex-1 px-1.5 py-1.5 text-[11px] font-medium rounded-md whitespace-nowrap text-center cursor-pointer transition-colors ${
                        navSection === item.id
                          ? 'bg-white text-[#141413] shadow-2xs'
                          : 'text-[#5C5C59]'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              {navSection === 'wishlist' ? (
                <WishlistView
                  items={wishlist}
                  categories={categories}
                  reviews={reviews}
                  onAddItem={openNewWishlistItem}
                  onEditItem={(item) => {
                    setEditingWishlistItem(item);
                    setWishlistModalOpen(true);
                  }}
                  onDeleteItem={handleDeleteWishlistItem}
                  onCyclePriority={handleCycleWishlistPriority}
                  onMoveToReview={handleStartMoveToReview}
                />
              ) : navSection === 'categories' ? (
                <div className="px-4 sm:px-8 py-8 max-w-6xl">
                  <CategoriesOverview
                    categories={categories}
                    reviews={reviews}
                    onSelectCategory={selectCategory}
                    onSelectSubcategory={selectSubcategory}
                    onOpenReview={(id) => setActiveReviewId(id)}
                    onOpenNewCategory={() => setCategoryModalOpen(true)}
                  />
                </div>
              ) : navSection === 'stats' ? (
                <StatisticsDashboard
                  categories={categories}
                  reviews={reviews}
                  points={points}
                  onSelectCategory={selectCategory}
                  onOpenReview={(id) => setActiveReviewId(id)}
                  onNewReview={openNewReview}
                />
              ) : (
                <div className="px-4 sm:px-8 py-8 space-y-8">

              {/* Shelf Header + Search & Sort */}
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 pb-6 border-b border-[#E6E5E1]">
                <div className="space-y-1.5 min-w-0">
                  <h1 className="font-editorial text-3xl sm:text-4xl font-semibold tracking-tight text-[#141413] [text-wrap:balance]">
                    {shelfTitle}
                  </h1>
                  <p className="text-sm text-[#5C5C59] tabular-nums">{shelfSubtitle}</p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="relative flex-1 sm:flex-initial sm:w-64">
                    <Search
                      className="w-4 h-4 text-[#7A7A75] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <label htmlFor="shelf-search-input" className="sr-only">
                      Search titles, reviews, quotes, or dishes
                    </label>
                    <input
                      id="shelf-search-input"
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search titles, quotes, dishes..."
                      className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-[#DFDDD7] rounded-lg text-[#141413] placeholder:text-[#8E8E88]"
                    />
                  </div>

                  <div>
                    <label htmlFor="shelf-sort-select" className="sr-only">
                      Sort reviews
                    </label>
                    <select
                      id="shelf-sort-select"
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value as SortOption)}
                      className="px-3 py-2 text-xs font-medium bg-white border border-[#DFDDD7] rounded-lg text-[#141413]"
                    >
                      <option value="newest">Recently Updated</option>
                      <option value="highest-rated">Highest Rated</option>
                      <option value="title">Title A–Z</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Subcategory Filter Bar when browsing a specific category */}
              {selectedCategory && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedSubcategory(null)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                      selectedSubcategory === null
                        ? 'bg-[#141413] text-white'
                        : 'bg-white border border-[#DFDDD7] text-[#3A3A38] hover:border-[#141413]'
                    }`}
                  >
                    All {selectedCategory.name}
                  </button>

                  {selectedCategory.subcategories.map((sub) => {
                    const isSubActive =
                      selectedSubcategory?.toLowerCase() === sub.toLowerCase();
                    return (
                      <button
                        key={sub}
                        type="button"
                        onClick={() => setSelectedSubcategory(sub)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                          isSubActive
                            ? 'bg-[#C83E2B] text-white'
                            : 'bg-white border border-[#DFDDD7] text-[#3A3A38] hover:border-[#141413]'
                        }`}
                      >
                        {sub}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Cover Grid */}
              {visibleReviews.length > 0 ? (
                <div
                  data-testid="review-grid"
                  className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-6 gap-y-10"
                >
                  {visibleReviews.map((review) => (
                    <ReviewCard
                      key={review.id}
                      review={review}
                      category={categoryById[review.categoryId]}
                      pointCount={(pointsByReviewId[review.id] || []).length}
                      onOpen={(id) => setActiveReviewId(id)}
                    />
                  ))}
                </div>
              ) : (
                <div className="py-16 px-6 text-center bg-white border border-[#E6E5E1] rounded-2xl space-y-4">
                  <p className="font-editorial text-xl font-semibold text-[#141413]">
                    {categories.length === 0
                      ? 'Your cloud shelf is empty'
                      : 'No reviews match this view'}
                  </p>
                  <p className="text-sm text-[#5C5C59] max-w-md mx-auto">
                    {categories.length === 0
                      ? 'Import the starter collection of books, movies, manga, anime, and restaurants, or create your own first category.'
                      : 'Add a new review with a cover page and pointwise notes, or clear your search filter.'}
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                    {user && categories.length === 0 && (
                      <button
                        type="button"
                        onClick={handleImportStarterToCloud}
                        disabled={syncingCloud}
                        className="px-4 py-2 text-xs font-medium text-[#141413] bg-[#F8F8F7] border border-[#D4D2CA] rounded-lg hover:bg-[#EFECE6] cursor-pointer whitespace-nowrap"
                      >
                        {syncingCloud ? 'Importing...' : 'Import Starter Shelf'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={openNewReview}
                      className="px-4 py-2 text-xs font-medium text-white bg-[#C83E2B] rounded-lg hover:bg-[#A83121] cursor-pointer whitespace-nowrap"
                    >
                      {categories.length === 0 ? 'Create First Category' : 'Add Review'}
                    </button>
                  </div>
                </div>
              )}
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* Modals */}
      <ReviewModal
        open={reviewModalOpen}
        categories={categories}
        defaultCategoryId={selectedCategoryId}
        defaultSubcategory={selectedSubcategory}
        editingReview={editingReview}
        prefillDraft={
          convertingWishlistItem
            ? buildReviewPrefillFromWishlist(
                convertingWishlistItem,
                categoryById[convertingWishlistItem.categoryId]
              )
            : null
        }
        onClose={() => {
          setReviewModalOpen(false);
          setEditingReview(null);
          setConvertingWishlistItem(null);
        }}
        onSave={handleSaveReview}
      />

      <WishlistModal
        open={wishlistModalOpen}
        categories={categories}
        defaultCategoryId={selectedCategoryId}
        editingItem={editingWishlistItem}
        onClose={() => {
          setWishlistModalOpen(false);
          setEditingWishlistItem(null);
        }}
        onSave={handleSaveWishlistItem}
      />

      <CategoryModal
        open={categoryModalOpen}
        onClose={() => setCategoryModalOpen(false)}
        onCreateCategory={handleCreateCategory}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <FolioApp />
    </ErrorBoundary>
  );
}

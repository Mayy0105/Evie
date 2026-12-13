import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Plus, Trash2, X } from 'lucide-react';
import { storeUploadedCoverFile } from '../lib/storage';
import {
  COVER_TONES,
  CURATED_COVERS,
  SCHEMA_LIMITS,
  type Category,
  type CoverTone,
  type Review,
} from '../types/review';
import { clampRating, validateReviewInput } from '../utils/reviewLogic';
import {
  clampTimeMinutes,
  formatDuration,
  getTimeInputLabel,
} from '../utils/statsLogic';
import type { ReviewPrefillFromWishlist } from '../utils/wishlistLogic';
import { CoverArt } from './CoverArt';
import { ReviewAiAssistant } from './ReviewAiAssistant';
import { StarRating } from './StarRating';

export interface ReviewDraftPayload {
  title: string;
  categoryId: string;
  subcategory: string;
  newSubcategoryToSave?: string;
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
  initialPoints: { text: string; note: string }[];
}

interface ReviewModalProps {
  open: boolean;
  categories: Category[];
  defaultCategoryId: string | null;
  defaultSubcategory: string | null;
  editingReview: Review | null;
  prefillDraft?: ReviewPrefillFromWishlist | null;
  onClose: () => void;
  onSave: (payload: ReviewDraftPayload, editingReviewId?: string) => void;
}

export function ReviewModal({
  open,
  categories,
  defaultCategoryId,
  defaultSubcategory,
  editingReview,
  prefillDraft,
  onClose,
  onSave,
}: ReviewModalProps) {
  const initialCategoryId =
    editingReview?.categoryId ||
    defaultCategoryId ||
    categories[0]?.id ||
    '';

  const findCategory = (id: string) => categories.find((c) => c.id === id);

  const [title, setTitle] = useState('');
  const [categoryId, setCategoryId] = useState(initialCategoryId);
  const [subcategory, setSubcategory] = useState('');
  const [customSubcategory, setCustomSubcategory] = useState('');
  const [creator, setCreator] = useState('');
  const [year, setYear] = useState('');
  const [rating, setRating] = useState(4);
  const [summary, setSummary] = useState('');
  const [reviewText, setReviewText] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const [coverTone, setCoverTone] = useState<CoverTone>('ink');
  const [pointwiseTitle, setPointwiseTitle] = useState('Favorite Quotes');
  const [favorite, setFavorite] = useState(false);
  const [timeMinutesInput, setTimeMinutesInput] = useState('');

  const [initialPoints, setInitialPoints] = useState<{ text: string; note: string }[]>([]);
  const [draftPointText, setDraftPointText] = useState('');
  const [draftPointNote, setDraftPointNote] = useState('');

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [uploadError, setUploadError] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;

    if (editingReview) {
      setTitle(editingReview.title);
      setCategoryId(editingReview.categoryId);
      setSubcategory(editingReview.subcategory);
      setCustomSubcategory('');
      setCreator(editingReview.creator);
      setYear(editingReview.year);
      setRating(editingReview.rating);
      setSummary(editingReview.summary);
      setReviewText(editingReview.reviewText);
      setCoverUrl(editingReview.coverUrl);
      setCoverTone(editingReview.coverTone);
      setPointwiseTitle(editingReview.pointwiseTitle);
      setFavorite(editingReview.favorite);
      setTimeMinutesInput(
        editingReview.timeMinutes > 0 ? String(editingReview.timeMinutes) : ''
      );
      setInitialPoints([]);
    } else if (prefillDraft) {
      setTitle(prefillDraft.title);
      setCategoryId(prefillDraft.categoryId || categories[0]?.id || '');
      setSubcategory(prefillDraft.subcategory);
      setCustomSubcategory('');
      setCreator(prefillDraft.creator);
      setYear(String(new Date().getFullYear()));
      setRating(4);
      setSummary('');
      setReviewText(prefillDraft.reviewText);
      setCoverUrl(prefillDraft.coverUrl);
      setCoverTone(prefillDraft.coverTone);
      setPointwiseTitle(prefillDraft.pointwiseTitle);
      setFavorite(false);
      setTimeMinutesInput('');
      setInitialPoints([]);
    } else {
      const targetCatId = defaultCategoryId || categories[0]?.id || '';
      const cat = categories.find((c) => c.id === targetCatId);
      setTitle('');
      setCategoryId(targetCatId);
      setSubcategory(defaultSubcategory || cat?.subcategories[0] || '');
      setCustomSubcategory('');
      setCreator('');
      setYear(String(new Date().getFullYear()));
      setRating(4);
      setSummary('');
      setReviewText('');
      setCoverUrl('');
      setCoverTone('ink');
      setPointwiseTitle(cat?.defaultPointwiseTitle || 'Favorite Notes');
      setFavorite(false);
      setTimeMinutesInput('');
      setInitialPoints([]);
    }

    setDraftPointText('');
    setDraftPointNote('');
    setErrors({});
    setUploadError('');
  }, [open, editingReview, prefillDraft, defaultCategoryId, defaultSubcategory, categories]);

  if (!open) return null;

  const activeCategory = findCategory(categoryId);
  const availableSubcategories = activeCategory?.subcategories || [];

  const handleCategoryChange = (nextId: string) => {
    setCategoryId(nextId);
    const nextCat = findCategory(nextId);
    if (nextCat) {
      setSubcategory(nextCat.subcategories[0] || '');
      setCustomSubcategory('');
      if (!editingReview) {
        setPointwiseTitle(nextCat.defaultPointwiseTitle);
      }
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');
    try {
      const localRef = await storeUploadedCoverFile(file);
      setCoverUrl(localRef);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Failed to load image.');
    }
    e.target.value = '';
  };

  const handleAddInitialPoint = () => {
    const trimmed = draftPointText.trim();
    if (!trimmed) return;
    setInitialPoints((prev) => [
      ...prev,
      { text: trimmed, note: draftPointNote.trim() },
    ]);
    setDraftPointText('');
    setDraftPointNote('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedSubcategory =
      subcategory === '__new__' ? customSubcategory.trim() : subcategory.trim();

    const validation = validateReviewInput({
      title,
      categoryId,
      subcategory: resolvedSubcategory,
      creator,
      year,
      rating,
      summary,
      reviewText,
      coverUrl,
      pointwiseTitle,
    });

    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    const pendingPoints = [...initialPoints];
    if (!editingReview && draftPointText.trim()) {
      pendingPoints.push({
        text: draftPointText.trim(),
        note: draftPointNote.trim(),
      });
    }

    onSave(
      {
        title: title.trim(),
        categoryId,
        subcategory: resolvedSubcategory,
        newSubcategoryToSave:
          subcategory === '__new__' && customSubcategory.trim()
            ? customSubcategory.trim()
            : undefined,
        creator: creator.trim(),
        year: year.trim(),
        rating: clampRating(rating),
        summary: summary.trim(),
        reviewText: reviewText.trim(),
        coverUrl: coverUrl.trim(),
        coverTone,
        pointwiseTitle: pointwiseTitle.trim(),
        favorite,
        timeMinutes: clampTimeMinutes(Number(timeMinutesInput || 0)),
        initialPoints: pendingPoints,
      },
      editingReview?.id
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="review-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
    >
      <div className="relative w-full max-w-3xl max-h-[90vh] flex flex-col bg-[#F8F8F7] border border-[#DFDDD7] rounded-2xl shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 bg-white border-b border-[#E6E5E1] shrink-0">
          <div className="min-w-0">
            <h2
              id="review-modal-title"
              className="font-editorial text-xl font-semibold text-[#141413]"
            >
              {editingReview
                ? 'Edit Review Entry'
                : prefillDraft
                ? 'Review from Up Next'
                : 'New Review Entry'}
            </h2>
            {!editingReview && prefillDraft && (
              <p className="text-xs text-[#5C5C59] mt-0.5">
                Saving will publish this review and remove it from your Up Next wishlist.
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close review modal"
            className="p-2 rounded-lg text-[#5C5C59] hover:text-[#141413] hover:bg-[#EFECE6] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="p-6 flex-1 overflow-y-auto space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
            {/* Cover Page Preview & Controls */}
            <div className="md:col-span-4 space-y-3">
              <p className="text-xs font-medium text-[#141413]">Cover Page</p>
              <div className="w-full max-w-[200px] md:max-w-none overflow-hidden rounded-xl border border-[#DFDDD7] bg-white">
                <CoverArt
                  title={title.trim() || 'Untitled Entry'}
                  creator={creator.trim()}
                  categoryName={activeCategory?.name}
                  coverUrl={coverUrl}
                  coverTone={coverTone}
                  size="card"
                />
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-[#141413] bg-white border border-[#D4D2CA] rounded-lg hover:bg-[#EFECE6] transition-colors cursor-pointer"
              >
                <ImagePlus className="w-3.5 h-3.5" />
                <span>Upload Cover Image</span>
              </button>
              {uploadError && <p className="text-xs text-[#C83E2B]">{uploadError}</p>}

              <div className="space-y-1">
                <label htmlFor="modal-cover-url" className="block text-xs text-[#5C5C59]">
                  Or image URL
                </label>
                <input
                  id="modal-cover-url"
                  type="text"
                  value={coverUrl.startsWith('local-cover:') ? '' : coverUrl}
                  onChange={(e) => setCoverUrl(e.target.value)}
                  placeholder="https://..."
                  maxLength={SCHEMA_LIMITS.COVER_URL_MAX}
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#D4D2CA] rounded-lg"
                />
                {errors.coverUrl && (
                  <p role="alert" className="text-xs text-[#C83E2B]">
                    {errors.coverUrl}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <p className="text-[11px] text-[#6B6B67]">Quick artwork</p>
                <div className="grid grid-cols-5 gap-1.5">
                  {CURATED_COVERS.map((art) => (
                    <button
                      key={art.url}
                      type="button"
                      onClick={() => setCoverUrl(art.url)}
                      aria-label={`Select ${art.label} cover`}
                      className={`aspect-[3/4] rounded overflow-hidden border cursor-pointer ${
                        coverUrl === art.url ? 'border-[#C83E2B] ring-1 ring-[#C83E2B]' : 'border-[#DFDDD7]'
                      }`}
                    >
                      <img
                        src={art.url}
                        alt={art.label}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-[11px] text-[#6B6B67]">Bookplate tone (when no image)</p>
                <div className="flex flex-wrap gap-1.5">
                  {COVER_TONES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setCoverTone(t.id);
                        setCoverUrl('');
                      }}
                      className={`px-2 py-0.5 text-[11px] rounded border cursor-pointer ${
                        coverTone === t.id && !coverUrl
                          ? 'border-[#C83E2B] text-[#C83E2B] font-medium bg-white'
                          : 'border-[#DFDDD7] text-[#5C5C59] bg-white hover:bg-[#EFECE6]'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Entry Details Form */}
            <div className="md:col-span-8 space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="review-title-input" className="block text-xs font-medium text-[#141413]">
                  Title *
                </label>
                <input
                  id="review-title-input"
                  type="text"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (errors.title) setErrors((prev) => ({ ...prev, title: '' }));
                  }}
                  placeholder="Book, movie, manga, anime, or restaurant name"
                  maxLength={SCHEMA_LIMITS.REVIEW_TITLE_MAX}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D4D2CA] rounded-lg"
                />
                {errors.title && (
                  <p role="alert" className="text-xs text-[#C83E2B]">
                    {errors.title}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label htmlFor="review-category-select" className="block text-xs font-medium text-[#141413]">
                    Category *
                  </label>
                  <select
                    id="review-category-select"
                    value={categoryId}
                    onChange={(e) => handleCategoryChange(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D4D2CA] rounded-lg"
                  >
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="review-subcategory-select" className="block text-xs font-medium text-[#141413]">
                    Subcategory
                  </label>
                  <select
                    id="review-subcategory-select"
                    value={subcategory}
                    onChange={(e) => setSubcategory(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D4D2CA] rounded-lg"
                  >
                    <option value="">General</option>
                    {availableSubcategories.map((sub) => (
                      <option key={sub} value={sub}>
                        {sub}
                      </option>
                    ))}
                    <option value="__new__">+ New subcategory...</option>
                  </select>
                </div>
              </div>

              {subcategory === '__new__' && (
                <div className="space-y-1.5">
                  <label htmlFor="review-new-sub-input" className="block text-xs font-medium text-[#141413]">
                    New Subcategory Name
                  </label>
                  <input
                    id="review-new-sub-input"
                    type="text"
                    value={customSubcategory}
                    onChange={(e) => setCustomSubcategory(e.target.value)}
                    placeholder="e.g. Psychological Thriller, Kyoto Eats, Shonen..."
                    maxLength={SCHEMA_LIMITS.SUBCATEGORY_MAX_LENGTH}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D4D2CA] rounded-lg"
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <label htmlFor="review-creator-input" className="block text-xs font-medium text-[#141413]">
                  Author / Director / Neighborhood
                </label>
                <input
                  id="review-creator-input"
                  type="text"
                  value={creator}
                  onChange={(e) => setCreator(e.target.value)}
                  placeholder="e.g. Hayao Miyazaki, Soho, Haruki Murakami"
                  maxLength={SCHEMA_LIMITS.REVIEW_CREATOR_MAX}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D4D2CA] rounded-lg"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label htmlFor="review-year-input" className="block text-xs font-medium text-[#141413]">
                    Year
                  </label>
                  <input
                    id="review-year-input"
                    type="text"
                    value={year}
                    onChange={(e) => setYear(e.target.value)}
                    placeholder="2026"
                    maxLength={SCHEMA_LIMITS.REVIEW_YEAR_MAX}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D4D2CA] rounded-lg tabular-nums"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="review-time-input"
                      className="block text-xs font-medium text-[#141413]"
                    >
                      {getTimeInputLabel(activeCategory)}
                    </label>
                    {clampTimeMinutes(Number(timeMinutesInput || 0)) > 0 && (
                      <span className="text-[11px] font-medium text-[#5C5C59] tabular-nums">
                        = {formatDuration(clampTimeMinutes(Number(timeMinutesInput || 0)))}
                      </span>
                    )}
                  </div>
                  <input
                    id="review-time-input"
                    type="number"
                    min={0}
                    max={SCHEMA_LIMITS.TIME_MINUTES_MAX}
                    step={1}
                    value={timeMinutesInput}
                    onChange={(e) => setTimeMinutesInput(e.target.value)}
                    placeholder="e.g. 120"
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D4D2CA] rounded-lg tabular-nums"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 py-2 px-3.5 bg-white border border-[#E6E5E1] rounded-xl">
                <div className="space-y-1">
                  <p className="text-xs font-medium text-[#141413]">Star Rating</p>
                  <StarRating
                    value={rating}
                    onChange={setRating}
                    size="md"
                    labelPrefix="Set rating"
                  />
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-medium text-[#3A3A38] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={favorite}
                    onChange={(e) => setFavorite(e.target.checked)}
                    className="rounded border-[#D4D2CA] accent-[#C83E2B]"
                  />
                  <span>Mark as favorite</span>
                </label>
              </div>

              <ReviewAiAssistant
                key={editingReview?.id ?? prefillDraft?.sourceWishlistId ?? 'new-review'}
                title={title}
                categoryName={activeCategory?.name || 'General'}
                subcategory={
                  subcategory === '__new__' ? customSubcategory : subcategory
                }
                creator={creator}
                year={year}
                rating={rating}
                pointwiseTitle={pointwiseTitle}
                existingSummary={summary}
                existingReviewText={reviewText}
                existingHighlights={initialPoints.map((pt) => pt.text)}
                onApplySummary={(nextSummary) => setSummary(nextSummary)}
                onApplyReview={(nextReview, strategy) => {
                  if (strategy === 'append' && reviewText.trim()) {
                    setReviewText(`${reviewText.trim()}\n\n${nextReview}`);
                  } else {
                    setReviewText(nextReview);
                  }
                }}
                onAddHighlights={(items) =>
                  setInitialPoints((prev) => [...prev, ...items])
                }
              />

              <div className="space-y-1.5">
                <label htmlFor="review-summary-input" className="block text-xs font-medium text-[#141413]">
                  One-line Takeaway (shown on cover card)
                </label>
                <input
                  id="review-summary-input"
                  type="text"
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="A crisp sentence capturing why it stood out"
                  maxLength={SCHEMA_LIMITS.REVIEW_SUMMARY_MAX}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D4D2CA] rounded-lg"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="review-body-input" className="block text-xs font-medium text-[#141413]">
                  My Review
                </label>
                <textarea
                  id="review-body-input"
                  rows={4}
                  value={reviewText}
                  onChange={(e) => setReviewText(e.target.value)}
                  placeholder="Write your full review, impressions, pacing, atmosphere, or why you’d recommend it..."
                  maxLength={SCHEMA_LIMITS.REVIEW_TEXT_MAX}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D4D2CA] rounded-lg leading-relaxed"
                />
              </div>

              <div className="space-y-2 pt-2 border-t border-[#E6E5E1]">
                <label htmlFor="review-pointwise-heading-input" className="block text-xs font-medium text-[#141413]">
                  Pointwise Section Heading *
                </label>
                <input
                  id="review-pointwise-heading-input"
                  type="text"
                  value={pointwiseTitle}
                  onChange={(e) => setPointwiseTitle(e.target.value)}
                  placeholder="e.g. Favorite Quotes, Dishes I Liked, Best Episodes"
                  maxLength={SCHEMA_LIMITS.POINTWISE_TITLE_MAX}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D4D2CA] rounded-lg"
                />
                {errors.pointwiseTitle && (
                  <p role="alert" className="text-xs text-[#C83E2B]">
                    {errors.pointwiseTitle}
                  </p>
                )}

                {(!editingReview || initialPoints.length > 0) && (
                  <div className="pt-2 space-y-2">
                    <p className="text-xs text-[#5C5C59]">
                      {editingReview
                        ? 'New pointwise highlights to append when you save changes'
                        : 'Add initial pointwise notes (you can always add more inside the review page)'}
                    </p>
                    {initialPoints.length > 0 && (
                      <ul className="space-y-1.5">
                        {initialPoints.map((pt, i) => (
                          <li
                            key={`${pt.text}-${i}`}
                            className="flex items-start justify-between gap-2 px-3 py-2 bg-white border border-[#E6E5E1] rounded-lg text-xs"
                          >
                            <div className="min-w-0">
                              <p className="text-[#141413]">{pt.text}</p>
                              {pt.note && <p className="text-[#6B6B67] mt-0.5">{pt.note}</p>}
                            </div>
                            <button
                              type="button"
                              aria-label={`Remove draft point ${i + 1}`}
                              onClick={() =>
                                setInitialPoints((prev) => prev.filter((_, idx) => idx !== i))
                              }
                              className="text-[#6B6B67] hover:text-[#C83E2B] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}

                    {!editingReview && (
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={draftPointText}
                          onChange={(e) => setDraftPointText(e.target.value)}
                          placeholder="Quote, dish, or moment..."
                          aria-label="Initial pointwise note text"
                          className="flex-1 px-3 py-1.5 text-xs bg-white border border-[#D4D2CA] rounded-lg"
                        />
                        <input
                          type="text"
                          value={draftPointNote}
                          onChange={(e) => setDraftPointNote(e.target.value)}
                          placeholder="Optional note"
                          aria-label="Initial pointwise note detail"
                          className="sm:w-40 px-3 py-1.5 text-xs bg-white border border-[#D4D2CA] rounded-lg"
                        />
                        <button
                          type="button"
                          onClick={handleAddInitialPoint}
                          className="inline-flex items-center justify-center gap-1 px-3 py-1.5 text-xs font-medium text-[#141413] bg-white border border-[#D4D2CA] rounded-lg hover:bg-[#EFECE6] cursor-pointer whitespace-nowrap"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
          </div>

          <div className="flex items-center justify-end gap-3 px-6 py-4 bg-white border-t border-[#E6E5E1] shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-[#5C5C59] hover:text-[#141413] cursor-pointer whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-sm font-medium text-white bg-[#C83E2B] rounded-lg hover:bg-[#A83121] transition-colors cursor-pointer whitespace-nowrap"
            >
              {editingReview
                ? 'Save Changes'
                : prefillDraft
                ? 'Publish Review'
                : 'Save Review'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

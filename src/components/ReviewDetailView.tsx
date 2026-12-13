import { useRef, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Check,
  ImagePlus,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { storeUploadedCoverFile } from '../lib/storage';
import {
  COVER_TONES,
  CURATED_COVERS,
  SCHEMA_LIMITS,
  type Category,
  type CoverTone,
  type PointwiseItem,
  type Review,
} from '../types/review';
import { validatePointInput } from '../utils/reviewLogic';
import { formatDuration } from '../utils/statsLogic';
import { CoverArt } from './CoverArt';
import { ReviewAiAssistant } from './ReviewAiAssistant';
import { StarRating } from './StarRating';

interface ReviewDetailViewProps {
  review: Review;
  category?: Category;
  points: PointwiseItem[];
  onBack: () => void;
  onNavigateCategory: (categoryId: string) => void;
  onNavigateSubcategory: (categoryId: string, subcategory: string) => void;
  onEditReview: () => void;
  onDeleteReview: (reviewId: string) => void;
  onUpdateRating: (reviewId: string, rating: number) => void;
  onToggleFavorite: (reviewId: string, favorite: boolean) => void;
  onUpdateCover: (reviewId: string, coverUrl: string, coverTone: CoverTone) => void;
  onUpdatePointwiseTitle: (reviewId: string, title: string) => void;
  onUpdateReviewCopy: (
    reviewId: string,
    patch: { summary?: string; reviewText?: string }
  ) => void;
  onAddPoint: (reviewId: string, text: string, note: string) => void;
  onUpdatePoint: (reviewId: string, pointId: string, text: string, note: string) => void;
  onDeletePoint: (reviewId: string, pointId: string) => void;
}

export function ReviewDetailView({
  review,
  category,
  points,
  onBack,
  onNavigateCategory,
  onNavigateSubcategory,
  onEditReview,
  onDeleteReview,
  onUpdateRating,
  onToggleFavorite,
  onUpdateCover,
  onUpdatePointwiseTitle,
  onUpdateReviewCopy,
  onAddPoint,
  onUpdatePoint,
  onDeletePoint,
}: ReviewDetailViewProps) {
  const [newPointText, setNewPointText] = useState('');
  const [newPointNote, setNewPointNote] = useState('');
  const [pointError, setPointError] = useState('');

  const [editingPointId, setEditingPointId] = useState<string | null>(null);
  const [editPointText, setEditPointText] = useState('');
  const [editPointNote, setEditPointNote] = useState('');

  const [editingHeading, setEditingHeading] = useState(false);
  const [headingDraft, setHeadingDraft] = useState(review.pointwiseTitle);

  const [showCoverPanel, setShowCoverPanel] = useState(false);
  const [coverUrlDraft, setCoverUrlDraft] = useState(
    review.coverUrl.startsWith('local-cover:') ? '' : review.coverUrl
  );
  const [coverError, setCoverError] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [showAiPanel, setShowAiPanel] = useState(false);

  const categoryName = category?.name || 'Review';

  const handleAddPoint = (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validatePointInput({ text: newPointText, note: newPointNote });
    if (!validation.valid) {
      setPointError(validation.errors.text || validation.errors.note || 'Enter a note.');
      return;
    }
    setPointError('');
    onAddPoint(review.id, newPointText.trim(), newPointNote.trim());
    setNewPointText('');
    setNewPointNote('');
  };

  const handleSaveEditedPoint = (pointId: string) => {
    const validation = validatePointInput({ text: editPointText, note: editPointNote });
    if (!validation.valid) return;
    onUpdatePoint(review.id, pointId, editPointText.trim(), editPointNote.trim());
    setEditingPointId(null);
  };

  const handleSaveHeading = () => {
    const trimmed = headingDraft.trim().slice(0, SCHEMA_LIMITS.POINTWISE_TITLE_MAX);
    if (trimmed) {
      onUpdatePointwiseTitle(review.id, trimmed);
    } else {
      setHeadingDraft(review.pointwiseTitle);
    }
    setEditingHeading(false);
  };

  const handleCoverFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCoverError('');
    try {
      const localRef = await storeUploadedCoverFile(file);
      onUpdateCover(review.id, localRef, review.coverTone);
      setShowCoverPanel(false);
    } catch (err) {
      setCoverError(err instanceof Error ? err.message : 'Could not load image.');
    }
    e.target.value = '';
  };

  const handleApplyCoverUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = coverUrlDraft.trim();
    if (
      trimmed &&
      !trimmed.startsWith('https://') &&
      !trimmed.startsWith('http://') &&
      !trimmed.startsWith('/')
    ) {
      setCoverError('Use a valid image URL starting with https://');
      return;
    }
    setCoverError('');
    onUpdateCover(review.id, trimmed, review.coverTone);
    setShowCoverPanel(false);
  };

  const loggedDate = new Date(review.updatedAt).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  const isRestaurant = categoryName.toLowerCase().includes('restaurant') ||
    categoryName.toLowerCase().includes('cafe') ||
    categoryName.toLowerCase().includes('food');

  const pointPlaceholder = isRestaurant
    ? 'Add a dish you liked (e.g. Smoked Shoyu Ramen with extra scallions)...'
    : 'Add a favorite quote, scene, or pointwise note...';

  const notePlaceholder = isRestaurant
    ? 'Optional tasting note, price, or pairing tip'
    : 'Optional attribution, page, episode, or chapter';

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-8 py-8 space-y-8">
      {/* Breadcrumb & Top Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[#E6E5E1]">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#141413] hover:text-[#C83E2B] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>

          <span className="text-[#D4D2CA]" aria-hidden="true">
            /
          </span>

          <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-[#6B6B67] min-w-0">
            {category && (
              <button
                type="button"
                onClick={() => onNavigateCategory(category.id)}
                className="hover:text-[#141413] transition-colors cursor-pointer truncate"
              >
                {category.name}
              </button>
            )}
            {category && review.subcategory && (
              <>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => onNavigateSubcategory(category.id, review.subcategory)}
                  className="hover:text-[#141413] transition-colors cursor-pointer truncate"
                >
                  {review.subcategory}
                </button>
              </>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onToggleFavorite(review.id, !review.favorite)}
            aria-label={review.favorite ? 'Remove from favorites' : 'Save to favorites'}
            aria-pressed={review.favorite}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
              review.favorite
                ? 'bg-[#C83E2B]/10 border-[#C83E2B]/30 text-[#C83E2B]'
                : 'bg-white border-[#DFDDD7] text-[#3A3A38] hover:bg-[#EFECE6]'
            }`}
          >
            <Bookmark className={`w-3.5 h-3.5 ${review.favorite ? 'fill-current' : ''}`} />
            <span>{review.favorite ? 'Saved' : 'Save'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowAiPanel((prev) => !prev)}
            aria-expanded={showAiPanel}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
              showAiPanel
                ? 'bg-[#141413] border-[#141413] text-white'
                : 'bg-white border-[#DFDDD7] text-[#141413] hover:bg-[#EFECE6]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Ask AI</span>
          </button>

          <button
            type="button"
            onClick={onEditReview}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-white border border-[#DFDDD7] text-[#141413] hover:bg-[#EFECE6] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Pencil className="w-3.5 h-3.5" />
            <span>Edit Entry</span>
          </button>

          {confirmDelete ? (
            <div className="inline-flex items-center gap-1.5 pl-2">
              <button
                type="button"
                onClick={() => onDeleteReview(review.id)}
                className="px-3 py-1.5 text-xs font-medium rounded-lg bg-[#C83E2B] text-white hover:bg-[#A12E1F] transition-colors cursor-pointer whitespace-nowrap"
              >
                Confirm Delete
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="px-2.5 py-1.5 text-xs text-[#5C5C59] hover:text-[#141413] cursor-pointer whitespace-nowrap"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              aria-label={`Delete review ${review.title}`}
              className="p-2 rounded-lg text-[#6B6B67] hover:text-[#C83E2B] hover:bg-[#EFECE6] transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Main Two-Column Monograph Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Left Column: Cover Page + Rating + Metadata */}
        <div className="lg:col-span-4 space-y-5 lg:sticky lg:top-24">
          <div className="overflow-hidden rounded-xl border border-[#E6E5E1] bg-white">
            <CoverArt
              title={review.title}
              creator={review.creator}
              categoryName={categoryName}
              coverUrl={review.coverUrl}
              coverTone={review.coverTone}
              size="detail"
            />
          </div>

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShowCoverPanel((prev) => !prev)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#3A3A38] hover:text-[#C83E2B] transition-colors cursor-pointer whitespace-nowrap"
            >
              <ImagePlus className="w-3.5 h-3.5" />
              <span>{showCoverPanel ? 'Close Cover Options' : 'Change Cover Page'}</span>
            </button>
            {review.coverUrl && (
              <button
                type="button"
                onClick={() => onUpdateCover(review.id, '', review.coverTone)}
                className="text-xs text-[#6B6B67] hover:text-[#141413] transition-colors cursor-pointer whitespace-nowrap"
              >
                Use typographic cover
              </button>
            )}
          </div>

          {showCoverPanel && (
            <div className="p-4 rounded-xl bg-white border border-[#E6E5E1] space-y-4">
              <div className="space-y-2">
                <p className="text-xs font-medium text-[#141413]">Upload cover image</p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleCoverFileUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full px-3 py-2 text-xs font-medium text-[#141413] bg-[#F8F8F7] border border-[#D4D2CA] rounded-lg hover:bg-[#EFECE6] transition-colors cursor-pointer"
                >
                  Choose image from device
                </button>
              </div>

              <form onSubmit={handleApplyCoverUrl} className="space-y-2">
                <label htmlFor="detail-cover-url" className="block text-xs font-medium text-[#141413]">
                  Or paste image URL
                </label>
                <div className="flex gap-2">
                  <input
                    id="detail-cover-url"
                    type="text"
                    value={coverUrlDraft}
                    onChange={(e) => setCoverUrlDraft(e.target.value)}
                    placeholder="https://..."
                    className="flex-1 min-w-0 px-2.5 py-1.5 text-xs bg-[#F8F8F7] border border-[#D4D2CA] rounded-lg"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 text-xs font-medium text-white bg-[#141413] rounded-lg hover:bg-[#2C2C2A] cursor-pointer whitespace-nowrap"
                  >
                    Apply
                  </button>
                </div>
                {coverError && <p className="text-xs text-[#C83E2B]">{coverError}</p>}
              </form>

              <div className="space-y-2">
                <p className="text-xs font-medium text-[#141413]">Curated artwork</p>
                <div className="grid grid-cols-5 gap-1.5">
                  {CURATED_COVERS.map((art) => (
                    <button
                      key={art.url}
                      type="button"
                      onClick={() => {
                        onUpdateCover(review.id, art.url, review.coverTone);
                        setShowCoverPanel(false);
                      }}
                      aria-label={`Use ${art.label} cover`}
                      className="aspect-[3/4] rounded-md overflow-hidden border border-[#DFDDD7] hover:border-[#C83E2B] cursor-pointer"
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

              <div className="space-y-2">
                <p className="text-xs font-medium text-[#141413]">Bookplate cover color</p>
                <div className="flex flex-wrap gap-2">
                  {COVER_TONES.map((tone) => (
                    <button
                      key={tone.id}
                      type="button"
                      onClick={() => {
                        onUpdateCover(review.id, '', tone.id);
                        setShowCoverPanel(false);
                      }}
                      className={`px-2.5 py-1 text-xs rounded-md border cursor-pointer ${
                        review.coverTone === tone.id && !review.coverUrl
                          ? 'border-[#C83E2B] text-[#C83E2B] font-medium bg-[#C83E2B]/5'
                          : 'border-[#DFDDD7] text-[#3A3A38] hover:bg-[#EFECE6]'
                      }`}
                    >
                      {tone.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Interactive Rating & Entry Metadata */}
          <div className="pt-4 border-t border-[#E6E5E1] space-y-4">
            <div className="space-y-1.5">
              <p className="text-xs text-[#6B6B67]">Your Rating (click a star again for half)</p>
              <StarRating
                value={review.rating}
                onChange={(next) => onUpdateRating(review.id, next)}
                size="lg"
                labelPrefix={`Rate ${review.title}`}
              />
            </div>

            <dl className="grid grid-cols-2 gap-y-3 gap-x-4 text-xs pt-2">
              <div>
                <dt className="text-[#6B6B67]">Category</dt>
                <dd className="mt-0.5 font-medium text-[#141413]">{categoryName}</dd>
              </div>
              <div>
                <dt className="text-[#6B6B67]">Subcategory</dt>
                <dd className="mt-0.5 font-medium text-[#141413]">
                  {review.subcategory || 'General'}
                </dd>
              </div>
              {review.creator && (
                <div className="col-span-2">
                  <dt className="text-[#6B6B67]">Creator / Place</dt>
                  <dd className="mt-0.5 font-medium text-[#141413]">{review.creator}</dd>
                </div>
              )}
              <div>
                <dt className="text-[#6B6B67]">Year</dt>
                <dd className="mt-0.5 font-medium text-[#141413] tabular-nums">
                  {review.year || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-[#6B6B67]">Time Logged</dt>
                <dd className="mt-0.5 font-medium text-[#141413] tabular-nums">
                  {review.timeMinutes > 0 ? formatDuration(review.timeMinutes) : '—'}
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-[#6B6B67]">Updated</dt>
                <dd className="mt-0.5 font-medium text-[#141413] tabular-nums">{loggedDate}</dd>
              </div>
            </dl>
          </div>
        </div>

        {/* Right Column: Review Prose + Pointwise Highlights Space */}
        <div className="lg:col-span-8 space-y-8">
          {/* Title & Takeaway */}
          <header className="space-y-3">
            <div className="flex items-center gap-2 text-xs text-[#6B6B67]">
              <span>{categoryName}</span>
              {review.subcategory && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{review.subcategory}</span>
                </>
              )}
              {review.year && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{review.year}</span>
                </>
              )}
            </div>

            <h1 className="font-editorial text-3xl sm:text-4xl font-semibold tracking-tight text-[#141413] [text-wrap:balance]">
              {review.title}
            </h1>

            {review.creator && (
              <p className="text-base text-[#5C5C59]">{review.creator}</p>
            )}

            {review.summary && (
              <p className="pt-2 text-base leading-relaxed text-[#2C2C2A] font-medium max-w-2xl">
                {review.summary}
              </p>
            )}
          </header>

          {showAiPanel && (
            <ReviewAiAssistant
              key={review.id}
              title={review.title}
              categoryName={categoryName}
              subcategory={review.subcategory}
              creator={review.creator}
              year={review.year}
              rating={review.rating}
              pointwiseTitle={review.pointwiseTitle}
              existingSummary={review.summary}
              existingReviewText={review.reviewText}
              existingHighlights={points.map((p) => p.text)}
              defaultExpanded
              onClosePanel={() => setShowAiPanel(false)}
              applyHint="Accepted suggestions save directly to this review."
              onApplySummary={(nextSummary) =>
                onUpdateReviewCopy(review.id, { summary: nextSummary })
              }
              onApplyReview={(nextReview, strategy) => {
                const combined =
                  strategy === 'append' && review.reviewText.trim()
                    ? `${review.reviewText.trim()}\n\n${nextReview}`
                    : nextReview;
                onUpdateReviewCopy(review.id, { reviewText: combined });
              }}
              onAddHighlights={(items) => {
                for (const item of items) {
                  onAddPoint(review.id, item.text, item.note);
                }
              }}
            />
          )}

          {/* Written Review Section */}
          <section aria-labelledby="written-review-heading" className="pt-8 border-t border-[#E6E5E1] space-y-4">
            <div className="flex items-center justify-between">
              <h2
                id="written-review-heading"
                className="font-editorial text-xl font-semibold text-[#141413]"
              >
                My Review
              </h2>
              <button
                type="button"
                onClick={onEditReview}
                className="text-xs font-medium text-[#6B6B67] hover:text-[#C83E2B] transition-colors cursor-pointer whitespace-nowrap"
              >
                Edit review
              </button>
            </div>

            {review.reviewText.trim() ? (
              <div className="space-y-4 text-[15px] leading-[1.75] text-[#2C2C2A] max-w-[68ch] whitespace-pre-line">
                {review.reviewText}
              </div>
            ) : (
              <p className="text-sm text-[#6B6B67] italic">
                No written review yet. Click &ldquo;Edit review&rdquo; to add your thoughts.
              </p>
            )}
          </section>

          {/* Pointwise Section (Quotes, Dishes I Liked, Key Scenes, etc.) */}
          <section
            aria-labelledby="pointwise-section-heading"
            className="pt-8 border-t border-[#E6E5E1] space-y-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              {editingHeading ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSaveHeading();
                  }}
                  className="flex items-center gap-2 flex-1 max-w-md"
                >
                  <label htmlFor="pointwise-heading-input" className="sr-only">
                    Pointwise section heading
                  </label>
                  <input
                    id="pointwise-heading-input"
                    type="text"
                    value={headingDraft}
                    onChange={(e) => setHeadingDraft(e.target.value)}
                    maxLength={SCHEMA_LIMITS.POINTWISE_TITLE_MAX}
                    autoFocus
                    className="flex-1 px-3 py-1.5 text-sm font-medium bg-white border border-[#D4D2CA] rounded-lg"
                  />
                  <button
                    type="submit"
                    aria-label="Save section heading"
                    className="p-2 rounded-lg bg-[#141413] text-white hover:bg-[#2C2C2A] cursor-pointer"
                  >
                    <Check className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Cancel renaming heading"
                    onClick={() => {
                      setHeadingDraft(review.pointwiseTitle);
                      setEditingHeading(false);
                    }}
                    className="p-2 rounded-lg text-[#5C5C59] hover:bg-[#EFECE6] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </form>
              ) : (
                <div className="flex items-baseline gap-3">
                  <h2
                    id="pointwise-section-heading"
                    className="font-editorial text-xl font-semibold text-[#141413]"
                  >
                    {review.pointwiseTitle}
                  </h2>
                  <span className="text-xs text-[#6B6B67] tabular-nums">
                    {points.length} {points.length === 1 ? 'item' : 'items'}
                  </span>
                </div>
              )}

              {!editingHeading && (
                <button
                  type="button"
                  onClick={() => {
                    setHeadingDraft(review.pointwiseTitle);
                    setEditingHeading(true);
                  }}
                  className="text-xs font-medium text-[#6B6B67] hover:text-[#C83E2B] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Rename section
                </button>
              )}
            </div>

            {/* Pointwise Items List */}
            {points.length > 0 ? (
              <ol className="divide-y divide-[#E6E5E1] border-t border-b border-[#E6E5E1]">
                {points.map((pt, idx) => {
                  const isEditing = editingPointId === pt.id;
                  const indexLabel = String(idx + 1).padStart(2, '0');

                  return (
                    <li key={pt.id} className="py-4 group">
                      {isEditing ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            handleSaveEditedPoint(pt.id);
                          }}
                          className="space-y-2.5"
                        >
                          <label htmlFor={`edit-point-text-${pt.id}`} className="sr-only">
                            Edit point text
                          </label>
                          <textarea
                            id={`edit-point-text-${pt.id}`}
                            rows={2}
                            value={editPointText}
                            onChange={(e) => setEditPointText(e.target.value)}
                            maxLength={SCHEMA_LIMITS.POINT_TEXT_MAX}
                            className="w-full px-3 py-2 text-sm bg-white border border-[#D4D2CA] rounded-lg"
                          />
                          <label htmlFor={`edit-point-note-${pt.id}`} className="sr-only">
                            Edit optional note
                          </label>
                          <input
                            id={`edit-point-note-${pt.id}`}
                            type="text"
                            value={editPointNote}
                            onChange={(e) => setEditPointNote(e.target.value)}
                            placeholder={notePlaceholder}
                            maxLength={SCHEMA_LIMITS.POINT_NOTE_MAX}
                            className="w-full px-3 py-1.5 text-xs bg-white border border-[#D4D2CA] rounded-lg"
                          />
                          <div className="flex items-center gap-2">
                            <button
                              type="submit"
                              className="px-3 py-1.5 text-xs font-medium text-white bg-[#141413] rounded-lg hover:bg-[#2C2C2A] cursor-pointer whitespace-nowrap"
                            >
                              Save Note
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingPointId(null)}
                              className="px-3 py-1.5 text-xs text-[#5C5C59] hover:text-[#141413] cursor-pointer whitespace-nowrap"
                            >
                              Cancel
                            </button>
                          </div>
                        </form>
                      ) : (
                        <div className="flex items-start gap-4">
                          <span className="pt-0.5 text-xs font-medium text-[#8E8E88] tabular-nums shrink-0 w-6">
                            {indexLabel}.
                          </span>
                          <div className="flex-1 min-w-0 space-y-1">
                            <p className="text-[15px] leading-relaxed text-[#141413]">
                              {pt.text}
                            </p>
                            {pt.note && (
                              <p className="text-xs text-[#6B6B67] leading-relaxed">
                                {pt.note}
                              </p>
                            )}
                          </div>
                          <div className="flex items-center gap-1 shrink-0 opacity-80 group-hover:opacity-100">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingPointId(pt.id);
                                setEditPointText(pt.text);
                                setEditPointNote(pt.note);
                              }}
                              aria-label={`Edit point "${pt.text.slice(0, 32)}"`}
                              className="p-1.5 rounded-md text-[#6B6B67] hover:text-[#141413] hover:bg-[#EFECE6] transition-colors cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeletePoint(review.id, pt.id)}
                              aria-label={`Delete point "${pt.text.slice(0, 32)}"`}
                              className="p-1.5 rounded-md text-[#6B6B67] hover:text-[#C83E2B] hover:bg-[#EFECE6] transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ol>
            ) : (
              <div className="py-6 border-t border-b border-[#E6E5E1] text-sm text-[#6B6B67]">
                No points added yet. Capture your favorite quotes, standout dishes, or key scenes below.
              </div>
            )}

            {/* Add New Pointwise Item Composer */}
            <form
              onSubmit={handleAddPoint}
              className="p-5 rounded-xl bg-white border border-[#E6E5E1] space-y-3"
            >
              <div className="space-y-1.5">
                <label
                  htmlFor="new-point-text"
                  className="block text-xs font-medium text-[#141413]"
                >
                  Add to {review.pointwiseTitle}
                </label>
                <textarea
                  id="new-point-text"
                  rows={2}
                  value={newPointText}
                  onChange={(e) => {
                    setNewPointText(e.target.value);
                    if (pointError) setPointError('');
                  }}
                  placeholder={pointPlaceholder}
                  maxLength={SCHEMA_LIMITS.POINT_TEXT_MAX}
                  className="w-full px-3 py-2 text-sm bg-[#F8F8F7] border border-[#DFDDD7] rounded-lg text-[#141413] placeholder:text-[#8E8E88] focus:bg-white transition-colors"
                />
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="flex-1">
                  <label htmlFor="new-point-note" className="sr-only">
                    Optional note or attribution
                  </label>
                  <input
                    id="new-point-note"
                    type="text"
                    value={newPointNote}
                    onChange={(e) => setNewPointNote(e.target.value)}
                    placeholder={notePlaceholder}
                    maxLength={SCHEMA_LIMITS.POINT_NOTE_MAX}
                    className="w-full px-3 py-2 text-xs bg-[#F8F8F7] border border-[#DFDDD7] rounded-lg text-[#141413] placeholder:text-[#8E8E88] focus:bg-white transition-colors"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#C83E2B] rounded-lg hover:bg-[#A83121] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Point</span>
                </button>
              </div>

              {pointError && (
                <p role="alert" className="text-xs text-[#C83E2B] font-medium">
                  {pointError}
                </p>
              )}
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}

import { useState } from 'react';
import { ArrowRight, Loader2, Sparkles, X } from 'lucide-react';
import { requestWishlistPick } from '../lib/wishlistPick';
import type { Category, Review, WishlistItem } from '../types/review';
import type { AssistDepth } from '../utils/aiAssistLogic';
import {
  getPriorityMeta,
  type WishlistPickResponse,
} from '../utils/wishlistLogic';
import { CoverArt } from './CoverArt';

interface WishlistNextPickPanelProps {
  items: WishlistItem[];
  categoryById: Record<string, Category>;
  reviews: Review[];
  onClose: () => void;
  onMoveToReview: (item: WishlistItem) => void;
  onJumpToItem?: (itemId: string) => void;
}

const MOOD_PRESETS: { label: string; prompt: string }[] = [
  {
    label: 'Best next read',
    prompt: 'Pick the best book or manga to read next based on my priority and favorites.',
  },
  {
    label: 'Something short tonight',
    prompt: 'Pick something self-contained or light I can enjoy tonight without a huge time commitment.',
  },
  {
    label: 'Match my favorites',
    prompt: 'Pick the wishlist item that best matches the mood and craft of my highest-rated reviews.',
  },
  {
    label: 'Surprise wildcard',
    prompt: 'Suggest a refreshing change of pace from my queue that still feels rewarding.',
  },
];

export function WishlistNextPickPanel({
  items,
  categoryById,
  reviews,
  onClose,
  onMoveToReview,
  onJumpToItem,
}: WishlistNextPickPanelProps) {
  const [moodPrompt, setMoodPrompt] = useState('');
  const [depth, setDepth] = useState<AssistDepth>('fast');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<WishlistPickResponse | null>(null);

  const itemById: Record<string, WishlistItem> = {};
  for (const item of items) {
    itemById[item.id] = item;
  }

  const runPick = async (overrideMood?: string) => {
    if (items.length === 0) {
      setError('Add at least one item to your Up Next queue before asking EVIE to pick.');
      return;
    }

    const promptText = overrideMood !== undefined ? overrideMood : moodPrompt;
    setLoading(true);
    setError('');

    try {
      const topReviews = [...reviews]
        .sort((a, b) => b.rating - a.rating || b.updatedAt.localeCompare(a.updatedAt))
        .slice(0, 10)
        .map((rev) => ({
          title: rev.title,
          categoryName: categoryById[rev.categoryId]?.name || 'General',
          rating: rev.rating,
          summary: rev.summary,
        }));

      const candidates = items.slice(0, 30).map((item) => ({
        id: item.id,
        title: item.title,
        categoryName: categoryById[item.categoryId]?.name || 'General',
        subcategory: item.subcategory,
        creator: item.creator,
        priority: item.priority,
        note: item.note,
      }));

      const response = await requestWishlistPick({
        items: candidates,
        topReviews,
        moodPrompt: promptText.trim(),
        depth,
      });

      setResult(response);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to get a recommendation right now. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  const topPickItem = result?.topPick ? itemById[result.topPick.itemId] : null;
  const resolvedAlternatives = (result?.alternatives || [])
    .map((alt) => ({ alt, item: itemById[alt.itemId] }))
    .filter((entry): entry is { alt: { itemId: string; reason: string }; item: WishlistItem } =>
      Boolean(entry.item)
    );

  return (
    <section
      aria-label="AI Next-Pick Helper"
      className="bg-white border border-[#DFDDD7] rounded-2xl p-5 sm:p-6 space-y-5"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#141413] text-white flex items-center justify-center shrink-0 mt-0.5">
            <Sparkles className="w-4 h-4" />
          </div>
          <div className="space-y-0.5 min-w-0">
            <h2 className="font-editorial text-lg font-semibold text-[#141413]">
              What Should I Pick Next?
            </h2>
            <p className="text-xs text-[#5C5C59]">
              EVIE weighs your mood, wishlist priority, notes, and top-rated favorites to choose from your saved queue.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div
            role="group"
            aria-label="AI recommendation speed"
            className="inline-flex items-center p-0.5 bg-[#EFECE6] rounded-lg"
          >
            <button
              type="button"
              onClick={() => setDepth('fast')}
              aria-pressed={depth === 'fast'}
              className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                depth === 'fast'
                  ? 'bg-white text-[#141413] shadow-2xs'
                  : 'text-[#5C5C59] hover:text-[#141413]'
              }`}
            >
              Fast
            </button>
            <button
              type="button"
              onClick={() => setDepth('deep')}
              aria-pressed={depth === 'deep'}
              className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                depth === 'deep'
                  ? 'bg-white text-[#141413] shadow-2xs'
                  : 'text-[#5C5C59] hover:text-[#141413]'
              }`}
            >
              Deeper
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI Next-Pick helper"
            className="p-1.5 rounded-lg text-[#5C5C59] hover:text-[#141413] hover:bg-[#EFECE6] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Quick mood shortcuts */}
      <div className="flex flex-wrap items-center gap-2">
        {MOOD_PRESETS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            disabled={loading || items.length === 0}
            onClick={() => {
              setMoodPrompt(preset.prompt);
              void runPick(preset.prompt);
            }}
            className="px-3 py-1.5 text-xs font-medium text-[#3A3A38] bg-[#F8F8F7] border border-[#DFDDD7] rounded-lg hover:border-[#141413] hover:text-[#141413] transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            {preset.label}
          </button>
        ))}
      </div>

      {/* Custom mood input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void runPick();
        }}
        className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
      >
        <label htmlFor="wishlist-mood-input" className="sr-only">
          Tell EVIE what mood you are in
        </label>
        <input
          id="wishlist-mood-input"
          type="text"
          value={moodPrompt}
          onChange={(e) => setMoodPrompt(e.target.value)}
          placeholder="Tell EVIE your mood (e.g. cozy rainy-day book, quiet film under 2h, Friday dinner spot)..."
          maxLength={280}
          className="flex-1 px-3 py-2 text-xs sm:text-sm bg-[#F8F8F7] border border-[#DFDDD7] rounded-lg text-[#141413] placeholder:text-[#8E8E88]"
        />
        <button
          type="submit"
          disabled={loading || items.length === 0}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#141413] rounded-lg hover:bg-[#2E2E2B] transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          {loading ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Picking...</span>
            </>
          ) : (
            <>
              <Sparkles className="w-3.5 h-3.5" />
              <span>Recommend Next</span>
            </>
          )}
        </button>
      </form>

      {error && (
        <div
          role="alert"
          className="px-3.5 py-2.5 text-xs text-[#C83E2B] bg-[#FDF4F2] border border-[#F2D2CC] rounded-lg flex items-center justify-between gap-3"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void runPick()}
            className="font-medium underline underline-offset-2 whitespace-nowrap cursor-pointer"
          >
            Try again
          </button>
        </div>
      )}

      {/* Grounded Recommendation Result */}
      {result && topPickItem && result.topPick && (
        <div
          data-testid="wishlist-pick-result"
          className="pt-4 border-t border-[#E6E5E1] space-y-5"
        >
          <div className="flex flex-col sm:flex-row items-start gap-5">
            <div className="w-28 sm:w-32 shrink-0 overflow-hidden rounded-lg border border-[#E6E5E1]">
              <CoverArt
                title={topPickItem.title}
                creator={topPickItem.creator}
                categoryName={categoryById[topPickItem.categoryId]?.name}
                coverUrl={topPickItem.coverUrl}
                coverTone={topPickItem.coverTone}
                size="thumb"
              />
            </div>

            <div className="flex-1 min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#5C5C59]">
                <span className="font-semibold text-[#C83E2B]">Top Pick</span>
                <span aria-hidden="true">·</span>
                <span>{categoryById[topPickItem.categoryId]?.name || 'General'}</span>
                {topPickItem.subcategory && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{topPickItem.subcategory}</span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span>{getPriorityMeta(topPickItem.priority).label}</span>
              </div>

              <div>
                <h3 className="font-editorial text-xl font-semibold text-[#141413]">
                  {topPickItem.title}
                </h3>
                {topPickItem.creator && (
                  <p className="text-xs text-[#5C5C59]">{topPickItem.creator}</p>
                )}
              </div>

              <p className="text-sm font-medium text-[#141413]">{result.topPick.headline}</p>
              <p className="text-sm text-[#42423F] leading-relaxed">{result.topPick.reason}</p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => onMoveToReview(topPickItem)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#C83E2B] rounded-lg hover:bg-[#A83121] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>Move to Review</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                {onJumpToItem && (
                  <button
                    type="button"
                    onClick={() => onJumpToItem(topPickItem.id)}
                    className="text-xs font-medium text-[#5C5C59] hover:text-[#141413] underline underline-offset-4 cursor-pointer whitespace-nowrap"
                  >
                    Jump to card
                  </button>
                )}
              </div>
            </div>
          </div>

          {resolvedAlternatives.length > 0 && (
            <div className="pt-4 border-t border-[#EFECE6] space-y-2.5">
              <p className="text-xs font-medium text-[#5C5C59]">Also worth starting</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {resolvedAlternatives.map(({ alt, item }) => (
                  <div
                    key={item.id}
                    className="flex items-start justify-between gap-3 p-3 bg-[#F8F8F7] border border-[#E6E5E1] rounded-xl"
                  >
                    <div className="min-w-0 space-y-1">
                      <p className="text-xs text-[#6B6B67]">
                        {categoryById[item.categoryId]?.name || 'General'} ·{' '}
                        {getPriorityMeta(item.priority).shortLabel}
                      </p>
                      <p className="font-editorial text-sm font-semibold text-[#141413] truncate">
                        {item.title}
                      </p>
                      <p className="text-xs text-[#42423F] leading-relaxed">{alt.reason}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onMoveToReview(item)}
                      className="text-xs font-medium text-[#C83E2B] hover:text-[#A83121] whitespace-nowrap shrink-0 pt-0.5 cursor-pointer"
                    >
                      Review
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

import { useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpDown,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  Category,
  Review,
  WishlistItem,
  WishlistPriority,
  WishlistSortOption,
} from '../types/review';
import {
  cyclePriority,
  filterWishlistItems,
  getPriorityMeta,
  sortWishlistItems,
  WISHLIST_PRIORITIES,
} from '../utils/wishlistLogic';
import { CoverArt } from './CoverArt';
import { WishlistNextPickPanel } from './WishlistNextPickPanel';

interface WishlistViewProps {
  items: WishlistItem[];
  categories: Category[];
  reviews: Review[];
  onAddItem: () => void;
  onEditItem: (item: WishlistItem) => void;
  onDeleteItem: (itemId: string) => void;
  onCyclePriority: (itemId: string, nextPriority: WishlistPriority) => void;
  onMoveToReview: (item: WishlistItem) => void;
}

export function WishlistView({
  items,
  categories,
  reviews,
  onAddItem,
  onEditItem,
  onDeleteItem,
  onCyclePriority,
  onMoveToReview,
}: WishlistViewProps) {
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [selectedPriority, setSelectedPriority] = useState<WishlistPriority | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<WishlistSortOption>('priority');
  const [aiHelperOpen, setAiHelperOpen] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const categoryById = useMemo(() => {
    const map: Record<string, Category> = {};
    for (const c of categories) map[c.id] = c;
    return map;
  }, [categories]);

  const categoryCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const item of items) {
      map[item.categoryId] = (map[item.categoryId] || 0) + 1;
    }
    return map;
  }, [items]);

  const highCount = useMemo(
    () => items.filter((i) => i.priority === 'high').length,
    [items]
  );

  const visibleItems = useMemo(() => {
    const filtered = filterWishlistItems({
      items,
      categoryId: selectedCategoryId,
      priority: selectedPriority,
      searchQuery,
    });
    return sortWishlistItems(filtered, sortBy);
  }, [items, selectedCategoryId, selectedPriority, searchQuery, sortBy]);

  const hasActiveFilters =
    selectedCategoryId !== null || selectedPriority !== 'all' || searchQuery.trim() !== '';

  const handleJumpToItem = (itemId: string) => {
    const el = document.getElementById(`wishlist-card-${itemId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  return (
    <div className="px-4 sm:px-8 py-8 space-y-8">
      {/* Editorial Section Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 pb-6 border-b border-[#E6E5E1]">
        <div className="space-y-1.5 min-w-0">
          <h1 className="font-editorial text-3xl sm:text-4xl font-semibold tracking-tight text-[#141413] [text-wrap:balance]">
            Up Next
          </h1>
          <p className="text-sm text-[#5C5C59] tabular-nums">
            {items.length} {items.length === 1 ? 'item' : 'items'} queued
            {highCount > 0 ? ` · ${highCount} high priority` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setAiHelperOpen((prev) => !prev)}
            aria-expanded={aiHelperOpen}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
              aiHelperOpen
                ? 'bg-[#141413] text-white border-[#141413]'
                : 'bg-white text-[#141413] border-[#D4D2CA] hover:border-[#141413]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Help Me Pick</span>
          </button>

          <button
            type="button"
            onClick={onAddItem}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#C83E2B] rounded-lg hover:bg-[#A83121] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add to Wishlist</span>
          </button>
        </div>
      </div>

      {/* Inline Gemini Next-Pick Panel */}
      {aiHelperOpen && (
        <WishlistNextPickPanel
          items={visibleItems.length > 0 ? visibleItems : items}
          categoryById={categoryById}
          reviews={reviews}
          onClose={() => setAiHelperOpen(false)}
          onMoveToReview={onMoveToReview}
          onJumpToItem={handleJumpToItem}
        />
      )}

      {/* Search, Sort & Filter Controls */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedCategoryId(null)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                selectedCategoryId === null
                  ? 'bg-[#141413] text-white'
                  : 'bg-white border border-[#DFDDD7] text-[#3A3A38] hover:border-[#141413]'
              }`}
            >
              All <span className="ml-1 opacity-75 tabular-nums">{items.length}</span>
            </button>

            {categories.map((cat) => {
              const count = categoryCounts[cat.id] || 0;
              const active = selectedCategoryId === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategoryId(cat.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#141413] text-white'
                      : 'bg-white border border-[#DFDDD7] text-[#3A3A38] hover:border-[#141413]'
                  }`}
                >
                  {cat.name}{' '}
                  <span className="ml-1 opacity-75 tabular-nums">{count}</span>
                </button>
              );
            })}
          </div>

          <div
            role="group"
            aria-label="Filter by priority"
            className="inline-flex items-center p-1 bg-[#EFECE6] rounded-lg self-start sm:self-auto shrink-0"
          >
            <button
              type="button"
              onClick={() => setSelectedPriority('all')}
              aria-pressed={selectedPriority === 'all'}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                selectedPriority === 'all'
                  ? 'bg-white text-[#141413] shadow-2xs'
                  : 'text-[#5C5C59] hover:text-[#141413]'
              }`}
            >
              All
            </button>
            {WISHLIST_PRIORITIES.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSelectedPriority(opt.id)}
                aria-pressed={selectedPriority === opt.id}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  selectedPriority === opt.id
                    ? 'bg-white text-[#141413] shadow-2xs'
                    : 'text-[#5C5C59] hover:text-[#141413]'
                }`}
              >
                {opt.shortLabel}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px] sm:max-w-xs">
            <Search
              className="w-4 h-4 text-[#7A7A75] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <label htmlFor="wishlist-search-input" className="sr-only">
              Search wishlist titles, creators, or notes
            </label>
            <input
              id="wishlist-search-input"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search titles, creators, notes..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-[#DFDDD7] rounded-lg text-[#141413] placeholder:text-[#8E8E88]"
            />
          </div>

          <div>
            <label htmlFor="wishlist-sort-select" className="sr-only">
              Sort wishlist items
            </label>
            <select
              id="wishlist-sort-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as WishlistSortOption)}
              className="px-3 py-2 text-xs font-medium bg-white border border-[#DFDDD7] rounded-lg text-[#141413]"
            >
              <option value="priority">Priority First</option>
              <option value="newest">Recently Added</option>
              <option value="title">Title A–Z</option>
            </select>
          </div>
        </div>
      </div>

      {/* Cover-First Wishlist Grid */}
      {visibleItems.length > 0 ? (
        <div
          data-testid="wishlist-grid"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-6 gap-y-10"
        >
          {visibleItems.map((item) => {
            const category = categoryById[item.categoryId];
            const priorityMeta = getPriorityMeta(item.priority);
            const nextPriority = cyclePriority(item.priority);
            const isConfirmingDelete = confirmDeleteId === item.id;

            return (
              <article
                key={item.id}
                id={`wishlist-card-${item.id}`}
                className="group flex flex-col justify-between space-y-3"
              >
                <div className="space-y-3">
                  <div className="overflow-hidden rounded-xl border border-[#E6E5E1] bg-white transition-transform duration-200 group-hover:-translate-y-0.5">
                    <CoverArt
                      title={item.title}
                      creator={item.creator}
                      categoryName={category?.name}
                      coverUrl={item.coverUrl}
                      coverTone={item.coverTone}
                      size="card"
                    />
                  </div>

                  <div className="space-y-1.5">
                    {/* Unboxed typographic metadata (zero-pill discipline) */}
                    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-[#6B6B67]">
                      <span>{category?.name || 'General'}</span>
                      {item.subcategory && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="truncate max-w-[130px]">{item.subcategory}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          item.priority === 'high'
                            ? 'font-semibold text-[#C83E2B]'
                            : item.priority === 'medium'
                            ? 'font-medium text-[#3A3A38]'
                            : 'text-[#6B6B67]'
                        }
                      >
                        {priorityMeta.label}
                      </span>
                    </div>

                    <h3 className="font-editorial text-lg font-semibold text-[#141413] leading-snug">
                      {item.title}
                    </h3>

                    {item.creator && (
                      <p className="text-xs text-[#5C5C59] truncate">{item.creator}</p>
                    )}

                    {item.note && (
                      <p className="text-xs text-[#4A4A47] leading-relaxed line-clamp-2 pt-0.5">
                        {item.note}
                      </p>
                    )}
                  </div>
                </div>

                {/* Card Action Row */}
                <div className="pt-3 border-t border-[#E8E6E0] flex items-center justify-between gap-2">
                  {isConfirmingDelete ? (
                    <div className="flex items-center justify-between w-full gap-2">
                      <span className="text-xs text-[#5C5C59]">Remove item?</span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteItem(item.id);
                            setConfirmDeleteId(null);
                          }}
                          className="px-2.5 py-1 text-xs font-medium text-white bg-[#C83E2B] rounded-md hover:bg-[#A83121] cursor-pointer whitespace-nowrap"
                        >
                          Remove
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1 text-xs text-[#5C5C59] hover:text-[#141413] cursor-pointer whitespace-nowrap"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => onMoveToReview(item)}
                        aria-label={`Move ${item.title} to review`}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#C83E2B] hover:text-[#A83121] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <span>Move to Review</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => onCyclePriority(item.id, nextPriority)}
                          title={`Switch priority to ${getPriorityMeta(nextPriority).shortLabel}`}
                          aria-label={`Change priority for ${item.title}`}
                          className="p-1.5 rounded-md text-[#6B6B67] hover:text-[#141413] hover:bg-[#EFECE6] transition-colors cursor-pointer"
                        >
                          <ArrowUpDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditItem(item)}
                          aria-label={`Edit ${item.title}`}
                          className="p-1.5 rounded-md text-[#6B6B67] hover:text-[#141413] hover:bg-[#EFECE6] transition-colors cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(item.id)}
                          aria-label={`Remove ${item.title}`}
                          className="p-1.5 rounded-md text-[#6B6B67] hover:text-[#C83E2B] hover:bg-[#FDF4F2] transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="py-16 px-6 text-center bg-white border border-[#E6E5E1] rounded-2xl space-y-4">
          <p className="font-editorial text-xl font-semibold text-[#141413]">
            {hasActiveFilters ? 'No wishlist items match this filter' : 'Your Up Next queue is empty'}
          </p>
          <p className="text-sm text-[#5C5C59] max-w-md mx-auto">
            {hasActiveFilters
              ? 'Try another category or priority level, or clear your current search filter.'
              : 'Save books to read next, movies to watch, manga series, or restaurants to try—then convert them to full reviews in one click.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={() => {
                  setSelectedCategoryId(null);
                  setSelectedPriority('all');
                  setSearchQuery('');
                }}
                className="px-4 py-2 text-xs font-medium text-[#141413] bg-[#F8F8F7] border border-[#D4D2CA] rounded-lg hover:bg-[#EFECE6] cursor-pointer whitespace-nowrap"
              >
                Clear Filters
              </button>
            ) : (
              <button
                type="button"
                onClick={onAddItem}
                className="px-4 py-2 text-xs font-medium text-white bg-[#C83E2B] rounded-lg hover:bg-[#A83121] cursor-pointer whitespace-nowrap"
              >
                Add First Wishlist Item
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

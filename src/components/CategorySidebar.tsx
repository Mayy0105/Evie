import { useState } from 'react';
import { ChevronRight, Cloud, LogIn, LogOut, Plus } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { Category } from '../types/review';

interface CategorySidebarProps {
  categories: Category[];
  totalReviewCount: number;
  wishlistCount: number;
  highlightsCount: number;
  categoryCounts: Record<string, number>;
  subcategoryCountsByCategory: Record<string, Record<string, number>>;
  selectedCategoryId: string | null;
  selectedSubcategory: string | null;
  isAllReviewsActive: boolean;
  isWishlistActive: boolean;
  isHighlightsActive: boolean;
  onSelectAll: () => void;
  onSelectWishlist: () => void;
  onSelectHighlights: () => void;
  onSelectCategory: (categoryId: string) => void;
  onSelectSubcategory: (categoryId: string, subcategory: string) => void;
  onOpenNewCategory: () => void;
  onQuickAddSubcategory: (categoryId: string, name: string) => void;
  user: User | null;
  authReady: boolean;
  syncingCloud: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onImportStarterToCloud?: () => void;
  showCloudImportPrompt: boolean;
}

export function CategorySidebar({
  categories,
  totalReviewCount,
  wishlistCount,
  highlightsCount,
  categoryCounts,
  subcategoryCountsByCategory,
  selectedCategoryId,
  selectedSubcategory,
  isAllReviewsActive,
  isWishlistActive,
  isHighlightsActive,
  onSelectAll,
  onSelectWishlist,
  onSelectHighlights,
  onSelectCategory,
  onSelectSubcategory,
  onOpenNewCategory,
  onQuickAddSubcategory,
  user,
  authReady,
  syncingCloud,
  onSignIn,
  onSignOut,
  onImportStarterToCloud,
  showCloudImportPrompt,
}: CategorySidebarProps) {
  const [addingSubForId, setAddingSubForId] = useState<string | null>(null);
  const [newSubName, setNewSubName] = useState('');

  const submitSubcategory = (categoryId: string) => {
    const trimmed = newSubName.trim();
    if (!trimmed) return;
    onQuickAddSubcategory(categoryId, trimmed);
    setNewSubName('');
    setAddingSubForId(null);
  };

  return (
    <>
      {/* Compact Mobile Category Shelf Strip */}
      <div className="lg:hidden border-b border-[#E6E5E1] bg-[#F8F8F7] px-4 py-3 space-y-2.5">
        <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
          <button
            type="button"
            onClick={onSelectAll}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              isAllReviewsActive
                ? 'bg-[#141413] text-white'
                : 'bg-white border border-[#DFDDD7] text-[#3A3A38]'
            }`}
          >
            All <span className="ml-1 opacity-75 tabular-nums">{totalReviewCount}</span>
          </button>

          <button
            type="button"
            onClick={onSelectWishlist}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              isWishlistActive
                ? 'bg-[#C83E2B] text-white'
                : 'bg-white border border-[#DFDDD7] text-[#3A3A38]'
            }`}
          >
            Up Next <span className="ml-1 opacity-75 tabular-nums">{wishlistCount}</span>
          </button>

          {categories.map((cat) => {
            const isActive = selectedCategoryId === cat.id;
            const count = categoryCounts[cat.id] || 0;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => onSelectCategory(cat.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#141413] text-white'
                    : 'bg-white border border-[#DFDDD7] text-[#3A3A38]'
                }`}
              >
                {cat.name} <span className="ml-1 opacity-75 tabular-nums">{count}</span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={onOpenNewCategory}
            aria-label="Add new category"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#C83E2B] bg-white border border-[#DFDDD7] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Category</span>
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 text-xs">
          {!authReady ? (
            <span className="text-[#6B6B67]">Checking sync...</span>
          ) : user ? (
            <div className="flex items-center justify-between w-full gap-2">
              <span className="inline-flex items-center gap-1.5 text-[#3A3A38] truncate">
                <Cloud className="w-3.5 h-3.5 text-[#C83E2B] shrink-0" />
                <span className="truncate">{user.displayName || user.email}</span>
              </span>
              <button
                type="button"
                onClick={onSignOut}
                className="text-[#5C5C59] hover:text-[#141413] whitespace-nowrap shrink-0 cursor-pointer"
              >
                Sign out
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between w-full gap-2">
              <span className="text-[#6B6B67] truncate">Sync across devices</span>
              <button
                type="button"
                onClick={onSignIn}
                className="inline-flex items-center gap-1 font-medium text-[#141413] hover:text-[#C83E2B] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign in</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Desktop Category & Subcategory Sidebar */}
      <aside
        aria-label="Category shelves"
        className="hidden lg:flex w-64 shrink-0 border-r border-[#E6E5E1] bg-[#F8F8F7] flex-col justify-between"
      >
      <div className="p-4 lg:p-6 space-y-6">
        <div className="space-y-1">
          <p className="text-xs font-medium text-[#6B6B67] px-2.5 pb-1">Shelves</p>
          <button
            type="button"
            onClick={onSelectAll}
            className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-sm transition-colors cursor-pointer whitespace-nowrap ${
              isAllReviewsActive
                ? 'bg-[#141413] text-white font-medium'
                : 'text-[#3A3A38] hover:bg-[#EFECE6]'
            }`}
          >
            <span>All Reviews</span>
            <span
              className={`text-xs tabular-nums ${
                isAllReviewsActive ? 'text-white/75' : 'text-[#6B6B67]'
              }`}
            >
              {totalReviewCount}
            </span>
          </button>

          <button
            type="button"
            onClick={onSelectWishlist}
            className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-sm transition-colors cursor-pointer whitespace-nowrap ${
              isWishlistActive
                ? 'bg-[#C83E2B] text-white font-medium'
                : 'text-[#3A3A38] hover:bg-[#EFECE6]'
            }`}
          >
            <span>Up Next</span>
            <span
              className={`text-xs tabular-nums ${
                isWishlistActive ? 'text-white/80' : 'text-[#6B6B67]'
              }`}
            >
              {wishlistCount}
            </span>
          </button>

          <button
            type="button"
            onClick={onSelectHighlights}
            className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-sm transition-colors cursor-pointer whitespace-nowrap ${
              isHighlightsActive
                ? 'bg-[#141413] text-white font-medium'
                : 'text-[#3A3A38] hover:bg-[#EFECE6]'
            }`}
          >
            <span>With Highlights</span>
            <span
              className={`text-xs tabular-nums ${
                isHighlightsActive ? 'text-white/75' : 'text-[#6B6B67]'
              }`}
            >
              {highlightsCount}
            </span>
          </button>
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between px-2.5 pb-1">
            <p className="text-xs font-medium text-[#6B6B67]">Categories</p>
            <button
              type="button"
              onClick={onOpenNewCategory}
              aria-label="Add new category"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#C83E2B] hover:text-[#A12E1F] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add</span>
            </button>
          </div>

          <ul className="space-y-0.5">
            {categories.map((cat) => {
              const isActive = selectedCategoryId === cat.id;
              const count = categoryCounts[cat.id] || 0;
              const subCounts = subcategoryCountsByCategory[cat.id] || {};

              return (
                <li key={cat.id}>
                  <button
                    type="button"
                    onClick={() => onSelectCategory(cat.id)}
                    aria-expanded={isActive}
                    className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-sm transition-colors cursor-pointer ${
                      isActive && !selectedSubcategory
                        ? 'bg-[#141413] text-white font-medium'
                        : isActive
                        ? 'bg-[#EAE8E2] text-[#141413] font-medium'
                        : 'text-[#3A3A38] hover:bg-[#EFECE6]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5 min-w-0">
                      <ChevronRight
                        className={`w-3.5 h-3.5 shrink-0 transition-transform ${
                          isActive ? 'rotate-90' : ''
                        }`}
                      />
                      <span className="truncate">{cat.name}</span>
                    </span>
                    <span
                      className={`text-xs tabular-nums ml-2 shrink-0 ${
                        isActive && !selectedSubcategory ? 'text-white/75' : 'text-[#6B6B67]'
                      }`}
                    >
                      {count}
                    </span>
                  </button>

                  {isActive && (
                    <div className="mt-1 ml-4 pl-3 border-l border-[#DFDDD7] space-y-0.5 pb-1">
                      {cat.subcategories.map((sub) => {
                        const isSubSelected =
                          selectedSubcategory?.toLowerCase() === sub.toLowerCase();
                        const subCount = subCounts[sub] || 0;
                        return (
                          <button
                            key={sub}
                            type="button"
                            onClick={() => onSelectSubcategory(cat.id, sub)}
                            className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs transition-colors cursor-pointer ${
                              isSubSelected
                                ? 'bg-[#C83E2B] text-white font-medium'
                                : 'text-[#52524F] hover:bg-[#EFECE6] hover:text-[#141413]'
                            }`}
                          >
                            <span className="truncate text-left">{sub}</span>
                            <span
                              className={`tabular-nums ml-2 shrink-0 ${
                                isSubSelected ? 'text-white/80' : 'text-[#7A7A75]'
                              }`}
                            >
                              {subCount}
                            </span>
                          </button>
                        );
                      })}

                      {addingSubForId === cat.id ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            submitSubcategory(cat.id);
                          }}
                          className="pt-1 space-y-1.5"
                        >
                          <label htmlFor={`new-sub-${cat.id}`} className="sr-only">
                            New subcategory name
                          </label>
                          <input
                            id={`new-sub-${cat.id}`}
                            type="text"
                            value={newSubName}
                            onChange={(e) => setNewSubName(e.target.value)}
                            placeholder="Subcategory name..."
                            maxLength={60}
                            autoFocus
                            className="w-full px-2 py-1 text-xs bg-white border border-[#D4D2CA] rounded-md text-[#141413] placeholder:text-[#8E8E88]"
                          />
                          <div className="flex items-center gap-1.5">
                            <button
                              type="submit"
                              className="px-2.5 py-1 text-xs font-medium text-white bg-[#141413] rounded-md hover:bg-[#2E2E2B] cursor-pointer whitespace-nowrap"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setAddingSubForId(null);
                                setNewSubName('');
                              }}
                              className="px-2 py-1 text-xs text-[#5C5C59] hover:text-[#141413] cursor-pointer whitespace-nowrap"
                            >
                              Cancel
                            </button>
                          </div>
                        </form>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setAddingSubForId(cat.id);
                            setNewSubName('');
                          }}
                          className="w-full text-left px-2.5 py-1.5 text-xs text-[#6B6B67] hover:text-[#C83E2B] transition-colors cursor-pointer whitespace-nowrap"
                        >
                          + Add subcategory
                        </button>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      {/* Account & Cloud Sync Footer */}
      <div className="p-4 lg:p-6 border-t border-[#E6E5E1] space-y-3">
        {!authReady ? (
          <p className="text-xs text-[#6B6B67]">Checking sync status...</p>
        ) : user ? (
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 text-xs text-[#3A3A38]">
              <Cloud className="w-3.5 h-3.5 text-[#C83E2B] shrink-0" />
              <span className="truncate font-medium">
                {user.displayName || user.email || 'Cloud Account'}
              </span>
            </div>
            {showCloudImportPrompt && onImportStarterToCloud && (
              <button
                type="button"
                onClick={onImportStarterToCloud}
                disabled={syncingCloud}
                className="w-full px-3 py-1.5 text-xs font-medium text-[#141413] bg-white border border-[#D4D2CA] rounded-lg hover:bg-[#EFECE6] transition-colors cursor-pointer disabled:opacity-50"
              >
                {syncingCloud ? 'Importing...' : 'Import starter shelf'}
              </button>
            )}
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 text-xs text-[#5C5C59] hover:text-[#141413] transition-colors cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign out</span>
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            <p className="text-xs text-[#5C5C59] leading-relaxed">
              Sign in with Google to sync your shelves across devices.
            </p>
            <button
              type="button"
              onClick={onSignIn}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-[#141413] bg-white border border-[#D4D2CA] rounded-lg hover:bg-[#EFECE6] transition-colors cursor-pointer whitespace-nowrap"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Sign in with Google</span>
            </button>
          </div>
        )}
      </div>
    </aside>
    </>
  );
}

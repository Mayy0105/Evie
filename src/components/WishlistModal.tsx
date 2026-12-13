import { useEffect, useRef, useState } from 'react';
import { ImagePlus, X } from 'lucide-react';
import { storeUploadedCoverFile } from '../lib/storage';
import {
  COVER_TONES,
  CURATED_COVERS,
  SCHEMA_LIMITS,
  type Category,
  type CoverTone,
  type WishlistItem,
  type WishlistPriority,
} from '../types/review';
import { validateWishlistInput, WISHLIST_PRIORITIES } from '../utils/wishlistLogic';
import { CoverArt } from './CoverArt';

export interface WishlistDraftPayload {
  title: string;
  categoryId: string;
  subcategory: string;
  newSubcategoryToSave?: string;
  creator: string;
  coverUrl: string;
  coverTone: CoverTone;
  priority: WishlistPriority;
  note: string;
}

interface WishlistModalProps {
  open: boolean;
  categories: Category[];
  defaultCategoryId: string | null;
  editingItem: WishlistItem | null;
  onClose: () => void;
  onSave: (payload: WishlistDraftPayload, editingItemId?: string) => void;
}

export function WishlistModal({
  open,
  categories,
  defaultCategoryId,
  editingItem,
  onClose,
  onSave,
}: WishlistModalProps) {
  const [title, setTitle] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [subcategory, setSubcategory] = useState('');
  const [customSubcategory, setCustomSubcategory] = useState('');
  const [creator, setCreator] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const [coverTone, setCoverTone] = useState<CoverTone>('cobalt');
  const [priority, setPriority] = useState<WishlistPriority>('high');
  const [note, setNote] = useState('');

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [uploadError, setUploadError] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;

    if (editingItem) {
      setTitle(editingItem.title);
      setCategoryId(editingItem.categoryId);
      setSubcategory(editingItem.subcategory);
      setCustomSubcategory('');
      setCreator(editingItem.creator);
      setCoverUrl(editingItem.coverUrl);
      setCoverTone(editingItem.coverTone);
      setPriority(editingItem.priority);
      setNote(editingItem.note);
    } else {
      const targetCatId = defaultCategoryId || categories[0]?.id || '';
      const cat = categories.find((c) => c.id === targetCatId);
      setTitle('');
      setCategoryId(targetCatId);
      setSubcategory(cat?.subcategories[0] || '');
      setCustomSubcategory('');
      setCreator('');
      setCoverUrl('');
      setCoverTone('cobalt');
      setPriority('high');
      setNote('');
    }

    setErrors({});
    setUploadError('');
  }, [open, editingItem, defaultCategoryId, categories]);

  if (!open) return null;

  const activeCategory = categories.find((c) => c.id === categoryId);
  const availableSubcategories = activeCategory?.subcategories || [];

  const handleCategoryChange = (nextId: string) => {
    setCategoryId(nextId);
    const nextCat = categories.find((c) => c.id === nextId);
    setSubcategory(nextCat?.subcategories[0] || '');
    setCustomSubcategory('');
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedSubcategory =
      subcategory === '__new__' ? customSubcategory.trim() : subcategory.trim();

    const validation = validateWishlistInput({
      title,
      categoryId,
      subcategory: resolvedSubcategory,
      creator,
      coverUrl,
      priority,
      note,
    });

    if (!validation.valid) {
      setErrors(validation.errors);
      return;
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
        coverUrl: coverUrl.trim(),
        coverTone,
        priority,
        note: note.trim(),
      },
      editingItem?.id
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="wishlist-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
    >
      <div className="relative w-full max-w-3xl max-h-[90vh] flex flex-col bg-[#F8F8F7] border border-[#DFDDD7] rounded-2xl shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 bg-white border-b border-[#E6E5E1] shrink-0">
          <h2
            id="wishlist-modal-title"
            className="font-editorial text-xl font-semibold text-[#141413]"
          >
            {editingItem ? 'Edit Wishlist Item' : 'Add to Up Next'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close wishlist modal"
            className="p-2 rounded-lg text-[#5C5C59] hover:text-[#141413] hover:bg-[#EFECE6] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="p-6 flex-1 overflow-y-auto">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
              {/* Cover Art Preview & Controls */}
              <div className="md:col-span-4 space-y-3">
                <p className="text-xs font-medium text-[#141413]">Cover Page</p>
                <div className="w-full max-w-[200px] md:max-w-none overflow-hidden rounded-xl border border-[#DFDDD7] bg-white">
                  <CoverArt
                    title={title.trim() || 'Up Next Pick'}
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
                  <label htmlFor="wish-cover-url" className="block text-xs text-[#5C5C59]">
                    Or image URL
                  </label>
                  <input
                    id="wish-cover-url"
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
                          coverUrl === art.url
                            ? 'border-[#C83E2B] ring-1 ring-[#C83E2B]'
                            : 'border-[#DFDDD7]'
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

              {/* Wishlist Details Form */}
              <div className="md:col-span-8 space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="wish-title-input" className="block text-xs font-medium text-[#141413]">
                    Title *
                  </label>
                  <input
                    id="wish-title-input"
                    type="text"
                    value={title}
                    onChange={(e) => {
                      setTitle(e.target.value);
                      if (errors.title) setErrors((prev) => ({ ...prev, title: '' }));
                    }}
                    placeholder="Book, movie, manga, anime, or restaurant name"
                    maxLength={SCHEMA_LIMITS.REVIEW_TITLE_MAX}
                    autoFocus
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
                    <label htmlFor="wish-category-select" className="block text-xs font-medium text-[#141413]">
                      Category *
                    </label>
                    <select
                      id="wish-category-select"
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
                    <label htmlFor="wish-subcategory-select" className="block text-xs font-medium text-[#141413]">
                      Subcategory
                    </label>
                    <select
                      id="wish-subcategory-select"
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
                    <label htmlFor="wish-new-sub-input" className="block text-xs font-medium text-[#141413]">
                      New Subcategory Name
                    </label>
                    <input
                      id="wish-new-sub-input"
                      type="text"
                      value={customSubcategory}
                      onChange={(e) => setCustomSubcategory(e.target.value)}
                      placeholder="e.g. Cozy Mystery, Weekend Dinners, Seinen..."
                      maxLength={SCHEMA_LIMITS.SUBCATEGORY_MAX_LENGTH}
                      className="w-full px-3 py-2 text-sm bg-white border border-[#D4D2CA] rounded-lg"
                    />
                  </div>
                )}

                <div className="space-y-1.5">
                  <label htmlFor="wish-creator-input" className="block text-xs font-medium text-[#141413]">
                    Author / Director / Neighborhood
                  </label>
                  <input
                    id="wish-creator-input"
                    type="text"
                    value={creator}
                    onChange={(e) => setCreator(e.target.value)}
                    placeholder="e.g. Susanna Clarke, Celine Song, West Village"
                    maxLength={SCHEMA_LIMITS.REVIEW_CREATOR_MAX}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D4D2CA] rounded-lg"
                  />
                </div>

                <div className="space-y-1.5">
                  <span className="block text-xs font-medium text-[#141413]">
                    Priority Level
                  </span>
                  <div
                    role="group"
                    aria-label="Priority level"
                    className="grid grid-cols-3 gap-1.5 p-1 bg-[#EFECE6] rounded-xl"
                  >
                    {WISHLIST_PRIORITIES.map((opt) => {
                      const active = priority === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setPriority(opt.id)}
                          aria-pressed={active}
                          className={`px-3 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                            active
                              ? opt.id === 'high'
                                ? 'bg-[#C83E2B] text-white shadow-2xs'
                                : 'bg-[#141413] text-white shadow-2xs'
                              : 'text-[#52524F] hover:text-[#141413]'
                          }`}
                        >
                          {opt.shortLabel}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="wish-note-input" className="block text-xs font-medium text-[#141413]">
                      Quick Note
                    </label>
                    <span className="text-[11px] text-[#7A7A75] tabular-nums">
                      {note.length}/{SCHEMA_LIMITS.WISHLIST_NOTE_MAX}
                    </span>
                  </div>
                  <textarea
                    id="wish-note-input"
                    rows={4}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Why does this sound great? Who recommended it, or what mood should you save it for?"
                    maxLength={SCHEMA_LIMITS.WISHLIST_NOTE_MAX}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D4D2CA] rounded-lg leading-relaxed"
                  />
                  {errors.note && (
                    <p role="alert" className="text-xs text-[#C83E2B]">
                      {errors.note}
                    </p>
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
              {editingItem ? 'Save Changes' : 'Save to Wishlist'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { SCHEMA_LIMITS } from '../types/review';
import { validateCategoryInput } from '../utils/reviewLogic';

interface CategoryModalProps {
  open: boolean;
  onClose: () => void;
  onCreateCategory: (input: {
    name: string;
    defaultPointwiseTitle: string;
    subcategories: string[];
  }) => void;
}

export function CategoryModal({ open, onClose, onCreateCategory }: CategoryModalProps) {
  const [name, setName] = useState('');
  const [defaultPointwiseTitle, setDefaultPointwiseTitle] = useState('Favorite Highlights');
  const [subcategoriesRaw, setSubcategoriesRaw] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    setName('');
    setDefaultPointwiseTitle('Favorite Highlights');
    setSubcategoriesRaw('');
    setErrors({});
  }, [open]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const subcategories = subcategoriesRaw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const validation = validateCategoryInput({
      name,
      defaultPointwiseTitle,
      subcategories,
    });

    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    onCreateCategory({
      name: name.trim(),
      defaultPointwiseTitle: defaultPointwiseTitle.trim(),
      subcategories,
    });
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="category-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
    >
      <div className="w-full max-w-md bg-[#F8F8F7] border border-[#DFDDD7] rounded-2xl shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 bg-white border-b border-[#E6E5E1]">
          <h2
            id="category-modal-title"
            className="font-editorial text-xl font-semibold text-[#141413]"
          >
            New Category
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close new category dialog"
            className="p-2 rounded-lg text-[#5C5C59] hover:text-[#141413] hover:bg-[#EFECE6] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="cat-name-input" className="block text-xs font-medium text-[#141413]">
              Category Name *
            </label>
            <input
              id="cat-name-input"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (errors.name) setErrors((prev) => ({ ...prev, name: '' }));
              }}
              placeholder="e.g. Cafes, Video Games, Podcasts, Albums"
              maxLength={SCHEMA_LIMITS.CATEGORY_NAME_MAX}
              autoFocus
              className="w-full px-3 py-2 text-sm bg-white border border-[#D4D2CA] rounded-lg"
            />
            {errors.name && (
              <p role="alert" className="text-xs text-[#C83E2B]">
                {errors.name}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="cat-pointwise-input" className="block text-xs font-medium text-[#141413]">
              Default Pointwise Section Heading *
            </label>
            <input
              id="cat-pointwise-input"
              type="text"
              value={defaultPointwiseTitle}
              onChange={(e) => setDefaultPointwiseTitle(e.target.value)}
              placeholder="e.g. Best Drinks, Standout Tracks, Key Takeaways"
              maxLength={SCHEMA_LIMITS.POINTWISE_TITLE_MAX}
              className="w-full px-3 py-2 text-sm bg-white border border-[#D4D2CA] rounded-lg"
            />
            {errors.defaultPointwiseTitle && (
              <p role="alert" className="text-xs text-[#C83E2B]">
                {errors.defaultPointwiseTitle}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="cat-subs-input" className="block text-xs font-medium text-[#141413]">
              Initial Subcategories (comma-separated)
            </label>
            <input
              id="cat-subs-input"
              type="text"
              value={subcategoriesRaw}
              onChange={(e) => setSubcategoriesRaw(e.target.value)}
              placeholder="e.g. Cozy, Indie, Favorites"
              className="w-full px-3 py-2 text-sm bg-white border border-[#D4D2CA] rounded-lg"
            />
            {errors.subcategories && (
              <p role="alert" className="text-xs text-[#C83E2B]">
                {errors.subcategories}
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E6E5E1]">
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
              Create Category
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

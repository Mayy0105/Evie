import { useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Loader2,
  Plus,
  Sparkles,
  X,
} from 'lucide-react';
import { requestReviewAssist } from '../lib/aiAssist';
import type {
  AssistDepth,
  AssistMode,
  ReviewAssistHighlight,
  ReviewAssistResult,
} from '../utils/aiAssistLogic';

interface ReviewAiAssistantProps {
  title: string;
  categoryName: string;
  subcategory: string;
  creator: string;
  year: string;
  rating: number;
  pointwiseTitle: string;
  existingSummary: string;
  existingReviewText: string;
  existingHighlights?: string[];
  defaultExpanded?: boolean;
  onClosePanel?: () => void;
  applyHint?: string;
  onApplySummary: (summary: string) => void;
  onApplyReview: (reviewText: string, strategy: 'replace' | 'append') => void;
  onAddHighlights: (items: ReviewAssistHighlight[]) => void;
}

const QUICK_PROMPTS: { label: string; prompt: string; mode: AssistMode }[] = [
  {
    label: 'Make sense of my notes',
    prompt: 'Organize my rough thoughts into a clear, natural review and crisp takeaway.',
    mode: 'all',
  },
  {
    label: 'Sharpen takeaway',
    prompt: 'Write a punchy one-sentence takeaway and tighten my review.',
    mode: 'summary',
  },
  {
    label: 'Fresh highlights',
    prompt: 'Suggest 3 to 4 fresh, standout pointwise highlights worth remembering.',
    mode: 'highlights',
  },
];

export function ReviewAiAssistant({
  title,
  categoryName,
  subcategory,
  creator,
  year,
  rating,
  pointwiseTitle,
  existingSummary,
  existingReviewText,
  existingHighlights = [],
  defaultExpanded = false,
  onClosePanel,
  applyHint,
  onApplySummary,
  onApplyReview,
  onAddHighlights,
}: ReviewAiAssistantProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [instruction, setInstruction] = useState('');
  const [depth, setDepth] = useState<AssistDepth>('fast');
  const [loadingMode, setLoadingMode] = useState<AssistMode | null>(null);
  const [error, setError] = useState('');
  const [result, setResult] = useState<ReviewAssistResult | null>(null);
  const [appliedSummary, setAppliedSummary] = useState(false);
  const [appliedReview, setAppliedReview] = useState(false);
  const [addedHighlightIndexes, setAddedHighlightIndexes] = useState<number[]>([]);

  const runAssist = async (mode: AssistMode, overrideInstruction?: string) => {
    setError('');
    const effectiveInstruction = (
      overrideInstruction !== undefined ? overrideInstruction : instruction
    ).trim();

    if (!title.trim() && !existingReviewText.trim() && !effectiveInstruction) {
      setError('Add a title, rough review notes, or a request so the assistant has context.');
      return;
    }

    setLoadingMode(mode);
    try {
      const data = await requestReviewAssist({
        title: title.trim(),
        categoryName: categoryName || 'General',
        subcategory: subcategory.trim(),
        creator: creator.trim(),
        year: year.trim(),
        rating,
        pointwiseTitle: pointwiseTitle.trim() || 'Key Highlights',
        existingSummary: existingSummary.trim(),
        existingReviewText: existingReviewText.trim(),
        existingHighlights,
        userInstruction: effectiveInstruction,
        mode,
        depth,
      });
      setResult(data);
      setAppliedSummary(false);
      setAppliedReview(false);
      setAddedHighlightIndexes([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate suggestions right now.');
    } finally {
      setLoadingMode(null);
    }
  };

  const handleApplyAll = () => {
    if (!result) return;
    if (result.summary) {
      onApplySummary(result.summary);
      setAppliedSummary(true);
    }
    if (result.reviewInsight) {
      onApplyReview(result.reviewInsight, 'replace');
      setAppliedReview(true);
    }
    if (result.highlights.length > 0) {
      const remaining = result.highlights.filter(
        (_item, idx) => !addedHighlightIndexes.includes(idx)
      );
      if (remaining.length > 0) {
        onAddHighlights(remaining);
      }
      setAddedHighlightIndexes(result.highlights.map((_item, idx) => idx));
    }
  };

  const handleAddSingleHighlight = (item: ReviewAssistHighlight, index: number) => {
    if (addedHighlightIndexes.includes(index)) return;
    onAddHighlights([item]);
    setAddedHighlightIndexes((prev) => [...prev, index]);
  };

  const isBusy = loadingMode !== null;

  return (
    <div className="bg-white border border-[#DFDDD7] rounded-xl overflow-hidden">
      {onClosePanel ? (
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-[#EFECE6]">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-6 h-6 rounded-md bg-[#141413] text-white inline-flex items-center justify-center shrink-0">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#141413]">AI Review Assistant</p>
              <p className="text-[11px] text-[#6B6B67] truncate">
                {applyHint ||
                  'Organize rough notes, sharpen your takeaway, or suggest fresh highlights'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClosePanel}
            aria-label="Close AI Review Assistant"
            className="p-1.5 rounded-md text-[#6B6B67] hover:text-[#141413] hover:bg-[#EFECE6] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-[#F8F8F7] transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-6 h-6 rounded-md bg-[#141413] text-white inline-flex items-center justify-center shrink-0">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#141413]">AI Review Assistant</p>
              <p className="text-[11px] text-[#6B6B67] truncate">
                Make sense of rough notes, draft a takeaway, or generate pointwise highlights
              </p>
            </div>
          </div>
          {expanded ? (
            <ChevronUp className="w-4 h-4 text-[#6B6B67] shrink-0" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-4 h-4 text-[#6B6B67] shrink-0" aria-hidden="true" />
          )}
        </button>
      )}

      {(expanded || Boolean(onClosePanel)) && (
        <div
          className={`px-3.5 pb-3.5 pt-3 space-y-3 bg-[#FAF9F7] ${
            onClosePanel ? '' : 'border-t border-[#EFECE6]'
          }`}
        >
          {/* Quick-prompt buttons + Fast/Deeper speed toggle */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {QUICK_PROMPTS.map((qp) => (
                <button
                  key={qp.label}
                  type="button"
                  disabled={isBusy}
                  onClick={() => {
                    setInstruction(qp.prompt);
                    runAssist(qp.mode, qp.prompt);
                  }}
                  className="px-2.5 py-1 text-[11px] font-medium text-[#3A3A38] bg-white border border-[#DFDDD7] rounded-md hover:border-[#141413] hover:text-[#141413] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {qp.label}
                </button>
              ))}
            </div>

            <div
              role="group"
              aria-label="Assistant speed mode"
              className="inline-flex items-center gap-0.5 p-0.5 bg-[#EFECE6] rounded-md shrink-0"
            >
              <button
                type="button"
                disabled={isBusy}
                aria-pressed={depth === 'fast'}
                onClick={() => setDepth('fast')}
                className={`px-2 py-0.5 text-[11px] font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                  depth === 'fast'
                    ? 'bg-white text-[#141413] shadow-2xs'
                    : 'text-[#5C5C59] hover:text-[#141413]'
                }`}
              >
                Fast
              </button>
              <button
                type="button"
                disabled={isBusy}
                aria-pressed={depth === 'deep'}
                onClick={() => setDepth('deep')}
                className={`px-2 py-0.5 text-[11px] font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                  depth === 'deep'
                    ? 'bg-white text-[#141413] shadow-2xs'
                    : 'text-[#5C5C59] hover:text-[#141413]'
                }`}
              >
                Deeper
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="ai-assist-instruction"
              className="block text-[11px] font-medium text-[#5C5C59]"
            >
              Or tell EVIE what you want (optional)
            </label>
            <input
              id="ai-assist-instruction"
              type="text"
              value={instruction}
              onChange={(e) => setInstruction(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  if (!isBusy) runAssist('all');
                }
              }}
              placeholder="e.g. Make sense of my messy notes, explain the ending, or suggest standout dishes..."
              maxLength={600}
              disabled={isBusy}
              className="w-full px-3 py-2 text-xs bg-white border border-[#D4D2CA] rounded-lg text-[#141413] placeholder:text-[#8E8E88]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isBusy}
              onClick={() => runAssist('all')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#141413] rounded-lg hover:bg-[#2A2A28] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
            >
              {loadingMode === 'all' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{loadingMode === 'all' ? 'Organizing...' : 'Make Sense & Draft All'}</span>
            </button>

            <button
              type="button"
              disabled={isBusy}
              onClick={() => runAssist('summary')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#141413] bg-white border border-[#D4D2CA] rounded-lg hover:bg-[#EFECE6] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
            >
              {loadingMode === 'summary' && (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              )}
              <span>Summarize</span>
            </button>

            <button
              type="button"
              disabled={isBusy}
              onClick={() => runAssist('highlights')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#141413] bg-white border border-[#D4D2CA] rounded-lg hover:bg-[#EFECE6] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
            >
              {loadingMode === 'highlights' && (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              )}
              <span>Suggest Highlights</span>
            </button>
          </div>

          {error && (
            <p
              role="alert"
              className="text-xs text-[#C83E2B] bg-white border border-[#EBC6BF] rounded-lg px-3 py-2"
            >
              {error}
            </p>
          )}

          {result && (
            <div
              data-testid="ai-assist-result"
              className="bg-white border border-[#DFDDD7] rounded-xl p-3.5 space-y-3"
            >
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#EFECE6]">
                <p className="text-xs font-semibold text-[#141413]">AI Draft Preview</p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleApplyAll}
                    className="px-2.5 py-1 text-[11px] font-medium text-white bg-[#C83E2B] rounded-md hover:bg-[#A83121] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Apply All
                  </button>
                  <button
                    type="button"
                    onClick={() => setResult(null)}
                    className="text-[11px] text-[#6B6B67] hover:text-[#141413] cursor-pointer whitespace-nowrap"
                  >
                    Dismiss
                  </button>
                </div>
              </div>

              {result.summary && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-[#6B6B67]">
                      One-line Takeaway
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onApplySummary(result.summary);
                        setAppliedSummary(true);
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#C83E2B] hover:text-[#A12E1F] cursor-pointer whitespace-nowrap"
                    >
                      {appliedSummary && <Check className="w-3 h-3" aria-hidden="true" />}
                      <span>{appliedSummary ? 'Applied' : 'Use takeaway'}</span>
                    </button>
                  </div>
                  <p className="text-xs text-[#141413] leading-relaxed">{result.summary}</p>
                </div>
              )}

              {result.reviewInsight && (
                <div className="space-y-1 pt-2 border-t border-[#EFECE6]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-[#6B6B67]">
                      Clarified Review
                    </span>
                    <div className="flex items-center gap-3">
                      {existingReviewText.trim() && (
                        <button
                          type="button"
                          onClick={() => {
                            onApplyReview(result.reviewInsight, 'append');
                            setAppliedReview(true);
                          }}
                          className="text-[11px] font-medium text-[#5C5C59] hover:text-[#141413] cursor-pointer whitespace-nowrap"
                        >
                          Append to mine
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          onApplyReview(result.reviewInsight, 'replace');
                          setAppliedReview(true);
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-[#C83E2B] hover:text-[#A12E1F] cursor-pointer whitespace-nowrap"
                      >
                        {appliedReview && <Check className="w-3 h-3" aria-hidden="true" />}
                        <span>{appliedReview ? 'Applied' : 'Use review'}</span>
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-[#2E2E2C] leading-relaxed whitespace-pre-line">
                    {result.reviewInsight}
                  </p>
                </div>
              )}

              {result.highlights.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-[#EFECE6]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-[#6B6B67]">
                      Suggested {pointwiseTitle.trim() || 'Highlights'} ({result.highlights.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const remaining = result.highlights.filter(
                          (_item, idx) => !addedHighlightIndexes.includes(idx)
                        );
                        if (remaining.length > 0) onAddHighlights(remaining);
                        setAddedHighlightIndexes(result.highlights.map((_item, idx) => idx));
                      }}
                      className="text-[11px] font-medium text-[#C83E2B] hover:text-[#A12E1F] cursor-pointer whitespace-nowrap"
                    >
                      Add all
                    </button>
                  </div>
                  <ul className="space-y-1.5">
                    {result.highlights.map((item, idx) => {
                      const isAdded = addedHighlightIndexes.includes(idx);
                      return (
                        <li
                          key={`${item.text}-${idx}`}
                          className="flex items-start justify-between gap-2 px-2.5 py-2 rounded-lg bg-[#FAF9F7] border border-[#EFECE6] text-xs"
                        >
                          <div className="min-w-0">
                            <p className="text-[#141413] leading-snug">{item.text}</p>
                            {item.note && (
                              <p className="text-[11px] text-[#6B6B67] mt-0.5">{item.note}</p>
                            )}
                          </div>
                          <button
                            type="button"
                            disabled={isAdded}
                            onClick={() => handleAddSingleHighlight(item, idx)}
                            className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded border shrink-0 whitespace-nowrap ${
                              isAdded
                                ? 'border-[#DFDDD7] text-[#6B6B67] bg-white'
                                : 'border-[#D4D2CA] text-[#141413] bg-white hover:bg-[#EFECE6] cursor-pointer'
                            }`}
                          >
                            {isAdded ? (
                              <>
                                <Check className="w-3 h-3" aria-hidden="true" />
                                <span>Added</span>
                              </>
                            ) : (
                              <>
                                <Plus className="w-3 h-3" aria-hidden="true" />
                                <span>Add</span>
                              </>
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

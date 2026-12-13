import type {
  AssistDepth,
  AssistMode,
  ReviewAssistResult,
} from '../utils/aiAssistLogic';

export interface ReviewAssistClientPayload {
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
  userInstruction: string;
  mode: AssistMode;
  depth?: AssistDepth;
}

export async function requestReviewAssist(
  payload: ReviewAssistClientPayload,
  signal?: AbortSignal
): Promise<ReviewAssistResult> {
  const response = await fetch('/api/review-assist', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  });

  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const errMsg =
      data && typeof data === 'object' && 'error' in data && typeof data.error === 'string'
        ? data.error
        : `Assistant request failed (${response.status}).`;
    throw new Error(errMsg);
  }

  return data as ReviewAssistResult;
}

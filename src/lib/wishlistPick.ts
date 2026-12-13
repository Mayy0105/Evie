import type { AssistDepth } from '../utils/aiAssistLogic';
import type {
  WishlistPickCandidate,
  WishlistPickResponse,
  WishlistTasteRef,
} from '../utils/wishlistLogic';

export interface WishlistPickClientPayload {
  items: WishlistPickCandidate[];
  topReviews: WishlistTasteRef[];
  moodPrompt?: string;
  depth?: AssistDepth;
}

export async function requestWishlistPick(
  payload: WishlistPickClientPayload
): Promise<WishlistPickResponse> {
  const response = await fetch('/api/wishlist-pick', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const data = (await response.json().catch(() => ({}))) as
    | WishlistPickResponse
    | { error?: string };

  if (!response.ok) {
    const errMsg =
      'error' in data && typeof data.error === 'string'
        ? data.error
        : 'Unable to get a next-pick recommendation right now.';
    throw new Error(errMsg);
  }

  return data as WishlistPickResponse;
}

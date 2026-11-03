import { requestConversation, requestDealStep } from './chatService';
import type { ReviewInput } from '@/types/review';
const path = (id: string) => '/conversations/' + encodeURIComponent(id);
export const closeoutService = {
  confirm: (id: string, dealId: string, signal?: AbortSignal) =>
    requestDealStep(path(id) + '/deal/confirm', {
      method: 'POST',
      body: JSON.stringify({ dealId }),
      signal,
    }),
  review: (id: string, input: ReviewInput, signal?: AbortSignal) => {
    // The comment is optional; a blank one is left out rather than sent.
    const comment = input.comment.trim();
    return requestConversation(path(id) + '/reviews', {
      method: 'POST',
      body: JSON.stringify({
        dealId: input.dealId,
        rating: input.rating,
        ...(comment ? { comment } : {}),
      }),
      signal,
    });
  },
};

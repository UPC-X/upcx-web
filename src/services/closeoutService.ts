import { requestConversation } from './chatService';
import type { ReviewInput } from '@/types/review';
const path = (id: string) => '/conversations/' + encodeURIComponent(id);
export const closeoutService = {
  confirm: (id: string, signal?: AbortSignal) =>
    requestConversation(path(id) + '/deal/confirm', { method: 'POST', signal }),
  review: (id: string, input: ReviewInput, signal?: AbortSignal) =>
    requestConversation(path(id) + '/reviews', {
      method: 'POST',
      body: JSON.stringify({ rating: input.rating, comment: input.comment }),
      signal,
    }),
};

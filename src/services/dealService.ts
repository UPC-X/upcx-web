import { requestConversation } from './chatService';
import type { DealInput } from '@/types/deal';
const path = (id: string) => '/conversations/' + encodeURIComponent(id) + '/deal';
const post = (url: string, body: object, signal?: AbortSignal) =>
  requestConversation(url, { method: 'POST', body: JSON.stringify(body), signal });
// Every step names the deal the screen shows, so it never lands on another deal of the conversation.
export const dealService = {
  propose: (id: string, input: DealInput, signal?: AbortSignal) => post(path(id), input, signal),
  update: (id: string, dealId: string, input: DealInput, signal?: AbortSignal) =>
    requestConversation(path(id), {
      method: 'PUT',
      body: JSON.stringify({ ...input, dealId }),
      signal,
    }),
  /** revision is the version of the terms on screen; newer terms make the API answer deal.terms_changed. */
  accept: (id: string, dealId: string, revision: number, signal?: AbortSignal) =>
    post(path(id) + '/accept', { dealId, revision }, signal),
  cancel: (id: string, dealId: string, reason: string, signal?: AbortSignal) =>
    post(path(id) + '/cancel', reason ? { dealId, reason } : { dealId }, signal),
  noShow: (id: string, dealId: string, signal?: AbortSignal) =>
    post(path(id) + '/no-show', { dealId }, signal),
};

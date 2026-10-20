import { requestConversation } from './chatService';
import type { DealInput } from '@/types/deal';
const path = (id: string) => '/conversations/' + encodeURIComponent(id) + '/deal';
export const dealService = {
  propose: (id: string, input: DealInput, signal?: AbortSignal) =>
    requestConversation(path(id), { method: 'POST', body: JSON.stringify(input), signal }),
  update: (id: string, input: DealInput, signal?: AbortSignal) =>
    requestConversation(path(id), { method: 'PUT', body: JSON.stringify(input), signal }),
  accept: (id: string, signal?: AbortSignal) =>
    requestConversation(path(id) + '/accept', { method: 'POST', signal }),
  cancel: (id: string, signal?: AbortSignal) =>
    requestConversation(path(id) + '/cancel', { method: 'POST', signal }),
};

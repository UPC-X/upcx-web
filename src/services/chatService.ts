import { apiRequest, apiRequestPage } from './apiClient';
import { mapConversation, mapConversationSummary, mapMessage } from '@/mappers/chat';
import type { ApiConversationSummary, ApiConversationDetail, ApiMessage } from '@/types/chat';
export interface ConversationQuery {
  listing_id?: string;
  unread?: boolean;
}
const path = (id: string) => '/conversations/' + encodeURIComponent(id);
export async function requestConversation(path: string, init: RequestInit = {}) {
  return mapConversation(await apiRequest<ApiConversationDetail>(path, init));
}
export const chatService = {
  async conversations(limit = 30, offset = 0, signal?: AbortSignal) {
    return (await this.conversationsPage(limit, offset, signal)).items;
  },
  async conversationsPage(
    limit = 30,
    offset = 0,
    signal?: AbortSignal,
    query: ConversationQuery = {},
  ) {
    const params = new URLSearchParams({ limit: String(limit), offset: String(offset) });
    for (const [key, value] of Object.entries(query))
      if (value !== undefined && value !== '') params.set(key, String(value));
    const page = await apiRequestPage<ApiConversationSummary[]>('/conversations?' + params, {
      signal,
      cache: 'no-store',
    });
    return { items: page.data.map(mapConversationSummary), total: page.total };
  },
  async conversation(id: string, signal?: AbortSignal, includeMessages = true) {
    return requestConversation(path(id) + (includeMessages ? '' : '?include_messages=false'), {
      signal,
      cache: 'no-store',
    });
  },
  async messages(id: string, after?: string, signal?: AbortSignal) {
    const params = new URLSearchParams({ limit: '100' });
    if (after) params.set('after', after);
    return (
      await apiRequest<ApiMessage[]>(path(id) + '/messages?' + params, {
        signal,
        cache: 'no-store',
      })
    ).map(mapMessage);
  },
  async markRead(id: string) {
    await apiRequest(path(id) + '/read', { method: 'POST' });
  },
  async send(id: string, content: string, signal?: AbortSignal, clientId?: string) {
    return requestConversation(path(id) + '/messages', {
      method: 'POST',
      body: JSON.stringify({ content, ...(clientId ? { clientId } : {}) }),
      signal,
    });
  },
};

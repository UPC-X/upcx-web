import { apiRequest } from './apiClient';
import { mapConversation, mapConversationSummary } from '@/mappers/chat';
import type { ApiConversationSummary, ApiConversationDetail } from '@/types/chat';
export async function requestConversation(path: string, init: RequestInit = {}) {
  return mapConversation(await apiRequest<ApiConversationDetail>(path, init));
}
export const chatService = {
  async conversations(limit = 30, offset = 0, signal?: AbortSignal) {
    const rows = await apiRequest<ApiConversationSummary[]>(
      '/conversations?limit=' + limit + '&offset=' + offset,
      { signal },
    );
    return rows.map(mapConversationSummary);
  },
  async conversation(id: string, signal?: AbortSignal) {
    return mapConversation(
      await apiRequest<ApiConversationDetail>('/conversations/' + encodeURIComponent(id), {
        signal,
      }),
    );
  },
  async markRead(id: string) {
    await apiRequest('/conversations/' + encodeURIComponent(id) + '/read', { method: 'POST' });
  },
  async send(id: string, content: string, signal?: AbortSignal) {
    return mapConversation(
      await apiRequest<ApiConversationDetail>(
        '/conversations/' + encodeURIComponent(id) + '/messages',
        { method: 'POST', body: JSON.stringify({ content }), signal },
      ),
    );
  },
};

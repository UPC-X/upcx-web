import { apiRequest, apiRequestPage } from './apiClient';
import type { ActivitySummary, ApiNotification, Notification } from '@/types/notification';
export const notificationService = {
  async notifications(
    query: { limit?: number; offset?: number; unread?: boolean } = {},
    signal?: AbortSignal,
  ) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query))
      if (value !== undefined) params.set(key, String(value));
    const page = await apiRequestPage<ApiNotification[]>('/me/notifications?' + params, {
      signal,
      cache: 'no-store',
    });
    const items: Notification[] = page.data.map((row) => ({
      id: row.id,
      kind: row.kind,
      dealId: row.deal_id,
      conversationId: row.conversation_id,
      actorName: row.actor_name,
      listingTitle: row.listing_title,
      readAt: row.read_at,
      createdAt: row.created_at,
    }));
    return { items, total: page.total };
  },
  async markRead(ids?: string[]) {
    await apiRequest('/me/notifications/read', {
      method: 'POST',
      body: JSON.stringify(ids === undefined ? {} : { ids }),
    });
  },
  summary(signal?: AbortSignal) {
    return apiRequest<ActivitySummary>('/me/summary', { signal, cache: 'no-store' });
  },
};

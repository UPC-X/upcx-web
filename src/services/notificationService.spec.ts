import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { notificationService } from './notificationService';
import { resetRuntimeConfigForTests } from './apiClient';
import { notificationTarget } from '@/types/notification';
const fetcher = vi.fn();
const row = {
  id: 'notification',
  kind: 'payment_evidence_disputed',
  deal_id: 'deal',
  conversation_id: 'chat',
  actor_id: 'actor',
  actor_name: 'Estudiante ficticio',
  listing_title: 'Libro sintético',
  read_at: null,
  created_at: '2026-10-21T10:00:00Z',
};
const ok = (data: unknown) => ({ ok: true, json: async () => data });
beforeEach(() => {
  resetRuntimeConfigForTests();
  fetcher.mockReset().mockResolvedValueOnce(ok({ apiBase: 'http://localhost:8080' }));
  vi.stubGlobal('fetch', fetcher);
});
afterEach(() => {
  resetRuntimeConfigForTests();
  vi.unstubAllGlobals();
});
describe('notification API', () => {
  it('maps notifications, reads exact totals and opens an earlier receipt notice on the closeout of its deal', async () => {
    fetcher.mockResolvedValueOnce({
      ...ok([row]),
      headers: new Headers({ 'X-Total-Count': '54' }),
    });
    const page = await notificationService.notifications({ limit: 30, offset: 30, unread: true });
    expect(fetcher.mock.calls[1]![0]).toBe(
      'http://localhost:8080/api/me/notifications?limit=30&offset=30&unread=true',
    );
    expect(page.total).toBe(54);
    expect(page.items[0]).toMatchObject({
      dealId: 'deal',
      readAt: null,
      actorName: 'Estudiante ficticio',
    });
    expect(notificationTarget(page.items[0]!)).toEqual({
      name: 'conversation-closeout',
      params: { id: 'chat' },
      query: { acuerdo: 'deal' },
    });
  });
  it('marks selected ids or all notifications explicitly', async () => {
    fetcher.mockResolvedValue(ok({ message: 'read' }));
    await notificationService.markRead(['one']);
    await notificationService.markRead();
    expect(JSON.parse(fetcher.mock.calls[1]![1].body)).toEqual({ ids: ['one'] });
    expect(JSON.parse(fetcher.mock.calls[2]![1].body)).toEqual({});
    expect(fetcher.mock.calls[1]![1].method).toBe('POST');
  });
});

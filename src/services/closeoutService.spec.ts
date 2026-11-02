import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { closeoutService as service } from './closeoutService';
import { ApiError, onUnauthorized, resetRuntimeConfigForTests } from './apiClient';
const fetcher = vi.fn();
const deal = {
  id: 'deal',
  conversation_id: 'chat',
  price: 18,
  campus: 'Villa',
  meeting_point: 'Biblioteca',
  meeting_at: '2099-01-01T10:00:00Z',
  buyer_accepted: true,
  seller_accepted: true,
  buyer_confirmed: true,
  seller_confirmed: false,
  status: 'agreed',
  revision: 1,
  created_at: '2026-10-08T12:00:00Z',
  updated_at: '2026-10-08T12:00:00Z',
  holds_reservation: true,
  events: [],
  reviews: [],
};
const detail = {
  id: 'chat',
  listing_id: 'listing',
  buyer_id: 'buyer',
  seller_id: 'seller',
  buyer_name: 'Bruno',
  seller_name: 'Ana',
  title: 'Libro',
  campus: 'Villa',
  price: 20,
  listing_status: 'reserved',
  continuous: false,
  created_at: '2026-10-08T12:00:00Z',
  last_activity_at: '2026-10-08T12:00:00Z',
  messages: [],
  reviews: [],
  deal,
  deal_history: [deal],
};
const ok = (json: unknown) => ({ ok: true, json: async () => json });
beforeEach(() => {
  resetRuntimeConfigForTests();
  fetcher.mockReset().mockResolvedValueOnce(ok({ apiBase: 'http://localhost:8080' }));
  vi.stubGlobal('fetch', fetcher);
});
afterEach(() => {
  onUnauthorized(() => {});
  vi.unstubAllGlobals();
  resetRuntimeConfigForTests();
});
describe('closeout endpoints', () => {
  it('maps both real confirmation flags without inventing completion; confirm names its deal', async () => {
    fetcher.mockResolvedValueOnce(ok(detail));
    const controller = new AbortController();
    const signal = controller.signal;
    const row = await service.confirm('chat/id', 'deal', signal);
    expect(row.deal).toMatchObject({
      buyerConfirmed: true,
      sellerConfirmed: false,
      status: 'agreed',
    });
    expect(row.reviews).toEqual([]);
    const [url, init] = fetcher.mock.calls[1]!;
    expect(url).toBe('http://localhost:8080/api/conversations/chat%2Fid/deal/confirm');
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body)).toEqual({ dealId: 'deal' });
    expect(init.signal.aborted).toBe(false);
    controller.abort();
    expect(init.signal.aborted).toBe(true);
    expect(init.credentials).toBe('include');
    expect(new Headers(init.headers).get('X-UPCX-Client')).toBe('web');
  });
  it('sends the deal, the rating and a trimmed comment, and maps the persisted review of that deal', async () => {
    const review = {
      id: 'review',
      deal_id: 'deal',
      reviewer_id: 'buyer',
      rating: 5,
      comment: 'Excelente experiencia.',
      created_at: detail.created_at,
    };
    const completed = { ...deal, status: 'completed', seller_confirmed: true, reviews: [review] };
    fetcher.mockResolvedValueOnce(
      ok({ ...detail, deal: completed, deal_history: [completed], reviews: [review] }),
    );
    const row = await service.review('chat', {
      dealId: 'deal',
      rating: 5,
      comment: ' ' + review.comment + ' ',
      unsupported: 'never serialize',
    } as { dealId: string; rating: number; comment: string });
    const mapped = {
      id: 'review',
      dealId: 'deal',
      reviewerId: 'buyer',
      rating: 5,
      comment: review.comment,
      createdAt: review.created_at,
    };
    expect(row.reviews).toEqual([mapped]);
    expect(row.dealHistory[0]!.reviews).toEqual([mapped]);
    const [url, init] = fetcher.mock.calls[1]!;
    expect(url).toBe('http://localhost:8080/api/conversations/chat/reviews');
    expect(JSON.parse(init.body)).toEqual({ dealId: 'deal', rating: 5, comment: review.comment });
    expect(new Headers(init.headers).get('Content-Type')).toBe('application/json');
    expect(new Headers(init.headers).get('X-UPCX-Client')).toBe('web');
    expect(init.credentials).toBe('include');
  });
  it('leaves a blank comment out and maps a star-only review', async () => {
    const review = {
      id: 'review',
      deal_id: 'old',
      reviewer_id: 'buyer',
      rating: 4,
      comment: null,
      created_at: detail.created_at,
    };
    const old = { ...deal, id: 'old', status: 'completed', reviews: [review] };
    fetcher.mockResolvedValueOnce(ok({ ...detail, deal_history: [deal, old] }));
    const row = await service.review('chat', { dealId: 'old', rating: 4, comment: '   ' });
    expect(JSON.parse(fetcher.mock.calls[1]![1].body)).toEqual({ dealId: 'old', rating: 4 });
    expect(row.dealHistory[1]!.reviews[0]!.comment).toBeNull();
  });
  it.each([400, 401, 403, 404, 409])(
    'preserves status %s and existing expired-session handling',
    async (status) => {
      const expired = vi.fn();
      onUnauthorized(expired);
      fetcher.mockResolvedValueOnce({
        ok: false,
        status,
        json: async () => ({ message: 'Rejected', code: 'review.duplicate' }),
      });
      await expect(
        service.review('chat', { dealId: 'deal', rating: 5, comment: 'Gracias' }),
      ).rejects.toEqual(new ApiError('Rejected', status, 'review.duplicate'));
      expect(expired).toHaveBeenCalledTimes(status === 401 ? 1 : 0);
    },
  );
});

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { closeoutService as service } from './closeoutService';
import { ApiError, onUnauthorized, resetRuntimeConfigForTests } from './apiClient';
const fetcher = vi.fn();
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
  created_at: '2026-10-08T12:00:00Z',
  last_activity_at: '2026-10-08T12:00:00Z',
  messages: [],
  reviews: [],
  deal: {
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
  },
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
  it('maps both real confirmation flags without inventing completion; confirm has no body', async () => {
    fetcher.mockResolvedValueOnce(ok(detail));
    const signal = new AbortController().signal;
    const row = await service.confirm('chat/id', signal);
    expect(row.deal).toMatchObject({
      buyerConfirmed: true,
      sellerConfirmed: false,
      status: 'agreed',
    });
    expect(row.reviews).toEqual([]);
    const [url, init] = fetcher.mock.calls[1]!;
    expect(url).toBe('http://localhost:8080/api/conversations/chat%2Fid/deal/confirm');
    expect(init.method).toBe('POST');
    expect(init.body).toBeUndefined();
    expect(init.signal).toBe(signal);
    expect(init.credentials).toBe('include');
    expect(new Headers(init.headers).get('X-UPCX-Client')).toBe('web');
  });
  it('serializes exactly rating/comment and maps persisted reviews from the server', async () => {
    const review = {
      id: 'review',
      deal_id: 'deal',
      reviewer_id: 'buyer',
      rating: 5,
      comment: 'Excelente experiencia.',
      created_at: detail.created_at,
    };
    fetcher.mockResolvedValueOnce(
      ok({
        ...detail,
        deal: { ...detail.deal, status: 'completed', seller_confirmed: true },
        reviews: [review],
      }),
    );
    const row = await service.review('chat', {
      rating: 5,
      comment: review.comment,
      unsupported: 'never serialize',
    } as { rating: number; comment: string });
    expect(row.reviews).toEqual([
      {
        id: 'review',
        dealId: 'deal',
        reviewerId: 'buyer',
        rating: 5,
        comment: review.comment,
        createdAt: review.created_at,
      },
    ]);
    const [url, init] = fetcher.mock.calls[1]!;
    expect(url).toBe('http://localhost:8080/api/conversations/chat/reviews');
    expect(JSON.parse(init.body)).toEqual({ rating: 5, comment: review.comment });
    expect(new Headers(init.headers).get('Content-Type')).toBe('application/json');
    expect(new Headers(init.headers).get('X-UPCX-Client')).toBe('web');
    expect(init.credentials).toBe('include');
  });
  it.each([400, 401, 403, 404, 409])(
    'preserves status %s and existing expired-session handling',
    async (status) => {
      const expired = vi.fn();
      onUnauthorized(expired);
      fetcher.mockResolvedValueOnce({
        ok: false,
        status,
        json: async () => ({ message: 'Rejected' }),
      });
      await expect(service.review('chat', { rating: 5, comment: 'Gracias' })).rejects.toEqual(
        new ApiError('Rejected', status),
      );
      expect(expired).toHaveBeenCalledTimes(status === 401 ? 1 : 0);
    },
  );
});

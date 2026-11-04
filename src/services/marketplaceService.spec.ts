import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cachedListing, marketplaceService, pendingConversation } from './marketplaceService';
import { onListingsChanged } from './listingChanges';
import { currentStudent } from './authService';
import { onUnauthorized, resetRuntimeConfigForTests, apiRequest } from './apiClient';
const fetcher = vi.fn();
const row = {
  id: 'listing',
  seller_id: 'seller',
  seller_name: 'Seller',
  title: 'Libro',
  description: 'Descripción',
  price: 12.5,
  campus: 'Villa',
  category: 'Libros',
  condition: 'Usado',
  image_id: 'image',
  status: 'sold',
  created_at: '2026-10-07T12:00:00Z',
  reserved_deal_id: null,
};
const ok = (data: unknown) => ({ ok: true, json: async () => data });
beforeEach(() => {
  resetRuntimeConfigForTests();
  fetcher.mockReset().mockResolvedValueOnce(ok({ apiBase: 'https://api.example.test/' }));
  vi.stubGlobal('fetch', fetcher);
  pendingConversation.value = null;
});
afterEach(() => {
  onUnauthorized(() => {});
  resetRuntimeConfigForTests();
  vi.unstubAllGlobals();
});
describe('real marketplace contract', () => {
  it('reads favorite state in listing payloads and paginates own listings by server status and total', async () => {
    fetcher
      .mockResolvedValueOnce(ok({ ...row, is_favorite: true }))
      .mockResolvedValueOnce({ ...ok([row]), headers: new Headers({ 'X-Total-Count': '37' }) });
    expect((await marketplaceService.listing('listing')).saved).toBe(true);
    const result = await marketplaceService.ownListingsPage({
      status: 'paused',
      limit: 20,
      offset: 20,
    });
    expect(result.total).toBe(37);
    expect(fetcher.mock.calls[2]![0]).toContain('/me/listings?status=paused&limit=20&offset=20');
  });

  it('maps snake_case and only sends supported filters and pagination', async () => {
    fetcher.mockResolvedValueOnce(ok([row]));
    const items = await marketplaceService.listings({
      q: 'libro',
      campus: 'Villa',
      category: 'Libros',
      limit: 24,
      offset: 48,
    });
    const url = new URL(fetcher.mock.calls[1]![0]);
    expect([...url.searchParams.keys()]).toEqual(['q', 'campus', 'category', 'limit', 'offset']);
    expect(items[0]).toMatchObject({
      sellerId: 'seller',
      imageId: 'image',
      category: 'books',
      condition: 'used',
      price: 12.5,
      status: 'sold',
      image: { src: 'https://api.example.test/api/images/image?variant=thumb' },
    });
  });
  it('loads saved listings from API and uses PUT/DELETE for favorites', async () => {
    fetcher.mockResolvedValue(ok([row]));
    expect((await marketplaceService.favorites({ limit: 24, offset: 0 }))[0]?.saved).toBe(true);
    await marketplaceService.setFavorite('listing', false);
    await marketplaceService.setFavorite('listing', true);
    expect(fetcher.mock.calls.slice(2).map((call) => call[1].method)).toEqual(['DELETE', 'PUT']);
  });
  it('uploads one file without JSON Content-Type and publishes camelCase JSON', async () => {
    fetcher
      .mockResolvedValueOnce(ok({ id: 'uploaded', url: '/api/images/uploaded' }))
      .mockResolvedValueOnce(ok(row));
    const file = new File(['image'], 'image.png', { type: 'image/png' });
    const imageId = await marketplaceService.uploadImage(file);
    const upload = fetcher.mock.calls[1]![1] as RequestInit;
    expect((upload.body as FormData).get('file')).toEqual(file);
    expect(new Headers(upload.headers).has('Content-Type')).toBe(false);
    const input = {
      title: 'Libro',
      description: 'Descripción',
      price: 12.5,
      campus: 'Villa' as const,
      category: 'Libros' as const,
      condition: 'Usado' as const,
      type: 'product' as const,
      continuous: false,
      imageIds: [imageId],
    };
    await marketplaceService.publish(input);
    expect(JSON.parse(fetcher.mock.calls[2]![1].body)).toEqual(input);
    for (const call of fetcher.mock.calls.slice(1)) {
      expect(call[1].credentials).toBe('include');
      expect(new Headers(call[1].headers).get('X-UPCX-Client')).toBe('web');
    }
  });
  it('sends catalog filters as query parameters and reads X-Total-Count', async () => {
    fetcher.mockResolvedValueOnce({
      ok: true,
      json: async () => [row],
      headers: new Headers({ 'X-Total-Count': '42' }),
    });
    const page = await marketplaceService.listingsPage({
      q: 'libro',
      campus: 'Villa',
      category: 'Libros',
      type: 'product',
      condition: 'Como nuevo',
      min_price: 0,
      max_price: 80,
      sort: 'price_desc',
      limit: 24,
      offset: 0,
    });
    const url = new URL(fetcher.mock.calls[1]![0] as string);
    expect(url.pathname).toBe('/api/listings');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      q: 'libro',
      campus: 'Villa',
      category: 'Libros',
      type: 'product',
      condition: 'Como nuevo',
      min_price: '0',
      max_price: '80',
      sort: 'price_desc',
      limit: '24',
      offset: '0',
    });
    expect(page.total).toBe(42);
    expect(page.items[0]!.id).toBe('listing');
  });
  it('reports no total when the server does not send X-Total-Count', async () => {
    fetcher.mockResolvedValueOnce(ok([row]));
    expect((await marketplaceService.listingsPage({ limit: 24, offset: 0 })).total).toBeNull();
  });
  it('changes listing status with a PUT to the status path', async () => {
    fetcher.mockResolvedValueOnce(ok(row));
    await marketplaceService.setStatus('listing', 'paused');
    const call = fetcher.mock.calls[1]!;
    expect(call[0]).toBe('https://api.example.test/api/listings/listing/status');
    expect(call[1].method).toBe('PUT');
    expect(JSON.parse(call[1].body)).toEqual({ status: 'paused' });
  });
  it('uses full PUT payload to edit and DELETE to withdraw', async () => {
    fetcher.mockResolvedValue(ok(row));
    const input = {
      title: 'Libro',
      description: 'Edited',
      price: 12,
      campus: 'Villa' as const,
      category: 'Libros' as const,
      condition: 'Usado' as const,
      type: 'product' as const,
      continuous: false,
      imageIds: ['image'],
    };
    await marketplaceService.update('listing', input);
    await marketplaceService.withdraw('listing');
    expect(fetcher.mock.calls[1]![1].method).toBe('PUT');
    expect(JSON.parse(fetcher.mock.calls[1]![1].body)).toEqual(input);
    expect(fetcher.mock.calls[2]![1].method).toBe('DELETE');
  });
  it('maps real reviews without inventing delivery counts', async () => {
    fetcher.mockResolvedValueOnce(
      ok({
        id: 'seller',
        name: 'Seller',
        rating: 4.5,
        review_count: 1,
        reviews: [
          { id: 'review', reviewer_name: 'Buyer', rating: 5, comment: 'Great', created_at: 'date' },
        ],
      }),
    );
    expect(await marketplaceService.student('seller')).toMatchObject({
      reviewCount: 1,
      rating: 4.5,
      reviews: [{ reviewerName: 'Buyer', createdAt: 'date' }],
    });
  });
  it('keeps the actual contact conversation target in memory', async () => {
    fetcher.mockResolvedValueOnce(ok({ id: 'conversation', listing_id: 'listing' }));
    expect(await marketplaceService.contact('listing')).toEqual({
      id: 'conversation',
      listingId: 'listing',
      path: '/conversaciones/conversation',
    });
    expect(fetcher.mock.calls[1]![0]).toContain('/listings/listing/contact');
  });
  it('loads completed history by role with page parameters and maps each deal', async () => {
    fetcher.mockResolvedValueOnce(
      ok([
        {
          deal_id: 'deal',
          conversation_id: 'conversation',
          listing_id: 'listing',
          title: 'Libro',
          price: 12.5,
          campus: 'Villa',
          meeting_at: '2026-10-07T12:00:00Z',
          counterpart_name: 'Buyer',
          reviewed: false,
        },
      ]),
    );
    const rows = await marketplaceService.history('selling', { limit: 20, offset: 40 });
    const url = new URL(fetcher.mock.calls[1]![0] as string);
    expect(url.pathname).toBe('/api/me/history');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      role: 'selling',
      limit: '20',
      offset: '40',
    });
    expect(rows).toEqual([
      {
        id: 'deal',
        conversationId: 'conversation',
        listingId: 'listing',
        title: 'Libro',
        price: 12.5,
        campus: 'Villa',
        meetingAt: '2026-10-07T12:00:00Z',
        counterpartName: 'Buyer',
        reviewed: false,
      },
    ]);
  });
  it('maps sales and the full rating distribution from the public profile', async () => {
    fetcher.mockResolvedValueOnce(
      ok({
        id: 'seller',
        name: 'Seller',
        rating: 4,
        review_count: 4,
        sales_count: 3,
        active_listings_count: 7,
        rating_breakdown: { '1': 0, '2': 0, '3': 1, '4': 1, '5': 2 },
        reviews: [],
      }),
    );
    expect(await marketplaceService.student('seller')).toMatchObject({
      salesCount: 3,
      activeListingsCount: 7,
      ratingBreakdown: { 1: 0, 2: 0, 3: 1, 4: 1, 5: 2 },
    });
  });
  it('defaults sales and rating distribution when the server omits them', async () => {
    fetcher.mockResolvedValueOnce(
      ok({ id: 'seller', name: 'Seller', rating: 0, review_count: 0, reviews: [] }),
    );
    expect(await marketplaceService.student('seller')).toMatchObject({
      salesCount: 0,
      ratingBreakdown: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
    });
  });
  it('keeps the review flag only when the payload includes it and posts a report', async () => {
    fetcher
      .mockResolvedValueOnce(ok({ ...row, under_review: true }))
      .mockResolvedValueOnce(ok({ ...row }))
      .mockResolvedValueOnce(ok({ id: 'report-1', status: 'open' }));
    expect((await marketplaceService.listing('listing')).underReview).toBe(true);
    expect((await marketplaceService.listing('listing')).underReview).toBeUndefined();
    await marketplaceService.report('listing', 'misleading', '  detalle sintético  ');
    expect(fetcher).toHaveBeenLastCalledWith(
      'https://api.example.test/api/listings/listing/reports',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ reason: 'misleading', detail: 'detalle sintético' }),
      }),
    );
  });
  it('notifies session expiry on a protected API 401', async () => {
    const expired = vi.fn();
    onUnauthorized(expired);
    fetcher.mockResolvedValueOnce({
      ok: false,
      status: 401,
      json: async () => ({ message: 'Expired' }),
    });
    await expect(apiRequest('/listings')).rejects.toThrow('Expired');
    expect(expired).toHaveBeenCalledTimes(1);
  });
  describe('changes made by the student', () => {
    const input = {
      title: 'Libro',
      description: 'Edited',
      price: 12,
      campus: 'Villa' as const,
      category: 'Libros' as const,
      condition: 'Usado' as const,
      type: 'product' as const,
      continuous: false,
      imageIds: ['image'],
    };
    const changes = vi.fn<() => void>();
    let stop: () => void;
    beforeEach(() => {
      changes.mockReset();
      const listener = onListingsChanged(changes);
      stop = () => void listener();
      currentStudent.value = { id: 'student' } as never;
    });
    afterEach(() => {
      stop();
      currentStudent.value = null;
    });
    it('announces each one so remembered lists are read again', async () => {
      fetcher.mockResolvedValue(ok(row));
      await marketplaceService.publish(input);
      await marketplaceService.update('listing', input);
      await marketplaceService.setStatus('listing', 'paused');
      await marketplaceService.withdraw('listing');
      await marketplaceService.setFavorite('listing', true);
      expect(changes).toHaveBeenCalledTimes(5);
    });
    it('announces nothing the API refused', async () => {
      fetcher.mockResolvedValue({
        ok: false,
        status: 400,
        statusText: 'Bad Request',
        json: async () => ({ message: 'Refused' }),
      });
      await expect(marketplaceService.withdraw('listing')).rejects.toThrow();
      await expect(marketplaceService.setFavorite('listing', true)).rejects.toThrow();
      expect(changes).not.toHaveBeenCalled();
    });
    it('replaces the remembered copy with what the API answered', async () => {
      fetcher.mockResolvedValueOnce(ok({ ...row, title: 'Before' }));
      await marketplaceService.listing('listing');
      expect(cachedListing('listing')?.title).toBe('Before');
      fetcher.mockResolvedValueOnce(ok({ ...row, title: 'After' }));
      await marketplaceService.update('listing', input);
      expect(cachedListing('listing')?.title).toBe('After');
      fetcher.mockResolvedValueOnce(ok(undefined));
      await marketplaceService.setFavorite('listing', true);
      expect(cachedListing('listing')?.saved).toBe(true);
    });
  });
});

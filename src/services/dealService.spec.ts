import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { dealService } from './dealService';
import { ApiError, onUnauthorized, resetRuntimeConfigForTests } from './apiClient';
const fetcher = vi.fn();
const record = {
  id: 'deal',
  conversation_id: 'chat',
  price: 12.5,
  campus: 'Villa',
  meeting_point: 'Biblioteca',
  meeting_at: '2099-12-01T15:30:00Z',
  buyer_accepted: true,
  seller_accepted: false,
  buyer_confirmed: false,
  seller_confirmed: false,
  status: 'proposed',
};
const detail = {
  id: 'chat',
  listing_id: 'listing',
  buyer_id: 'buyer',
  seller_id: 'seller',
  seller_name: 'Ana',
  buyer_name: 'Bruno',
  title: 'Libro',
  price: 20,
  campus: 'Villa',
  listing_status: 'available',
  messages: [],
  deal: record,
};
const ok = (json: unknown) => ({ ok: true, json: async () => json });
beforeEach(() => {
  resetRuntimeConfigForTests();
  fetcher.mockReset().mockResolvedValueOnce(ok({ apiBase: 'http://localhost:8080' }));
  vi.stubGlobal('fetch', fetcher);
});
afterEach(() => {
  onUnauthorized(() => {});
  resetRuntimeConfigForTests();
  vi.unstubAllGlobals();
});
describe('real deal contract', () => {
  it('maps the nullable agreement and serializes exactly the supported proposal fields', async () => {
    const input = {
      price: 12.5,
      campus: 'Villa' as const,
      meetingPoint: 'Biblioteca',
      meetingAt: record.meeting_at,
    };
    fetcher.mockResolvedValueOnce(ok(detail));
    const row = await dealService.propose('chat/id', input);
    expect(row.deal).toEqual({
      id: 'deal',
      conversationId: 'chat',
      price: 12.5,
      campus: 'Villa',
      meetingPoint: 'Biblioteca',
      meetingAt: record.meeting_at,
      buyerConfirmed: false,
      sellerConfirmed: false,
      buyerAccepted: true,
      sellerAccepted: false,
      status: 'proposed',
    });
    expect(fetcher.mock.calls[1]![0]).toBe(
      'http://localhost:8080/api/conversations/chat%2Fid/deal',
    );
    expect(JSON.parse(fetcher.mock.calls[1]![1].body)).toEqual(input);
  });
  it('uses real accept/cancel endpoints with cookie credentials, mutation header and cancellation signal', async () => {
    fetcher.mockResolvedValue(
      ok({
        ...detail,
        deal: { ...record, status: 'agreed', seller_accepted: true },
        listing_status: 'reserved',
      }),
    );
    const control = new AbortController();
    const row = await dealService.accept('chat', control.signal);
    expect(row.listingStatus).toBe('reserved');
    expect(row.deal?.status).toBe('agreed');
    await dealService.cancel('chat', control.signal);
    expect(fetcher.mock.calls.slice(1).map((call) => call[0])).toEqual([
      'http://localhost:8080/api/conversations/chat/deal/accept',
      'http://localhost:8080/api/conversations/chat/deal/cancel',
    ]);
    for (const [, init] of fetcher.mock.calls.slice(1)) {
      expect(init.method).toBe('POST');
      expect(init.credentials).toBe('include');
      expect(init.signal).toBe(control.signal);
      expect(new Headers(init.headers).get('X-UPCX-Client')).toBe('web');
      expect(init.body).toBeUndefined();
    }
  });
  it.each([400, 401, 403, 404, 409])(
    'preserves API status %s for action handling',
    async (status) => {
      fetcher.mockResolvedValueOnce({
        ok: false,
        status,
        json: async () => ({ message: 'Rejected' }),
      });
      await expect(dealService.accept('chat')).rejects.toEqual(new ApiError('Rejected', status));
    },
  );
  it('reschedules with a PUT to the same deal path', async () => {
    fetcher.mockResolvedValueOnce(ok(detail));
    const input = {
      price: 15,
      campus: 'Villa' as const,
      meetingPoint: 'Biblioteca',
      meetingAt: '2099-12-01T15:30:00.000Z',
    };
    await dealService.update('chat', input);
    const [url, init] = fetcher.mock.calls[1]!;
    expect(url).toMatch(/\/api\/conversations\/chat\/deal$/);
    expect(init.method).toBe('PUT');
    expect(JSON.parse(init.body)).toEqual(input);
  });
});

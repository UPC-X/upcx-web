import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { dealService } from './dealService';
import { ApiError, onUnauthorized, resetRuntimeConfigForTests } from './apiClient';
import { onListingsChanged } from './listingChanges';
import { closeoutService } from './closeoutService';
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
  revision: 2,
  created_at: '2026-10-08T10:00:00Z',
  updated_at: '2026-10-08T11:00:00Z',
  holds_reservation: false,
  events: [
    {
      id: 'event',
      deal_id: 'deal',
      actor_id: 'buyer',
      type: 'proposed',
      reason: null,
      created_at: '2026-10-08T10:00:00Z',
    },
  ],
  reviews: [],
};
const closed = {
  ...record,
  id: 'old',
  status: 'cancelled',
  revision: 1,
  events: [
    {
      id: 'cancel',
      deal_id: 'old',
      actor_id: 'seller',
      type: 'cancelled',
      reason: 'No podré ir',
      created_at: '2026-10-07T10:00:00Z',
    },
  ],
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
  continuous: false,
  messages: [],
  deal: record,
  deal_history: [record, closed],
  reviews: [],
};
const ok = (json: unknown) => ({ ok: true, json: async () => json });
const base = 'http://localhost:8080/api/conversations/chat/deal';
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
  it('maps the latest agreement with its steps and the history, and sends exactly the proposal fields', async () => {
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
      revision: 2,
      // A proposal nobody accepted yet has no agreement date.
      agreedAt: null,
      createdAt: record.created_at,
      updatedAt: record.updated_at,
      holdsReservation: false,
      events: [
        {
          id: 'event',
          dealId: 'deal',
          actorId: 'buyer',
          type: 'proposed',
          reason: null,
          createdAt: record.created_at,
        },
      ],
      reviews: [],
    });
    expect(row.continuous).toBe(false);
    expect(row.dealHistory.map((deal) => [deal.id, deal.status])).toEqual([
      ['deal', 'proposed'],
      ['old', 'cancelled'],
    ]);
    expect(row.dealHistory[1]!.events[0]!.reason).toBe('No podré ir');
    expect(fetcher.mock.calls[1]![0]).toBe(
      'http://localhost:8080/api/conversations/chat%2Fid/deal',
    );
    expect(JSON.parse(fetcher.mock.calls[1]![1].body)).toEqual(input);
  });
  it('names the deal on every step, with the shown revision on accept and an optional reason on cancel', async () => {
    fetcher.mockResolvedValue(
      ok({
        ...detail,
        deal: { ...record, status: 'agreed', seller_accepted: true, holds_reservation: true },
        listing_status: 'reserved',
      }),
    );
    const control = new AbortController();
    const row = await dealService.accept('chat', 'deal', 2, control.signal);
    expect(row.listingStatus).toBe('reserved');
    expect(row.deal?.holdsReservation).toBe(true);
    await dealService.cancel('chat', 'deal', 'No podré ir', control.signal);
    await dealService.cancel('chat', 'deal', '', control.signal);
    await dealService.noShow('chat', 'deal', control.signal);
    const calls = fetcher.mock.calls.slice(1);
    expect(calls.map(([url, init]) => [url, JSON.parse(init.body)])).toEqual([
      [base + '/accept', { dealId: 'deal', revision: 2 }],
      [base + '/cancel', { dealId: 'deal', reason: 'No podré ir' }],
      [base + '/cancel', { dealId: 'deal' }],
      [base + '/no-show', { dealId: 'deal' }],
    ]);
    expect(calls.every(([, init]) => !init.signal.aborted)).toBe(true);
    control.abort();
    for (const [, init] of calls) {
      expect(init.method).toBe('POST');
      expect(init.credentials).toBe('include');
      expect(init.signal.aborted).toBe(true);
      expect(new Headers(init.headers).get('X-UPCX-Client')).toBe('web');
      expect(new Headers(init.headers).get('Content-Type')).toBe('application/json');
    }
  });
  it.each([400, 401, 403, 404, 409])(
    'preserves API status %s and its error code for action handling',
    async (status) => {
      fetcher.mockResolvedValueOnce({
        ok: false,
        status,
        json: async () => ({ message: 'Rejected', code: 'deal.terms_changed' }),
      });
      const error = await dealService.accept('chat', 'deal', 1).catch((cause: unknown) => cause);
      expect(error).toEqual(new ApiError('Rejected', status, 'deal.terms_changed'));
      expect((error as ApiError).code).toBe('deal.terms_changed');
    },
  );
  it('reschedules the named deal with a PUT to the same deal path', async () => {
    fetcher.mockResolvedValueOnce(ok(detail));
    const input = {
      price: 15,
      campus: 'Villa' as const,
      meetingPoint: 'Biblioteca',
      meetingAt: '2099-12-01T15:30:00.000Z',
    };
    await dealService.update('chat', 'deal', input);
    const [url, init] = fetcher.mock.calls[1]!;
    expect(url).toBe(base);
    expect(init.method).toBe('PUT');
    expect(JSON.parse(init.body)).toEqual({ ...input, dealId: 'deal' });
  });
  it('keeps the missing actor of the step the system took when a deal expired', async () => {
    const expired = {
      ...record,
      id: 'expired',
      status: 'cancelled',
      events: [
        {
          id: 'expiry',
          deal_id: 'expired',
          actor_id: null,
          type: 'expired',
          reason: null,
          created_at: '2026-10-15T15:30:00Z',
        },
      ],
    };
    fetcher.mockResolvedValueOnce(
      ok({ ...detail, deal: expired, deal_history: [expired, closed] }),
    );
    const row = await dealService.cancel('chat', 'expired', '');
    expect(row.deal?.status).toBe('cancelled');
    expect(row.deal?.events).toEqual([
      {
        id: 'expiry',
        dealId: 'expired',
        actorId: null,
        type: 'expired',
        reason: null,
        createdAt: '2026-10-15T15:30:00Z',
      },
    ]);
  });
  it('tells the remembered lists that a step may have changed the listing', async () => {
    const changes = vi.fn<() => void>();
    const stop = onListingsChanged(changes);
    fetcher.mockResolvedValueOnce(ok(detail)).mockResolvedValueOnce(ok(detail));
    await dealService.accept('chat', 'deal', 1);
    await closeoutService.confirm('chat', 'deal');
    stop();
    expect(changes).toHaveBeenCalledTimes(2);
  });
});

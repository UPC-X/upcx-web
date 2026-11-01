import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { paymentEvidenceService as service } from './paymentEvidenceService';
import { ApiError, onUnauthorized, resetRuntimeConfigForTests } from './apiClient';
const fetcher = vi.fn();
const row = {
  id: 'receipt',
  conversation_id: 'chat',
  deal_id: 'deal',
  author_id: 'buyer',
  image_id: 'private-image',
  image_url: 'https://untrusted.test/image',
  created_at: '2026-10-08T12:00:00Z',
  method: 'yape',
  amount: 40,
  reference: '4821',
  status: 'sent',
  reviewed_by: null,
  reviewed_at: null,
  note: null,
  replaces_id: null,
  replaced_by: null,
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
describe('payment evidence contract and privacy', () => {
  it('lists the declared details and uploads the named deal, the declared fields and the file', async () => {
    fetcher.mockResolvedValueOnce(ok([row])).mockResolvedValueOnce(ok(row));
    const rows = await service.list('chat/id');
    expect(rows[0]).toEqual({
      id: 'receipt',
      conversationId: 'chat',
      dealId: 'deal',
      authorId: 'buyer',
      createdAt: row.created_at,
      method: 'yape',
      amount: 40,
      reference: '4821',
      status: 'sent',
      reviewedBy: null,
      reviewedAt: null,
      note: null,
      replacesId: null,
      replacedBy: null,
    });
    const file = new File(['synthetic'], 'receipt.png', { type: 'image/png' });
    const controller = new AbortController();
    await service.upload(
      'chat/id',
      file,
      { dealId: 'deal', replacesId: 'old', method: 'plin', amount: '40.50', reference: 'A1' },
      controller.signal,
    );
    const [url, init] = fetcher.mock.calls[2]!;
    expect(url).toBe('http://localhost:8080/api/conversations/chat%2Fid/payment-evidences');
    expect(init.method).toBe('POST');
    expect(init.credentials).toBe('include');
    expect(init.cache).toBe('no-store');
    expect(init.signal.aborted).toBe(false);
    controller.abort();
    expect(init.signal.aborted).toBe(true);
    expect(new Headers(init.headers).get('X-UPCX-Client')).toBe('web');
    expect(new Headers(init.headers).has('Content-Type')).toBe(false);
    expect([...init.body.keys()]).toEqual([
      'dealId',
      'replacesId',
      'method',
      'amount',
      'reference',
      'file',
    ]);
    expect(init.body.get('amount')).toBe('40.50');
    expect(init.body.get('file')).toBe(file);
  });
  it('sends only the deal and the file when nothing is declared', async () => {
    fetcher.mockResolvedValueOnce(ok(row));
    await service.upload('chat', new File(['x'], 'x.png'), { dealId: 'deal' });
    expect([...fetcher.mock.calls[1]![1].body.keys()]).toEqual(['dealId', 'file']);
  });
  it('answers a receipt as received or disputed, with an optional note', async () => {
    fetcher
      .mockResolvedValueOnce(ok({ ...row, status: 'received', reviewed_by: 'seller' }))
      .mockResolvedValueOnce(ok({ ...row, status: 'disputed', note: 'No llegó' }))
      .mockResolvedValueOnce(ok({ ...row, status: 'disputed' }));
    expect((await service.received('receipt/id')).status).toBe('received');
    expect((await service.disputed('receipt', 'No llegó')).note).toBe('No llegó');
    await service.disputed('receipt', '');
    const calls = fetcher.mock.calls.slice(1);
    expect(calls.map(([url]) => url)).toEqual([
      'http://localhost:8080/api/payment-evidences/receipt%2Fid/received',
      'http://localhost:8080/api/payment-evidences/receipt/disputed',
      'http://localhost:8080/api/payment-evidences/receipt/disputed',
    ]);
    expect(calls[0]![1].body).toBeUndefined();
    expect(JSON.parse(calls[1]![1].body)).toEqual({ note: 'No llegó' });
    expect(JSON.parse(calls[2]![1].body)).toEqual({});
    for (const [, init] of calls) {
      expect(init.method).toBe('POST');
      expect(init.cache).toBe('no-store');
      expect(init.credentials).toBe('include');
    }
  });
  it('fetches private blobs by evidence ID, never by image ID or image_url', async () => {
    const blob = new Blob(['fake'], { type: 'image/png' });
    fetcher.mockResolvedValueOnce({ ok: true, blob: async () => blob });
    expect(await service.image('receipt/id')).toBe(blob);
    expect(fetcher.mock.calls[1]![0]).toBe(
      'http://localhost:8080/api/payment-evidences/receipt%2Fid/image',
    );
    expect(fetcher.mock.calls[1]![1].credentials).toBe('include');
    expect(fetcher.mock.calls[1]![1].cache).toBe('no-store');
  });
  it.each([400, 401, 403, 404, 409, 413, 503])(
    'retains HTTP %s and the error code on multipart errors',
    async (status) => {
      fetcher.mockResolvedValueOnce({
        ok: false,
        status,
        json: async () => ({ message: 'Rejected', code: 'evidence.amount_invalid' }),
      });
      await expect(
        service.upload('chat', new File(['x'], 'x.png'), { dealId: 'deal' }),
      ).rejects.toEqual(new ApiError('Rejected', status, 'evidence.amount_invalid'));
    },
  );
  it('uses the existing expired-session handler for private image requests', async () => {
    const expired = vi.fn();
    onUnauthorized(expired);
    fetcher.mockResolvedValueOnce({
      ok: false,
      status: 401,
      json: async () => ({ message: 'Expired' }),
    });
    await expect(service.image('receipt')).rejects.toEqual(new ApiError('Expired', 401));
    expect(expired).toHaveBeenCalledOnce();
  });
});

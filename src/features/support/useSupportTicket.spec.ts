import { describe, expect, it, vi } from 'vitest';
import { useSupportTicket, validateTicket } from './useSupportTicket';
import { currentStudent } from '@/services/authService';
import { ApiError } from '@/services/apiClient';
import { supportService } from '@/services/supportService';
import { onUnauthorized, resetRuntimeConfigForTests } from '@/services/apiClient';

describe('support ticket validation', () => {
  it('keeps a guest draft on network failure and only acknowledges the API response', async () => {
    currentStudent.value = null;
    const create = vi
      .spyOn(supportService, 'createGuest')
      .mockRejectedValueOnce(new TypeError('offline'));
    const form = useSupportTicket();
    form.email.value = 'guest@example.com';
    form.subject.value = 'Consulta';
    form.body.value = 'Contexto';
    await expect(form.submit()).resolves.toBe('status');
    expect(form.failed.value).toBe(true);
    expect(form.receipt.value).toBeNull();
    expect(form.body.value).toBe('Contexto');
    create.mockResolvedValueOnce({ id: 'receipt', status: 'open' });
    await expect(form.submit()).resolves.toBeNull();
    expect(create).toHaveBeenCalledWith('guest@example.com', 'Consulta', 'Contexto');
    expect(form.receipt.value?.id).toBe('receipt');
    create.mockRestore();
  });
  it('honours Retry-After and retains the request reference', async () => {
    currentStudent.value = null;
    const create = vi
      .spyOn(supportService, 'createGuest')
      .mockRejectedValue(new ApiError('limit', 429, 'request.rate_limited', 60, 'req-test'));
    const form = useSupportTicket();
    form.email.value = 'guest@example.com';
    form.subject.value = 'Consulta';
    form.body.value = 'Contexto';
    await form.submit();
    await form.submit();
    expect(create).toHaveBeenCalledTimes(1);
    expect(form.requestId.value).toBe('req-test');
    expect(form.retryAt.value).toBeGreaterThan(Date.now());
    create.mockRestore();
  });
  it('requires both fields and keeps the API length limits', () => {
    expect(validateTicket('  ', 'hola').errors.subject).toBe('support.errors.required');
    expect(validateTicket('a'.repeat(101), 'hola').errors.subject).toBe(
      'support.errors.ticketSubjectLength',
    );
    expect(validateTicket('Asunto', '').errors.body).toBe('support.errors.required');
    expect(validateTicket('  Asunto  ', '  Consulta  ')).toEqual({
      errors: {},
      subject: 'Asunto',
      body: 'Consulta',
    });
  });
});

describe('support service', () => {
  it('omits cookies for guest support and reads private history without caching', async () => {
    resetRuntimeConfigForTests();
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ apiBase: '' }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ id: 'guest', status: 'open' }) })
      .mockResolvedValueOnce({
        ok: true,
        headers: new Headers({ 'X-Total-Count': '21' }),
        json: async () => [],
      });
    vi.stubGlobal('fetch', fetcher);
    await supportService.createGuest('guest@example.com', 'Asunto', 'Consulta');
    expect(fetcher.mock.calls[1]?.[1]).toMatchObject({ credentials: 'omit', method: 'POST' });
    expect(await supportService.list(20)).toMatchObject({ total: 21 });
    expect(fetcher.mock.calls[2]).toEqual([
      '/api/me/support?limit=20&offset=20',
      expect.objectContaining({ credentials: 'include', cache: 'no-store' }),
    ]);
    vi.unstubAllGlobals();
    resetRuntimeConfigForTests();
  });
  it('posts the trimmed ticket', async () => {
    resetRuntimeConfigForTests();
    const fetcher = vi.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({ apiBase: '' }),
    });
    fetcher.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ id: 'ticket-1', subject: 'Asunto', status: 'open' }),
    });
    vi.stubGlobal('fetch', fetcher);
    onUnauthorized(() => {});
    await expect(supportService.create('Asunto', 'Consulta')).resolves.toMatchObject({
      id: 'ticket-1',
      status: 'open',
    });
    vi.unstubAllGlobals();
    resetRuntimeConfigForTests();
  });
});

import { afterEach, describe, expect, it, vi } from 'vitest';

import { setLocale } from '@/i18n';
import { apiRequest, resetRuntimeConfigForTests } from '@/services/apiClient';

afterEach(() => {
  resetRuntimeConfigForTests();
  vi.unstubAllGlobals();
});

describe('apiRequest', () => {
  it('keeps retry and correlation metadata on errors', async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ apiBase: '' }) })
      .mockResolvedValueOnce({
        ok: false,
        status: 429,
        headers: new Headers({ 'Retry-After': '30', 'X-Request-Id': 'req-1' }),
        json: async () => ({ message: 'Wait', code: 'request.rate_limited' }),
      });
    vi.stubGlobal('fetch', fetcher);
    await expect(apiRequest('/support')).rejects.toMatchObject({
      status: 429,
      code: 'request.rate_limited',
      retryAfterSeconds: 30,
      requestId: 'req-1',
    });
  });
  it('keeps the backend cookie contract without storing bearer tokens', async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ apiBase: '' }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ id: 'student-1' }) });
    vi.stubGlobal('fetch', fetcher);

    await apiRequest('/auth/me');

    expect(fetcher).toHaveBeenNthCalledWith(1, '/config.json');
    const [, request] = fetcher.mock.calls[1] as [string, RequestInit];
    const headers = new Headers(request.headers);
    expect(request.credentials).toBe('include');
    expect(headers.get('X-UPCX-Client')).toBe('web');
    expect(headers.get('Accept-Language')).toBe('es-419');
    expect(headers.has('Authorization')).toBe(false);

    setLocale('en_US');
    fetcher.mockResolvedValueOnce({ ok: true, json: async () => ({ id: 'student-1' }) });
    await apiRequest('/auth/me');
    const english = new Headers((fetcher.mock.calls[2] as [string, RequestInit])[1].headers);
    expect(english.get('Accept-Language')).toBe('en-US');
    setLocale('es_419');
  });
});

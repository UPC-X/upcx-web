import { afterEach, describe, expect, it, vi } from 'vitest';

import { setLocale } from '@/i18n';
import { apiImageRequest, apiRequest, resetRuntimeConfigForTests } from '@/services/apiClient';

afterEach(() => {
  vi.useRealTimers();
  resetRuntimeConfigForTests();
  vi.unstubAllGlobals();
});

describe('apiRequest', () => {
  it('can retry configuration after a timed-out download', async () => {
    vi.useFakeTimers();
    const fetcher = vi.fn().mockImplementationOnce(() => new Promise(() => {}));
    vi.stubGlobal('fetch', fetcher);
    let failure: unknown;
    const first = apiRequest('/meta').catch((error) => {
      failure = error;
    });
    await vi.advanceTimersByTimeAsync(10_001);
    await first;
    expect(failure).toMatchObject({ status: 0, code: 'request.timeout' });
    fetcher
      .mockResolvedValueOnce({ ok: true, json: async () => ({ apiBase: '' }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ ready: true }) });
    await expect(apiRequest('/meta')).resolves.toEqual({ ready: true });
    expect(fetcher).toHaveBeenCalledTimes(3);
  });

  it('preserves caller cancellation of a private image request', async () => {
    const controller = new AbortController();
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce({ ok: true, json: async () => ({ apiBase: '' }) })
        .mockImplementationOnce(
          (_url, init: RequestInit) =>
            new Promise((_resolve, reject) => {
              const cancel = () => reject(new DOMException('Cancelled', 'AbortError'));
              if (init.signal?.aborted) cancel();
              else init.signal?.addEventListener('abort', cancel, { once: true });
            }),
        ),
    );
    const request = apiImageRequest('/payment-evidences/synthetic/image', controller.signal);
    controller.abort();
    await expect(request).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('bounds the whole response even when the JSON body never finishes', async () => {
    vi.useFakeTimers();
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ apiBase: '' }) })
      .mockResolvedValueOnce({ ok: true, json: () => new Promise(() => {}) });
    vi.stubGlobal('fetch', fetcher);
    let failure: unknown;
    let settled = false;
    void apiRequest('/listings')
      .catch((error) => {
        failure = error;
      })
      .finally(() => {
        settled = true;
      });
    await vi.advanceTimersByTimeAsync(31_000);
    expect(settled).toBe(true);
    expect(failure).toMatchObject({ status: 0, code: 'request.timeout' });
  });

  it('fails malformed success bodies instead of reporting a successful mutation', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce({ ok: true, json: async () => ({ apiBase: '' }) })
        .mockResolvedValueOnce({
          ok: true,
          json: async () => {
            throw new SyntaxError('Invalid JSON');
          },
        }),
    );
    await expect(apiRequest('/support', { method: 'POST', body: '{}' })).rejects.toMatchObject({
      status: 502,
      code: 'response.invalid',
    });
  });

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

    expect(fetcher).toHaveBeenNthCalledWith(1, '/config.json', {
      signal: expect.any(AbortSignal),
    });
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

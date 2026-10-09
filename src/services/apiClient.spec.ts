import { afterEach, describe, expect, it, vi } from 'vitest';

import { apiRequest, resetRuntimeConfigForTests } from '@/services/apiClient';

afterEach(() => {
  resetRuntimeConfigForTests();
  vi.unstubAllGlobals();
});

describe('apiRequest', () => {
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
    expect(headers.has('Authorization')).toBe(false);
  });
});

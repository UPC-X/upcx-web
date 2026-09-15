import { describe, it, expect, vi, afterEach } from 'vitest';
import { App } from './app';
afterEach(() => vi.unstubAllGlobals());
describe('Session and request failures', () => {
  it('keeps the session when logout fails, allowing retry', async () => {
    const app = new App();
    app.me.set({ id: 'seller', name: 'Seller', email: 'synthetic@upc.edu.pe' });
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue({
          ok: false,
          status: 503,
          json: async () => ({ message: 'Servicio temporalmente no disponible' }),
        }),
    );
    await app.logout();
    expect(app.me()?.id).toBe('seller');
    expect(app.busy()).toBe(false);
    expect(app.error()).toContain('temporalmente');
  });
  it('sends browser cookies and the CSRF header without storing bearer tokens', async () => {
    const fetcher = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ message: 'ok' }) });
    vi.stubGlobal('fetch', fetcher);
    await new App().api('/auth/login', 'POST', { email: 'synthetic@upc.edu.pe', password: 'test' });
    expect(fetcher.mock.calls[0][1].credentials).toBe('include');
    expect(fetcher.mock.calls[0][1].headers['X-UPCX-Client']).toBe('web');
    expect(fetcher.mock.calls[0][1].headers['Authorization']).toBeUndefined();
  });
});

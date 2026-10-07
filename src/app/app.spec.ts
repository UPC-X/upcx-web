import { describe, it, expect, vi, afterEach } from 'vitest';
import { App } from './app';
afterEach(() => vi.unstubAllGlobals());
describe('Session and request failures', () => {
  it('keeps the session when logout fails, allowing retry', async () => {
    const app = new App();
    app.me.set({ id: 'seller', name: 'Seller', email: 'synthetic@upc.edu.pe' });
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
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
  it('removes private state and asks for login when an authenticated request returns 401', async () => {
    const app = new App();
    app.me.set({ id: 'seller', name: 'Seller', email: 'synthetic@upc.edu.pe' });
    app.draft.title = 'Private draft';
    app.draft.imageId = 'private-image';
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        json: async () => ({ message: 'Inicia sesión para continuar.' }),
      }),
    );
    await app.run(() => app.refresh());
    expect(app.me()).toBeNull();
    expect(app.listings()).toEqual([]);
    expect(app.favorites()).toEqual([]);
    expect(app.draft.imageId).toBe('');
    expect(app.error()).toContain('sesión ha vencido');
    expect(app.authMode()).toBe('login');
    expect(app.loading()).toBe(false);
  });
  it('distinguishes failed loading from an empty result and permits a successful retry', async () => {
    const app = new App();
    app.me.set({ id: 'seller', name: 'Seller', email: 'synthetic@upc.edu.pe' });
    const fetcher = vi.fn().mockResolvedValue({
      ok: false,
      status: 503,
      json: async () => ({ message: 'Servicio no disponible.' }),
    });
    vi.stubGlobal('fetch', fetcher);
    await app.run(() => app.refresh());
    expect(app.loadFailed()).toBe(true);
    expect(app.me()?.id).toBe('seller');
    fetcher.mockResolvedValue({ ok: true, status: 200, json: async () => [] });
    await app.run(() => app.refresh());
    expect(app.loadFailed()).toBe(false);
    expect(app.loading()).toBe(false);
    expect(app.listings()).toEqual([]);
    expect(app.error()).toBe('');
  });
  it('revokes private evidence image URLs when an authenticated session expires', async () => {
    const revoke = vi.fn();
    vi.stubGlobal('URL', { revokeObjectURL: revoke });
    const app = new App();
    app.me.set({ id: 'buyer', name: 'Buyer', email: 'synthetic@upc.edu.pe' });
    app.evidenceImages.set({ evidence: 'blob:private-evidence' });
    app.evidences.set([{ id: 'evidence', author_id: 'buyer', created_at: '2026-10-07T00:00:00Z' }]);
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: false, status: 401, json: async () => ({}) }),
    );
    await app.run(() => app.refresh());
    expect(app.evidenceImages()).toEqual({});
    expect(app.evidences()).toEqual([]);
    expect(revoke).toHaveBeenCalledWith('blob:private-evidence');
  });
  it('does not display a late private image after switching conversations', async () => {
    const revoke = vi.fn();
    vi.stubGlobal('URL', {
      revokeObjectURL: revoke,
      createObjectURL: () => 'blob:late-private-image',
    });
    const app = new App();
    app.me.set({ id: 'buyer', name: 'Buyer', email: 'synthetic@upc.edu.pe' });
    app.conversation.set({ id: 'first' } as NonNullable<ReturnType<typeof app.conversation>>);
    let releaseImage!: (image: Blob) => void;
    const delayedImage = new Promise<Blob>((resolve) => {
      releaseImage = resolve;
    });
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockImplementation(async (url: string) =>
          url.endsWith('/image')
            ? { ok: true, blob: () => delayedImage }
            : {
                ok: true,
                json: async () => [
                  { id: 'evidence', author_id: 'buyer', created_at: '2026-10-07T00:00:00Z' },
                ],
              },
        ),
    );
    const loading = app.loadEvidence('first');
    await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
    app.conversation.set({ id: 'second' } as NonNullable<ReturnType<typeof app.conversation>>);
    releaseImage(new Blob(['private'], { type: 'image/png' }));
    await loading;
    expect(app.evidenceImages()).toEqual({});
    expect(app.evidences()).toEqual([]);
    expect(revoke).toHaveBeenCalledWith('blob:late-private-image');
  });
});

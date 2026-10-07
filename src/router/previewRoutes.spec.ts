import { afterEach, describe, expect, it, vi } from 'vitest';
import { createPreviewRoutes } from './previewRoutes';

afterEach(() => vi.unstubAllEnvs());
describe('explicit development-only preview routes', () => {
  it('registers only the example catalog and an entry redirect in development', () => {
    vi.stubEnv('DEV', true);
    const routes = createPreviewRoutes();
    expect(routes.map((route) => route.path)).toEqual(['/preview', '/preview/catalogo']);
    expect(routes[1]?.meta).toEqual({ developmentPreview: true });
    expect(routes.every((route) => route.path.startsWith('/preview'))).toBe(true);
    expect(routes.some((route) => route.path.includes(':pathMatch'))).toBe(false);
  });
  it('registers no routes in production, even if VITE_PREVIEW is requested', () => {
    vi.stubEnv('DEV', false);
    vi.stubEnv('VITE_PREVIEW', 'true');
    expect(createPreviewRoutes()).toEqual([]);
  });
  it('has a second DEV check before entry, not a production auth bypass', () => {
    vi.stubEnv('DEV', true);
    const guard = createPreviewRoutes()[1]?.beforeEnter as () => unknown;
    expect(guard()).toBe(true);
    vi.stubEnv('DEV', false);
    expect(guard()).toEqual({ name: 'register' });
  });
});

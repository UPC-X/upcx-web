import { afterEach, describe, expect, it, vi } from 'vitest';
import { createPreviewRoutes } from './previewRoutes';

afterEach(() => vi.unstubAllEnvs());
describe('explicit development-only preview routes', () => {
  it('registers catalog, saved, detail, seller routes and an entry redirect in development', () => {
    vi.stubEnv('DEV', true);
    const routes = createPreviewRoutes();
    expect(routes.map((route) => route.path)).toEqual([
      '/preview/publicar',
      '/preview/publicar/previsualizacion',
      '/preview/mi-aviso',
      '/preview',
      '/preview/catalogo',
      '/preview/guardados',
      '/preview/detalle/:id?',
    ]);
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
    const guards = createPreviewRoutes()
      .filter((route) => route.beforeEnter)
      .map((route) => route.beforeEnter as () => unknown);
    guards.forEach((guard) => expect(guard()).toBe(true));
    vi.stubEnv('DEV', false);
    guards.forEach((guard) => expect(guard()).toEqual({ name: 'register' }));
  });
});

import type { RouteRecordRaw } from 'vue-router';

// Separate routes, never a bypass for an authenticated route.
export function createPreviewRoutes(): RouteRecordRaw[] {
  if (!import.meta.env.DEV) return [];
  return [
    { path: '/preview', redirect: { name: 'preview-catalog' } },
    {
      path: '/preview/catalogo',
      name: 'preview-catalog',
      component: () => import('@/preview/PreviewCatalogView.vue'),
      meta: { developmentPreview: true },
      beforeEnter: () => (import.meta.env.DEV ? true : { name: 'register' }),
    },
  ];
}

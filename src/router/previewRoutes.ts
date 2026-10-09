import type { RouteRecordRaw } from 'vue-router';

// Separate routes, never a bypass for an authenticated route.
export function createPreviewRoutes(): RouteRecordRaw[] {
  if (!import.meta.env.DEV) return [];
  return [
    ...[
      {
        path: '/preview/publicar',
        name: 'preview-publication',
        component: () => import('@/preview/PreviewPublicationView.vue'),
      },
      {
        path: '/preview/publicar/previsualizacion',
        name: 'preview-publication-review',
        component: () => import('@/preview/PreviewPublicationReviewView.vue'),
      },
      {
        path: '/preview/mi-aviso',
        name: 'preview-own-listing',
        component: () => import('@/preview/PreviewOwnListingView.vue'),
      },
    ].map((route) => ({
      ...route,
      meta: { developmentPreview: true },
      beforeEnter: () => (import.meta.env.DEV ? true : { name: 'register' }),
    })),
    { path: '/preview', redirect: { name: 'preview-catalog' } },
    {
      path: '/preview/catalogo',
      name: 'preview-catalog',
      component: () => import('@/preview/PreviewCatalogView.vue'),
      meta: { developmentPreview: true },
      beforeEnter: () => (import.meta.env.DEV ? true : { name: 'register' }),
    },
    {
      path: '/preview/guardados',
      name: 'preview-saved',
      component: () => import('@/preview/PreviewSavedView.vue'),
      meta: { developmentPreview: true },
      beforeEnter: () => (import.meta.env.DEV ? true : { name: 'register' }),
    },
    {
      path: '/preview/detalle/:id?',
      name: 'preview-detail',
      component: () => import('@/preview/PreviewDetailView.vue'),
      meta: { developmentPreview: true },
      beforeEnter: () => (import.meta.env.DEV ? true : { name: 'register' }),
    },
  ];
}

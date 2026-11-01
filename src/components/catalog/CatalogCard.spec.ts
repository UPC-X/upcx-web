import { createApp, h, nextTick, reactive, type App } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, expect, it } from 'vitest';
import { i18n } from '@/i18n';
import { installPreviewMessages } from '@/i18n/messages';
import type { CatalogListing } from '@/features/catalog/types';
import CatalogCard from './CatalogCard.vue';

let app: App | undefined;
let element: HTMLElement;
afterEach(() => {
  app?.unmount();
  element?.remove();
});

it('keeps a listing reachable when its image fails and retries a replacement source', async () => {
  installPreviewMessages();
  const listing = reactive<CatalogListing>({
    id: 'test-listing',
    title: 'Libro de prueba',
    price: 25,
    category: 'books',
    campus: 'Monterrico',
    offerType: 'product',
    condition: 'used',
    createdAt: 0,
    seller: { name: 'Estudiante', verified: false },
    image: { src: '/unavailable.png', alt: 'Libro de prueba' },
    saved: false,
  });
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/avisos/:id', component: { render: () => null } }],
  });
  await router.push('/avisos/test-listing');
  element = document.createElement('div');
  document.body.append(element);
  app = createApp({
    render: () => h(CatalogCard, { listing, saving: false, to: '/avisos/test-listing' }),
  })
    .use(i18n)
    .use(router);
  app.mount(element);
  element.querySelector('img')!.dispatchEvent(new Event('error'));
  await nextTick();
  expect(element.querySelector('img')).toBeNull();
  expect(element.querySelector('[role=img]')?.getAttribute('aria-label')).toBe(
    'Imagen no disponible',
  );
  expect(element.querySelector('h3 a')?.getAttribute('href')).toBe('/avisos/test-listing');
  listing.image.src = '/replacement.png';
  await nextTick();
  expect(element.querySelector('img')?.getAttribute('src')).toBe('/replacement.png');
  expect(element.querySelector('[role=img]')).toBeNull();
  listing.image.src = '';
  await nextTick();
  expect(element.querySelector('img')).toBeNull();
  expect(element.querySelector('[role=img]')).not.toBeNull();
});

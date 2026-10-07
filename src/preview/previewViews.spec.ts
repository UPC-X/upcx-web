import { createApp, h, nextTick, type App } from 'vue';
import { createRouter, createMemoryHistory, RouterView, type Router } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import PrimeVue from 'primevue/config';
import { i18n } from '@/i18n';
import { currentStudent, verificationChallenge, recoveryChallenge } from '@/services/authService';
import { previewSession } from '@/mocks/previewSession';
import { createPreviewRoutes } from '@/router/previewRoutes';

let app: App | undefined;
let element: HTMLElement;
let router: Router;
beforeEach(async () => {
  vi.stubEnv('DEV', true);
  i18n.global.locale.value = 'es_419';
  for (const id of ['mock-calculator', 'mock-book', 'mock-headphones'])
    await previewSession.source.setSaved(id, false);
  for (const id of ['mock-calculator', 'mock-book']) await previewSession.source.setSaved(id, true);
});
afterEach(() => {
  app?.unmount();
  element?.remove();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
async function mount(path: string) {
  element = document.createElement('div');
  document.body.append(element);
  router = createRouter({
    history: createMemoryHistory(),
    routes: [
      ...createPreviewRoutes(),
      { path: '/acceso/registro', name: 'register', component: { render: () => h('p', 'Access') } },
    ],
  });
  await router.push(path);
  app = createApp({ render: () => h(RouterView) })
    .use(i18n)
    .use(PrimeVue, { unstyled: true })
    .use(router);
  app.mount(element);
  await nextTick();
  await nextTick();
}
function button(label: string) {
  return [...document.querySelectorAll<HTMLButtonElement>('button')].find(
    (item) => item.textContent?.trim() === label,
  )!;
}
describe('real preview views with memory routing and mocks', () => {
  it('removes and undoes a saved item, preserving navigation state and auth isolation', async () => {
    const auth = [currentStudent.value, verificationChallenge.value, recoveryChallenge.value];
    const fetcher = vi.fn();
    vi.stubGlobal('fetch', fetcher);
    await mount('/preview/guardados');
    expect(element.querySelectorAll('article')).toHaveLength(2);
    element.querySelector<HTMLButtonElement>('article button')!.click();
    await vi.waitFor(() => expect(element.querySelectorAll('article')).toHaveLength(1));
    expect(document.activeElement?.id).toBe('preview-undo');
    button('Deshacer').click();
    await vi.waitFor(() => expect(element.querySelectorAll('article')).toHaveLength(2));
    expect(element.querySelector('#preview-undo')).toBeNull();
    await router.push('/preview/catalogo');
    await nextTick();
    await nextTick();
    expect(
      element
        .querySelector('[data-listing-id="mock-calculator"] button')
        ?.getAttribute('aria-pressed'),
    ).toBe('true');
    expect(fetcher).not.toHaveBeenCalled();
    expect([currentStudent.value, verificationChallenge.value, recoveryChallenge.value]).toEqual(
      auth,
    );
  });
  it('shows the empty W-04 state and restores the last item', async () => {
    await mount('/preview/guardados');
    for (let remaining = 1; remaining >= 0; remaining--) {
      element.querySelector<HTMLButtonElement>('article button')!.click();
      await vi.waitFor(() => expect(element.querySelectorAll('article')).toHaveLength(remaining));
    }
    expect(element.textContent).toContain('Tu próxima oportunidad puede estar aquí');
    expect(element.querySelector('.preview-saved-empty a')?.getAttribute('href')).toBe(
      '/preview/catalogo',
    );
    button('Deshacer').click();
    await vi.waitFor(() => expect(element.querySelectorAll('article')).toHaveLength(1));
  });
  it('renders product details, switches gallery, shows mock contact and saves in memory', async () => {
    const fetcher = vi.fn();
    vi.stubGlobal('fetch', fetcher);
    await mount('/preview/detalle');
    expect(element.querySelector('#preview-product-title')?.textContent).toBe(
      'Calculadora científica',
    );
    expect(element.textContent).toContain('Camila Rojas');
    expect(element.textContent).toContain('12 entregas completadas');
    const thumbs = element.querySelectorAll<HTMLButtonElement>(
      '.preview-gallery__thumbnails button',
    );
    thumbs[1]!.click();
    await nextTick();
    expect(thumbs[1]?.getAttribute('aria-pressed')).toBe('true');
    element.querySelector<HTMLButtonElement>('#preview-contact')!.click();
    await vi.waitFor(() =>
      expect(document.querySelector('[role="dialog"]')?.textContent).toContain(
        'No se creó una conversación',
      ),
    );
    button('Cerrar').click();
    await nextTick();
    button('Quitar de guardados').click();
    await vi.waitFor(() => expect(button('Guardar')).toBeDefined());
    await router.push('/preview/guardados');
    await nextTick();
    await nextTick();
    expect(element.querySelectorAll('article')).toHaveLength(1);
    expect(fetcher).not.toHaveBeenCalled();
  });
  it('blocks contact for reserved listings and handles withdrawn links', async () => {
    await mount('/preview/detalle/mock-book');
    expect(element.textContent).toContain('Ya tiene una coordinación');
    expect(button('No disponible para contactar').disabled).toBe(true);
    expect(element.querySelector('#preview-contact')).toBeNull();
    await router.push('/preview/detalle/retirado');
    await nextTick();
    expect(element.querySelector('h1')?.textContent).toBe('Este aviso ya no está disponible');
    expect(element.querySelector('.preview-detail-info')).toBeNull();
  });
  it('localizes details and W-05c seller reputation, and returns to the same listing', async () => {
    await mount('/preview/detalle/mock-calculator');
    button('Ver perfil').click();
    await vi.waitFor(() => expect(router.currentRoute.value.query.perfil).toBe('1'));
    expect(element.querySelector('h1')?.textContent).toBe('Conoce a Camila.');
    expect(element.textContent).toContain('Puntual y producto según lo descrito.');
    i18n.global.locale.value = 'en_US';
    await nextTick();
    await nextTick();
    expect(element.querySelector('h1')?.textContent).toBe('Meet Camila.');
    expect(element.textContent).toContain('On time, and the product was as described.');
    button('Back to listing').click();
    await vi.waitFor(() =>
      expect(element.querySelector('#preview-product-title')?.textContent).toBe(
        'Scientific calculator',
      ),
    );
    expect(element.textContent).toContain('Contact Camila');
  });
});

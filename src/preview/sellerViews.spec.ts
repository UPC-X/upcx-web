import { createApp, h, nextTick, type App } from 'vue';
import { createRouter, createMemoryHistory, RouterView, type Router } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import PrimeVue from 'primevue/config';
import { i18n } from '@/i18n';
import { createPreviewRoutes } from '@/router/previewRoutes';
import { sellerSession } from '@/mocks/sellerSession';
import { currentStudent, verificationChallenge, recoveryChallenge } from '@/services/authService';
let app: App;
let element: HTMLElement;
let router: Router;
beforeEach(() => {
  vi.stubEnv('DEV', true);
  i18n.global.locale.value = 'es_419';
  sellerSession.reset();
  sellerSession.save();
  sellerSession.step.value = 1;
});
afterEach(() => {
  app?.unmount();
  element?.remove();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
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
  return [...element.querySelectorAll<HTMLButtonElement>('button')].find(
    (node) => node.textContent?.trim() === label,
  )!;
}
async function input(id: string, value: string) {
  const node = element.querySelector<HTMLInputElement | HTMLSelectElement>(id)!;
  node.value = value;
  node.dispatchEvent(new Event(node.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
  await nextTick();
}
describe('seller preview views', () => {
  it('retains previous photos when a file is rejected and keeps keyboard focus after changing cover', async () => {
    await mount('/preview/publicar');
    button('Continuar').click();
    await nextTick();
    const fileInput = element.querySelector<HTMLInputElement>('#seller-photos')!;
    Object.defineProperty(fileInput, 'files', {
      configurable: true,
      value: [new File(['not an image'], 'notes.txt', { type: 'text/plain' })],
    });
    fileInput.dispatchEvent(new Event('change', { bubbles: true }));
    await vi.waitFor(() => expect(element.textContent).toContain('No pudimos añadir ese archivo'));
    expect(sellerSession.draft.value.photos).toHaveLength(2);
    element.querySelector<HTMLButtonElement>('.seller-photo-cover')!.click();
    await nextTick();
    await nextTick();
    expect(document.activeElement?.id).toBe('seller-photos');
    expect(sellerSession.draft.value.photos[0]?.id).toBe('mock-second');
  });
  it('preserves exact draft data across information, photos, edit-back, publication and own listing without real auth', async () => {
    const auth = [currentStudent.value, verificationChallenge.value, recoveryChallenge.value];
    const fetcher = vi.fn();
    vi.stubGlobal('fetch', fetcher);
    const storage = vi.spyOn(Storage.prototype, 'setItem');
    await mount('/preview/publicar');
    await input('#seller-title', 'Calculadora de Camila');
    await input('#seller-price', '77.25');
    await input('#seller-description', 'Primera línea\nSegunda línea');
    button('Continuar').click();
    await nextTick();
    expect(element.textContent).toContain('Muestra lo que ofreces');
    element.querySelector<HTMLButtonElement>('.seller-photo-cover')!.click();
    await nextTick();
    const cover = sellerSession.draft.value.photos[0]!.src;
    button('Previsualizar').click();
    await vi.waitFor(() =>
      expect(router.currentRoute.value.name).toBe('preview-publication-review'),
    );
    expect(element.textContent).toContain('Calculadora de Camila');
    expect(element.textContent).toContain('77.25');
    expect(element.querySelector('.listing-description')?.textContent).toBe(
      'Primera línea\nSegunda línea',
    );
    expect(element.querySelector('.preview-gallery__main')?.getAttribute('src')).toBe(cover);
    button('Volver a editar').click();
    await vi.waitFor(() =>
      expect(element.querySelector<HTMLInputElement>('#seller-title')?.value).toBe(
        'Calculadora de Camila',
      ),
    );
    button('Continuar').click();
    await nextTick();
    button('Previsualizar').click();
    await vi.waitFor(() =>
      expect(router.currentRoute.value.name).toBe('preview-publication-review'),
    );
    button('Publicar aviso').click();
    await nextTick();
    expect(element.textContent).toContain('Tu aviso ya está en UPC-X.');
    element.querySelector<HTMLAnchorElement>('.seller-result a')!.click();
    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('preview-own-listing'));
    expect(element.textContent).toContain('Calculadora de Camila');
    expect(element.textContent).toContain('Disponible');
    expect(fetcher).not.toHaveBeenCalled();
    expect(storage).not.toHaveBeenCalled();
    expect([currentStudent.value, verificationChallenge.value, recoveryChallenge.value]).toEqual(
      auth,
    );
  });
  it('associates visual field errors and focuses the first invalid field; blocks photo-less review', async () => {
    await mount('/preview/publicar');
    await input('#seller-price', '-10');
    await input('#seller-campus', '');
    button('Continuar').click();
    await nextTick();
    await nextTick();
    expect(document.activeElement?.id).toBe('seller-price');
    expect(element.querySelector('#seller-campus')?.getAttribute('aria-describedby')).toBe(
      'seller-error-campus',
    );
    await input('#seller-price', '0');
    await input('#seller-campus', 'Monterrico');
    button('Continuar').click();
    await nextTick();
    for (const photo of [...sellerSession.draft.value.photos]) sellerSession.removePhoto(photo.id);
    await nextTick();
    button('Previsualizar').click();
    await nextTick();
    expect(element.textContent).toContain('Añade al menos una fotografía');
    expect(document.activeElement?.id).toBe('seller-photos');
    await router.push('/preview/publicar/previsualizacion');
    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('preview-publication'));
  });
  it('pauses, reactivates, cancels withdrawal and confirms removal in memory', async () => {
    await mount('/preview/mi-aviso');
    button('Pausar').click();
    await nextTick();
    expect(element.textContent).toContain('Tu publicación está pausada');
    button('Reactivar publicación').click();
    await nextTick();
    expect(element.textContent).toContain('Publicación reactivada');
    button('Ver mi publicación').click();
    await nextTick();
    button('Retirar').click();
    await nextTick();
    button('Mantener publicada').click();
    await nextTick();
    expect(sellerSession.published.value.status).toBe('available');
    button('Retirar').click();
    await nextTick();
    button('Sí, retirar').click();
    await nextTick();
    expect(sellerSession.published.value.status).toBe('withdrawn');
    expect(element.textContent).toContain('Publicación retirada');
  });
  it('requires a conversation for reservation, prevents duplicate actions and confirms sale', async () => {
    await mount('/preview/mi-aviso');
    button('Reservar').click();
    await nextTick();
    button('Reservar para Sebastián').click();
    await nextTick();
    expect(element.textContent).toContain('Selecciona la conversación');
    element.querySelector<HTMLInputElement>('#seller-conversation')!.click();
    await nextTick();
    button('Reservar para Sebastián').click();
    await nextTick();
    expect(element.textContent).toContain('Reserva confirmada para Sebastián');
    button('Ver mi publicación').click();
    await nextTick();
    expect(button('Reservar')).toBeUndefined();
    button('Marcar vendido').click();
    await nextTick();
    button('Confirmar vendido').click();
    await nextTick();
    expect(sellerSession.published.value.status).toBe('sold');
    expect(element.textContent).toContain('Vendido');
    expect(element.querySelector('.seller-own-actions')).toBeNull();
  });
  it('localizes recurring offers, excludes single-offer actions and saves owner edits', async () => {
    sellerSession.draft.value.offerType = 'tutoring';
    sellerSession.draft.value.availability = 'continuous';
    sellerSession.save();
    await mount('/preview/mi-aviso');
    expect(button('Reservar')).toBeUndefined();
    expect(button('Marcar vendido')).toBeUndefined();
    i18n.global.locale.value = 'en_US';
    await nextTick();
    expect(element.textContent).toContain('Ongoing offer');
    expect(element.textContent).toContain('Not applicable to tutoring');
    button('Edit listing').click();
    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('preview-publication'));
    await input('#seller-title', 'Calculus tutoring');
    button('Save changes').click();
    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('preview-own-listing'));
    expect(sellerSession.published.value.data.title).toBe('Calculus tutoring');
  });
});

import { createApp, h, nextTick, type App } from 'vue';
import { afterEach, describe, expect, it } from 'vitest';
import PrimeVue from 'primevue/config';
import { i18n } from '@/i18n';
import { useCatalog } from '@/features/catalog/useCatalog';
import { createMockCatalogSource } from '@/mocks/catalog';
import CatalogFilters from './CatalogFilters.vue';
import { installPreviewMessages } from '@/preview/messages';

let app: App | undefined;
let element: HTMLElement;
async function mount() {
  installPreviewMessages();
  let catalog!: ReturnType<typeof useCatalog>;
  element = document.createElement('div');
  document.body.append(element);
  app = createApp({
    setup() {
      catalog = useCatalog(createMockCatalogSource());
      return () =>
        h(CatalogFilters, {
          modelValue: catalog.draft,
          idPrefix: 'unit',
          invalidRange: catalog.invalidRange.value,
          onApply: catalog.applyFilters,
          onClear: catalog.clearFilters,
        });
    },
  })
    .use(i18n)
    .use(PrimeVue, { unstyled: true });
  app.mount(element);
  await catalog.load('es_419');
  return catalog;
}
function fill(id: string, value: string) {
  const input = element.querySelector<HTMLInputElement>('#unit-' + id)!;
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
}
async function submit() {
  element
    .querySelector('form')!
    .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  await nextTick();
  await nextTick();
}
afterEach(() => {
  app?.unmount();
  element?.remove();
});

describe('native numeric filter inputs', () => {
  it('handles Vue numeric coercion, announces invalid ranges and focuses the field', async () => {
    const catalog = await mount();
    fill('min', '90');
    fill('max', '20');
    expect(catalog.draft.minPrice).toBe(90);
    await submit();
    expect(catalog.invalidRange.value).toBe(true);
    expect(element.querySelector('[role=alert]')?.textContent).toContain('Ingresa precios válidos');
    expect(document.activeElement?.id).toBe('unit-min');
    expect(catalog.visible.value).toHaveLength(3);
  });
  it('applies an edited numeric range and treats a blank maximum as unbounded', async () => {
    const catalog = await mount();
    fill('min', '40');
    fill('max', '70');
    await submit();
    expect(catalog.visible.value.map((item) => item.price)).toEqual([65]);
    fill('max', '');
    await submit();
    expect(catalog.visible.value.map((item) => item.price)).toEqual([65, 80]);
  });
});

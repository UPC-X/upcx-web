import { createApp, h, nextTick, type App } from 'vue';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { i18n } from '@/i18n';
import Button from './Button.vue';
import Dialog from './Dialog.vue';

let app: App | undefined;
afterEach(() => {
  app?.unmount();
  app = undefined;
  vi.restoreAllMocks();
  delete (HTMLDialogElement.prototype as { showModal?: unknown }).showModal;
});
function mount(render: () => ReturnType<typeof h>) {
  const host = document.createElement('div');
  document.body.append(host);
  app = createApp({ render }).use(i18n);
  app.mount(host);
  return host;
}
async function dialog(closeOnEscape: boolean) {
  const showModal = vi.fn();
  HTMLDialogElement.prototype.showModal = showModal;
  const updates: boolean[] = [];
  mount(() =>
    h(Dialog, {
      visible: true,
      header: 'Synthetic',
      closeOnEscape,
      'onUpdate:visible': (visible: boolean) => updates.push(visible),
    }),
  );
  await nextTick();
  await nextTick();
  const element = document.querySelector('dialog')!;
  expect(showModal).toHaveBeenCalledTimes(1);
  return { element, showModal, updates };
}
describe('the controls that replaced the component library', () => {
  it('stays open when the browser closes a dialog that must not close', async () => {
    const { element, showModal, updates } = await dialog(false);
    element.dispatchEvent(new Event('close'));
    expect(showModal).toHaveBeenCalledTimes(2);
    expect(updates).toEqual([]);
  });
  it('tells its owner when a dialog that may close was closed', async () => {
    const { element, showModal, updates } = await dialog(true);
    element.dispatchEvent(new Event('close'));
    expect(showModal).toHaveBeenCalledTimes(1);
    expect(updates).toEqual([false]);
  });
  it('honours the small button size', () => {
    const host = mount(() =>
      h('div', [h(Button, { label: 'Small', size: 'small' }), h(Button, { label: 'Normal' })]),
    );
    const [small, normal] = host.querySelectorAll('button');
    expect(small!.classList).toContain('p-button-sm');
    expect(normal!.classList).not.toContain('p-button-sm');
  });
});

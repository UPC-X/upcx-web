import { afterEach, describe, expect, it, vi } from 'vitest';
import { effectScope, nextTick, ref, type EffectScope } from 'vue';
import { useSupportContact } from './useSupportContact';

const scopes: EffectScope[] = [];
const es = {
  to: 'Para',
  subject: 'Asunto',
  name: 'Nombre',
  replyEmail: 'Correo',
  description: 'Descripción',
};
function setup() {
  const scope = effectScope();
  scopes.push(scope);
  const labels = ref(es);
  const contact = scope.run(() => useSupportContact(() => labels.value))!;
  Object.assign(contact.draft, {
    name: 'Persona ficticia',
    email: 'test@example.com',
    subject: 'Consulta',
    description: 'Solo datos sintéticos',
  });
  return { scope, labels, contact };
}
afterEach(() => {
  scopes.splice(0).forEach((scope) => scope.stop());
  vi.unstubAllGlobals();
});

describe('support view memory and clipboard', () => {
  it('keeps an invalid draft for correction and prepares only after validation', () => {
    const { contact } = setup();
    contact.draft.email = 'invalid';
    expect(contact.prepare()).toBe('email');
    expect(contact.mail.value).toBeNull();
    expect(contact.draft.description).toBe('Solo datos sintéticos');
    contact.draft.email = 'test@example.com';
    contact.clearError('email');
    expect(contact.errors.value).toEqual({});
    expect(contact.prepare()).toBeUndefined();
    expect(contact.mail.value?.body).toContain('Solo datos sintéticos');
    contact.edit();
    expect(contact.mail.value).toBeNull();
    expect(contact.draft.description).toBe('Solo datos sintéticos');
  });
  it('reports a copy only after completion and prevents concurrent duplicate copies', async () => {
    let resolve!: () => void;
    const writeText = vi.fn(
      () =>
        new Promise<void>((done) => {
          resolve = done;
        }),
    );
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    const { contact } = setup();
    contact.prepare();
    await nextTick();
    const first = contact.copy();
    await contact.copy();
    expect(contact.copying.value).toBe(true);
    expect(contact.copyState.value).toBe('idle');
    expect(writeText).toHaveBeenCalledTimes(1);
    contact.edit();
    expect(contact.prepared.value).not.toBeNull();
    resolve();
    await first;
    expect(contact.copyState.value).toBe('copied');
    expect(contact.copying.value).toBe(false);
  });
  it.each([undefined, { writeText: vi.fn().mockRejectedValue(new Error('Not allowed')) }])(
    'offers manual copy when clipboard is unavailable or denied',
    async (clipboard) => {
      vi.stubGlobal('navigator', { clipboard });
      const { contact } = setup();
      contact.prepare();
      await nextTick();
      await contact.copy();
      expect(contact.copyState.value).toBe('manual');
      expect(contact.mail.value?.text).toContain('Solo datos sintéticos');
      expect(contact.copying.value).toBe(false);
    },
  );
  it('updates message labels on language change without stale copy success', async () => {
    let resolve!: () => void;
    vi.stubGlobal('navigator', {
      clipboard: {
        writeText: () =>
          new Promise<void>((done) => {
            resolve = done;
          }),
      },
    });
    const { contact, labels } = setup();
    contact.prepare();
    await nextTick();
    const pending = contact.copy();
    labels.value = { ...es, to: 'To', replyEmail: 'Reply email' };
    await nextTick();
    resolve();
    await pending;
    expect(contact.mail.value?.text).toContain('Reply email: test@example.com');
    expect(contact.copyState.value).toBe('idle');
    expect(contact.draft.subject).toBe('Consulta');
  });
  it('discards drafts on disposal and suppresses late asynchronous clipboard feedback', async () => {
    let resolve!: () => void;
    vi.stubGlobal('navigator', {
      clipboard: {
        writeText: () =>
          new Promise<void>((done) => {
            resolve = done;
          }),
      },
    });
    const { contact, scope } = setup();
    contact.prepare();
    await nextTick();
    const pending = contact.copy();
    scope.stop();
    resolve();
    await pending;
    expect(contact.draft).toEqual({ name: '', email: '', subject: '', description: '' });
    expect(contact.mail.value).toBeNull();
    expect(contact.errors.value).toEqual({});
    expect(contact.copyState.value).toBe('idle');
    contact.prepare();
    expect(contact.prepared.value).toBeNull();
  });
});

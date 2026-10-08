import { afterEach, describe, expect, it, vi } from 'vitest';
import { createMockSellerSession } from './sellerSession';
afterEach(() => vi.unstubAllEnvs());
describe('development seller session', () => {
  it('publishes an isolated copy and edits the same listing without losing photos', () => {
    const session = createMockSellerSession();
    session.draft.value.title = 'Mi calculadora';
    session.draft.value.price = 72;
    session.setCover('mock-second');
    session.save();
    const id = session.published.value.id;
    expect(session.published.value.data.title).toBe('Mi calculadora');
    session.draft.value.title = 'Otro borrador';
    expect(session.published.value.data.title).toBe('Mi calculadora');
    session.beginEdit();
    expect(session.draft.value.photos[0]?.id).toBe('mock-second');
    session.draft.value.description = 'Nueva descripción';
    session.save();
    expect(session.published.value.id).toBe(id);
    expect(session.published.value.data.description).toBe('Nueva descripción');
  });
  it('pauses and reactivates without losing context, and requires the matching reservation', () => {
    const session = createMockSellerSession();
    const initial = session.published.value.data;
    session.transition('paused');
    session.transition('available');
    expect(session.published.value.data).toEqual(initial);
    expect(() => session.transition('reserved', 'foreign-conversation')).toThrow();
    session.transition('reserved', session.conversations[0]!.id);
    expect(session.published.value.reservationId).toBe(session.conversations[0]!.id);
    expect(() => session.transition('reserved', session.conversations[0]!.id)).toThrow();
    session.beginEdit();
    session.draft.value.availability = 'continuous';
    expect(() => session.save()).toThrow();
    session.draft.value.availability = 'single';
    session.save();
    expect(session.published.value.status).toBe('reserved');
  });
  it('does not reserve or sell recurring offers and does not revive terminal listings', () => {
    const session = createMockSellerSession();
    session.draft.value.availability = 'continuous';
    session.save();
    expect(() => session.transition('reserved', session.conversations[0]!.id)).toThrow();
    expect(() => session.transition('sold')).toThrow();
    session.transition('paused');
    session.transition('available');
    session.transition('withdrawn');
    expect(() => session.transition('available')).toThrow();
    expect(() => session.beginEdit()).toThrow();
    const single = createMockSellerSession();
    single.transition('sold');
    expect(() => single.transition('available')).toThrow();
    expect(() => single.beginEdit()).toThrow();
  });
  it('keeps removals and cover selection in memory; validates before publishing', () => {
    const session = createMockSellerSession();
    session.removePhoto('mock-cover');
    session.removePhoto('mock-second');
    expect(() => session.save()).toThrow();
    session.addPhotos([{ id: 'uploaded', src: 'data:image/png;base64,mock', name: 'photo.png' }]);
    session.save();
    expect(session.published.value.data.photos[0]?.id).toBe('uploaded');
  });
  it('refuses mutations outside development and never uses storage or fetch', () => {
    const session = createMockSellerSession();
    const fetcher = vi.spyOn(globalThis, 'fetch');
    const storage = vi.spyOn(Storage.prototype, 'setItem');
    session.save();
    session.transition('paused');
    expect(fetcher).not.toHaveBeenCalled();
    expect(storage).not.toHaveBeenCalled();
    vi.stubEnv('DEV', false);
    for (const action of [
      session.save,
      session.beginEdit,
      session.reset,
      () => session.transition('available'),
      () => session.addPhotos([]),
      () => session.removePhoto('a'),
      () => session.setCover('a'),
    ])
      expect(action).toThrow();
    fetcher.mockRestore();
    storage.mockRestore();
  });
});

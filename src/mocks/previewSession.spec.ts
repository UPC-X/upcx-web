import { afterEach, describe, expect, it, vi } from 'vitest';
import { createPreviewSession } from './previewSession';
import { getMockListingDetails } from './listingDetails';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
describe('in-memory preview favorites and listing details', () => {
  it('seeds the two W-04 examples and preserves favorites across consumers and languages', async () => {
    const session = createPreviewSession();
    expect(
      (await session.source.getListings('es_419'))
        .filter((item) => item.saved)
        .map((item) => item.id),
    ).toEqual(['mock-calculator', 'mock-book']);
    await session.source.setSaved('mock-headphones', true);
    expect((await session.source.getListings('en_US'))[2]?.saved).toBe(true);
    expect(session.revision.value).toBe(1);
    expect((await createPreviewSession().source.getListings('es_419'))[2]?.saved).toBe(false);
  });
  it('undoes only the last removal without overwriting other favorite changes', async () => {
    const session = createPreviewSession();
    await session.remove('mock-calculator');
    await session.source.setSaved('mock-headphones', true);
    await session.undo();
    expect((await session.source.getListings('es_419')).every((item) => item.saved)).toBe(true);
    expect(session.lastRemoved.value).toBeNull();
    await session.undo();
    expect(session.revision.value).toBe(3);
  });
  it('handles empty favorites, ignores a repeated removal, and permits undo of the last item', async () => {
    const session = createPreviewSession();
    await session.remove('mock-calculator');
    await session.remove('mock-book');
    await session.remove('mock-book');
    expect((await session.source.getListings('es_419')).every((item) => !item.saved)).toBe(true);
    expect(session.revision.value).toBe(2);
    await session.undo();
    expect(
      (await session.source.getListings('es_419'))
        .filter((item) => item.saved)
        .map((item) => item.id),
    ).toEqual(['mock-book']);
  });
  it('invalidates removal undo if the same item is explicitly saved again elsewhere', async () => {
    const session = createPreviewSession();
    await session.remove('mock-calculator');
    await session.source.setSaved('mock-calculator', true);
    expect(session.lastRemoved.value).toBeNull();
  });
  it('makes no HTTP or storage calls and rejects unknown IDs', async () => {
    const fetcher = vi.fn();
    vi.stubGlobal('fetch', fetcher);
    const storage = vi.spyOn(Storage.prototype, 'setItem');
    const session = createPreviewSession();
    await session.remove('mock-book');
    await session.undo();
    await expect(session.source.setSaved('unknown', true)).rejects.toThrow('Unknown');
    expect(fetcher).not.toHaveBeenCalled();
    expect(storage).not.toHaveBeenCalled();
    storage.mockRestore();
  });
  it('provides localized descriptions, gallery, reputation and reserved status without mutating data', async () => {
    const items = await createPreviewSession().source.getListings('es_419');
    const details = getMockListingDetails(items[0]!, 'es_419')!;
    expect(details.seller).toMatchObject({ name: 'Camila Rojas', rating: 4.8, deliveries: 12 });
    expect(details.gallery).toHaveLength(2);
    expect(details.paragraphs[0]).toContain('Calculadora científica');
    details.gallery[0]!.alt = 'Changed';
    expect(getMockListingDetails(items[0]!, 'en_US')?.seller.name).toBe('Camila Rojas');
    expect(getMockListingDetails(items[0]!, 'en_US')?.gallery[0]?.alt).toBe(
      'Calculadora científica',
    );
    expect(getMockListingDetails(items[0]!, 'en_US')?.paragraphs[0]).toContain(
      'Scientific calculator',
    );
    expect(items[1]?.status).toBe('reserved');
    expect(getMockListingDetails({ ...items[0]!, id: 'unknown' }, 'es_419')).toBeNull();
  });
  it('refuses mock reads, mutations, undo and details when DEV is false', async () => {
    const session = createPreviewSession();
    const item = (await session.source.getListings('es_419'))[0]!;
    await session.remove(item.id);
    vi.stubEnv('DEV', false);
    await expect(session.source.getListings('es_419')).rejects.toThrow('Development-only');
    await expect(session.source.setSaved(item.id, true)).rejects.toThrow('Development-only');
    await expect(session.remove('mock-book')).rejects.toThrow('Development-only');
    await expect(session.undo()).rejects.toThrow('Development-only');
    expect(() => getMockListingDetails(item, 'es_419')).toThrow('Development-only');
  });
});

import { effectScope, type EffectScope } from 'vue';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createMockCatalogSource } from '@/mocks/catalog';
import type { CatalogSource, CatalogListing } from './types';
import { useCatalog } from './useCatalog';

const scopes: EffectScope[] = [];
function mount(source: CatalogSource = createMockCatalogSource()) {
  const scope = effectScope();
  scopes.push(scope);
  return scope.run(() => useCatalog(source))!;
}
afterEach(() => {
  scopes.forEach((scope) => scope.stop());
  scopes.length = 0;
});
describe('catalog presentation with an injected data source', () => {
  it('loads the three official example items in newest order', async () => {
    const catalog = mount();
    await catalog.load('es_419');
    expect(catalog.visible.value.map((item) => item.price)).toEqual([65, 35, 80]);
    expect(catalog.loading.value).toBe(false);
    expect(catalog.loadError.value).toBe(false);
  });
  it('applies search only on submission and ignores accents/case', async () => {
    const catalog = mount();
    await catalog.load('es_419');
    catalog.query.value = ' AUDIFONOS ';
    expect(catalog.visible.value).toHaveLength(3);
    catalog.search();
    expect(catalog.visible.value[0]?.id).toBe('mock-headphones');
  });
  it('combines campus, categories, type, condition and price only when applied', async () => {
    const catalog = mount();
    await catalog.load('es_419');
    Object.assign(catalog.draft, {
      campus: 'Monterrico',
      categories: ['books', 'calculators'],
      offerType: 'product',
      condition: 'likeNew',
      minPrice: '40',
      maxPrice: '70',
    });
    expect(catalog.visible.value).toHaveLength(3);
    expect(catalog.applyFilters()).toBe(true);
    expect(catalog.visible.value.map((item) => item.id)).toEqual(['mock-calculator']);
  });
  it.each([
    { minPrice: '80', maxPrice: '20' },
    { minPrice: '-1', maxPrice: '' },
    { minPrice: 'no', maxPrice: '' },
    { minPrice: '0', maxPrice: 'Infinity' },
    { minPrice: 90, maxPrice: 20 },
  ])('rejects invalid ranges without destroying the last applied state %j', async (range) => {
    const catalog = mount();
    await catalog.load('es_419');
    Object.assign(catalog.draft, range);
    expect(catalog.applyFilters()).toBe(false);
    expect(catalog.invalidRange.value).toBe(true);
    expect(catalog.visible.value).toHaveLength(3);
  });
  it('shows no results and clears all filters and the query', async () => {
    const catalog = mount();
    await catalog.load('es_419');
    catalog.query.value = 'absent';
    catalog.search();
    expect(catalog.visible.value).toHaveLength(0);
    catalog.clearFilters();
    expect(catalog.visible.value).toHaveLength(3);
    expect(catalog.query.value).toBe('');
  });
  it('sorts by price without mutating the source list', async () => {
    const catalog = mount();
    await catalog.load('es_419');
    catalog.sort.value = 'priceLow';
    expect(catalog.visible.value.map((item) => item.price)).toEqual([35, 65, 80]);
    catalog.sort.value = 'priceHigh';
    expect(catalog.visible.value.map((item) => item.price)).toEqual([80, 65, 35]);
    expect(catalog.listings.value.map((item) => item.price)).toEqual([65, 35, 80]);
  });
  it('updates favorites through the provider and prevents duplicate writes', async () => {
    const source = createMockCatalogSource();
    const setSaved = vi.spyOn(source, 'setSaved');
    const catalog = mount(source);
    await catalog.load('es_419');
    await Promise.all([catalog.toggleSaved('mock-book'), catalog.toggleSaved('mock-book')]);
    expect(setSaved).toHaveBeenCalledTimes(1);
    expect(catalog.listings.value.find((item) => item.id === 'mock-book')?.saved).toBe(true);
  });
  it('shows a load failure rather than a false empty/success state', async () => {
    const catalog = mount({
      getListings: async () => {
        throw new Error('failure');
      },
      setSaved: async () => {},
    });
    await catalog.load('es_419');
    expect(catalog.loadError.value).toBe(true);
    expect(catalog.loading.value).toBe(false);
  });
  it('does not report a failed favorite as saved', async () => {
    const source = createMockCatalogSource();
    source.setSaved = async () => {
      throw new Error('failure');
    };
    const catalog = mount(source);
    await catalog.load('es_419');
    await catalog.toggleSaved('mock-book');
    expect(catalog.saveError.value).toBe(true);
    expect(catalog.savingIds.value.size).toBe(0);
    expect(catalog.listings.value.find((item) => item.id === 'mock-book')?.saved).toBe(false);
  });
  it('ignores an outdated load when the language changes quickly', async () => {
    let resolveFirst!: (items: CatalogListing[]) => void;
    const source = createMockCatalogSource();
    const localized = await source.getListings('en_US');
    source.getListings = vi
      .fn()
      .mockImplementationOnce(
        () =>
          new Promise<CatalogListing[]>((resolve) => {
            resolveFirst = resolve;
          }),
      )
      .mockResolvedValueOnce(localized);
    const catalog = mount(source);
    const first = catalog.load('es_419');
    await catalog.load('en_US');
    resolveFirst([]);
    await first;
    expect(catalog.listings.value[0]?.title).toBe('Scientific calculator');
  });
});

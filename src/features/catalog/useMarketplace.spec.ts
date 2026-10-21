import { effectScope } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useMarketplace } from './useMarketplace';
import { marketplaceService } from '@/services/marketplaceService';
vi.mock('@/services/marketplaceService', () => ({
  marketplaceService: {
    listingsPage: vi.fn(),
    favorites: vi.fn(),
    favoritesPage: vi.fn(),
    ownListingsPage: vi.fn(),
    ownListings: vi.fn(),
    setFavorite: vi.fn(),
  },
}));
const item = (id: string, saved = false) => ({ id, title: id, saved }) as never;
const page = (rows: unknown[], total: number | null = null) => ({ items: rows as never[], total });
let scope: ReturnType<typeof effectScope>;
beforeEach(() => {
  scope = effectScope();
  vi.resetAllMocks();
  vi.mocked(marketplaceService.favoritesPage).mockResolvedValue(page([]));
  vi.mocked(marketplaceService.setFavorite).mockResolvedValue();
});
afterEach(() => scope.stop());
describe('real collection state', () => {
  it('uses favorite state returned with each listing without downloading favorites', async () => {
    vi.mocked(marketplaceService.listingsPage).mockResolvedValue(
      page([item('a'), item('b', true)], 2),
    );

    const state = scope.run(() =>
      useMarketplace('catalog', () => ({ q: 'book', campus: 'Villa', category: 'Libros' })),
    )!;
    await state.load();
    expect(marketplaceService.listingsPage).toHaveBeenCalledWith({
      q: 'book',
      campus: 'Villa',
      category: 'Libros',
      limit: 24,
      offset: 0,
    });
    expect(state.listings.value.map((row) => row.saved)).toEqual([false, true]);
    expect(state.total.value).toBe(2);
    expect(marketplaceService.favorites).not.toHaveBeenCalled();
  });
  it('loads subsequent pages with offset and resets offset on a new search', async () => {
    vi.mocked(marketplaceService.listingsPage)
      .mockResolvedValueOnce(page(Array.from({ length: 24 }, (_, index) => item(String(index)))))
      .mockResolvedValueOnce(page([item('24')]))
      .mockResolvedValueOnce(page([]));
    const state = scope.run(() => useMarketplace('catalog'))!;
    await state.load();
    expect(state.more.value).toBe(true);
    await state.load(true);
    expect(state.listings.value).toHaveLength(25);
    expect(marketplaceService.listingsPage).toHaveBeenNthCalledWith(2, { limit: 24, offset: 24 });
    await state.load();
    expect(marketplaceService.listingsPage).toHaveBeenNthCalledWith(3, { limit: 24, offset: 0 });
    expect(state.more.value).toBe(false);
  });
  it('ignores an obsolete slow response after filters change', async () => {
    let resolve!: (value: ReturnType<typeof page>) => void;
    vi.mocked(marketplaceService.listingsPage)
      .mockImplementationOnce(
        () =>
          new Promise((done) => {
            resolve = done;
          }),
      )
      .mockResolvedValueOnce(page([item('new')]));
    const state = scope.run(() => useMarketplace('catalog'))!;
    const pending = state.load();
    await state.load();
    resolve(page([item('old')]));
    await pending;
    expect(state.listings.value[0]?.id).toBe('new');
  });
  it('shows error and keeps a removed item available for retrying undo', async () => {
    vi.mocked(marketplaceService.favoritesPage)
      .mockResolvedValueOnce(page([item('saved', true)], 1))
      .mockResolvedValueOnce(page([], 0));
    const state = scope.run(() => useMarketplace('saved'))!;
    await state.load();
    await state.toggleSaved(state.listings.value[0]!);
    expect(state.removed.value?.id).toBe('saved');
    expect(state.listings.value).toHaveLength(0);
    vi.mocked(marketplaceService.setFavorite).mockRejectedValueOnce(new Error('Network'));
    await state.undo();
    expect(state.actionError.value).toBe(true);
    expect(state.removed.value?.id).toBe('saved');
    vi.mocked(marketplaceService.favoritesPage).mockResolvedValueOnce(
      page([item('saved', true)], 1),
    );
    await state.undo();
    expect(state.removed.value).toBeNull();
    expect(state.listings.value).toHaveLength(1);
    expect(marketplaceService.setFavorite).toHaveBeenLastCalledWith('saved', true);
  });
  it('leaves favorite state unchanged after a rejected mutation', async () => {
    vi.mocked(marketplaceService.listingsPage).mockResolvedValue(page([item('a')]));
    vi.mocked(marketplaceService.setFavorite).mockRejectedValueOnce(new Error('failed'));
    const state = scope.run(() => useMarketplace('catalog'))!;
    await state.load();
    await state.toggleSaved(state.listings.value[0]!);
    expect(state.listings.value[0]?.saved).toBe(false);
    expect(state.actionError.value).toBe(true);
    expect(state.saving.value.size).toBe(0);
  });
  it('shows a recoverable loading failure rather than inventing an empty result', async () => {
    vi.mocked(marketplaceService.ownListingsPage)
      .mockRejectedValueOnce(new Error('failed'))
      .mockResolvedValueOnce(page([], 0));
    const state = scope.run(() => useMarketplace('own'))!;
    await state.load();
    expect(state.error.value).toBe(true);
    expect(state.loading.value).toBe(false);
    await state.load();
    expect(state.error.value).toBe(false);
    expect(state.listings.value).toHaveLength(0);
  });
});

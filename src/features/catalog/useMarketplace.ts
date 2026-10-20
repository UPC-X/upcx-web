import { onScopeDispose, ref } from 'vue';
import { marketplaceService, type ListingQuery } from '@/services/marketplaceService';
import type { Listing } from '@/types/marketplace';
export type CollectionMode = 'catalog' | 'saved' | 'own';
export function useMarketplace(mode: CollectionMode, query: () => ListingQuery = () => ({})) {
  const listings = ref<Listing[]>([]),
    loading = ref(false),
    error = ref(false),
    actionError = ref(false);
  const more = ref(false),
    total = ref<number | null>(null),
    saving = ref(new Set<string>()),
    removed = ref<Listing | null>(null);
  let version = 0,
    offset = 0,
    disposed = false;
  onScopeDispose(() => {
    disposed = true;
    version++;
  });
  const limit = 24;
  async function favoriteIds() {
    const ids = new Set<string>();
    for (let start = 0; ; start += 100) {
      const page = await marketplaceService.favorites({ limit: 100, offset: start });
      page.forEach((item) => ids.add(item.id));
      if (page.length < 100) return ids;
    }
  }
  async function fetchPage(start: number) {
    if (mode === 'saved') {
      return { items: await marketplaceService.favorites({ limit, offset: start }), total: null };
    }
    if (mode === 'own') {
      return { items: await marketplaceService.ownListings({ limit, offset: start }), total: null };
    }
    return marketplaceService.listingsPage({ ...query(), limit, offset: start });
  }
  async function load(append = false) {
    const request = ++version;
    const start = append ? offset : 0;
    loading.value = true;
    error.value = false;
    if (!append) {
      listings.value = [];
      more.value = false;
    }
    try {
      const [result, favorites] = await Promise.all([
        fetchPage(start),
        mode === 'catalog' ? favoriteIds() : Promise.resolve(new Set<string>()),
      ]);
      if (request !== version || disposed) return;
      const page = result.items;
      total.value = result.total;
      const rows =
        mode === 'catalog'
          ? page.map((item) => ({ ...item, saved: favorites.has(item.id) }))
          : page;
      listings.value = append
        ? [
            ...listings.value,
            ...rows.filter((item) => !listings.value.some((previous) => previous.id === item.id)),
          ]
        : rows;
      offset = start + page.length;
      more.value = page.length === limit;
    } catch {
      if (request === version) error.value = true;
    } finally {
      if (request === version) loading.value = false;
    }
  }
  async function toggleSaved(item: Listing) {
    if (saving.value.has(item.id)) return;
    saving.value.add(item.id);
    actionError.value = false;
    try {
      await marketplaceService.setFavorite(item.id, !item.saved);
      if (disposed) return;
      if (mode === 'saved') {
        removed.value = item;
        await load();
      } else
        listings.value = listings.value.map((row) =>
          row.id === item.id ? { ...row, saved: !item.saved } : row,
        );
    } catch {
      if (!disposed) actionError.value = true;
    } finally {
      saving.value.delete(item.id);
    }
  }
  async function undo() {
    const item = removed.value;
    if (!item || saving.value.has(item.id)) return;
    saving.value.add(item.id);
    actionError.value = false;
    try {
      await marketplaceService.setFavorite(item.id, true);
      if (!disposed) {
        removed.value = null;
        await load();
      }
    } catch {
      if (!disposed) actionError.value = true;
    } finally {
      saving.value.delete(item.id);
    }
  }
  return {
    listings,
    loading,
    error,
    actionError,
    more,
    total,
    saving,
    removed,
    load,
    toggleSaved,
    undo,
  };
}

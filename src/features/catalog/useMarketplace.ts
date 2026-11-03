import { onScopeDispose, ref } from 'vue';
import { marketplaceService, type ListingQuery } from '@/services/marketplaceService';
import { currentStudent, onSessionCleared } from '@/services/authService';
import { onListingsChanged } from '@/services/listingChanges';
import { acceptLanguage } from '@/i18n';
import type { Listing } from '@/types/marketplace';
type Page = { items: Listing[]; total: number | null };
const pages = new Map<string, Page & { at: number }>();
const pending = new Map<string, Promise<Page>>();
let cacheGeneration = 0;
function clearPages() {
  pages.clear();
  pending.clear();
  cacheGeneration++;
}
onSessionCleared(clearPages);
onListingsChanged(clearPages);
const CACHE_TTL = 60_000;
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
  const unlisten = onSessionCleared(() => {
    version++;
    listings.value = [];
    removed.value = null;
  });
  onScopeDispose(() => {
    unlisten();
    disposed = true;
    version++;
  });
  const limit = 24;
  let loadedKey = '';
  function key(start = 0) {
    return JSON.stringify([currentStudent.value?.id, acceptLanguage(), mode, query(), start]);
  }
  async function fetchPage(start: number) {
    if (mode === 'saved') return marketplaceService.favoritesPage({ limit, offset: start });
    if (mode === 'own')
      return marketplaceService.ownListingsPage({ status: query().status, limit, offset: start });
    return marketplaceService.listingsPage({ ...query(), limit, offset: start });
  }
  async function load(append = false) {
    const request = ++version;
    const start = append ? offset : 0;
    const requestKey = key(start);
    const cached = pages.get(requestKey);
    const firstVisit = !loadedKey;
    if (!append && loadedKey !== requestKey) {
      listings.value = cached?.items ?? [];
      total.value = cached?.total ?? null;
      offset = listings.value.length;
      more.value = cached
        ? cached.total === null
          ? offset === limit
          : offset < cached.total
        : false;
    }
    loadedKey = requestKey;
    error.value = false;
    // A deal can reserve or sell an own or saved listing from a chat, so those lists always ask again.
    if (mode === 'catalog' && !append && firstVisit && cached && Date.now() - cached.at < CACHE_TTL)
      return;
    loading.value = !listings.value.length;
    try {
      let inflight = pending.get(requestKey);
      if (!inflight) {
        const epoch = cacheGeneration;
        inflight = fetchPage(start)
          .then((page) => {
            if (epoch === cacheGeneration) {
              if (pages.size >= 20) pages.delete(pages.keys().next().value!);
              pages.set(requestKey, { ...page, at: Date.now() });
            }
            return page;
          })
          .finally(() => {
            if (pending.get(requestKey) === inflight) pending.delete(requestKey);
          });
        pending.set(requestKey, inflight);
      }
      const result = await inflight;
      if (request !== version || disposed) return;
      const page = result.items;
      total.value = result.total;
      const rows = page;
      listings.value = append
        ? [
            ...listings.value,
            ...rows.filter((item) => !listings.value.some((previous) => previous.id === item.id)),
          ]
        : rows;
      offset = start + page.length;
      more.value = result.total === null ? page.length === limit : offset < result.total;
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
    const previous = listings.value;
    const wasSaved = item.saved;
    listings.value =
      mode === 'saved'
        ? previous.filter((row) => row.id !== item.id)
        : previous.map((row) => (row.id === item.id ? { ...row, saved: !wasSaved } : row));
    if (mode === 'saved') removed.value = item;
    try {
      await marketplaceService.setFavorite(item.id, !wasSaved);
      if (!disposed && mode === 'saved') await load();
    } catch {
      if (!disposed) {
        listings.value = previous;
        if (removed.value?.id === item.id) removed.value = null;
        actionError.value = true;
      }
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

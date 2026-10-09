import { computed, onScopeDispose, reactive, ref } from 'vue';
import type { AppLocale } from '@/i18n';
import { emptyFilters, type CatalogSource, type CatalogSort, type CatalogListing } from './types';

const normalize = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
// Vue converts input[type=number] v-model values into numbers after editing.
const priceBound = (value: string | number, fallback: number) =>
  String(value).trim() === '' ? fallback : Number(value);
export function useCatalog(source: CatalogSource) {
  const listings = ref<CatalogListing[]>([]);
  const loading = ref(false);
  const loadError = ref(false);
  const saveError = ref(false);
  const query = ref('');
  const appliedQuery = ref('');
  const draft = reactive(emptyFilters());
  const applied = ref(emptyFilters());
  const draftSort = ref<CatalogSort>('recent');
  const sort = ref<CatalogSort>('recent');
  const invalidRange = ref(false);
  const savingIds = ref(new Set<string>());
  let requestVersion = 0;
  onScopeDispose(() => {
    requestVersion++;
  });

  async function load(locale: AppLocale) {
    const version = ++requestVersion;
    loading.value = true;
    loadError.value = false;
    try {
      const result = await source.getListings(locale);
      if (version === requestVersion) listings.value = result;
    } catch {
      if (version === requestVersion) loadError.value = true;
    } finally {
      if (version === requestVersion) loading.value = false;
    }
  }
  function search() {
    appliedQuery.value = query.value.trim();
  }
  function applyFilters() {
    const min = priceBound(draft.minPrice, 0);
    const max = priceBound(draft.maxPrice, Infinity);
    invalidRange.value =
      !Number.isFinite(min) ||
      min < 0 ||
      Number.isNaN(max) ||
      max < min ||
      max < 0 ||
      (String(draft.maxPrice).trim() !== '' && !Number.isFinite(max));
    if (invalidRange.value) return false;
    applied.value = { ...draft, categories: [...draft.categories] };
    return true;
  }
  function clearFilters() {
    Object.assign(draft, emptyFilters());
    applied.value = emptyFilters();
    query.value = '';
    appliedQuery.value = '';
    invalidRange.value = false;
  }
  const visible = computed(() => {
    const filters = applied.value;
    const min = priceBound(filters.minPrice, 0);
    const max = priceBound(filters.maxPrice, Infinity);
    return listings.value
      .filter(
        (item) =>
          (!appliedQuery.value || normalize(item.title).includes(normalize(appliedQuery.value))) &&
          (!filters.campus || item.campus === filters.campus) &&
          (!filters.categories.length || filters.categories.includes(item.category)) &&
          (!filters.offerType || item.offerType === filters.offerType) &&
          (!filters.condition || item.condition === filters.condition) &&
          item.price >= min &&
          item.price <= max,
      )
      .sort((a, b) =>
        sort.value === 'priceLow'
          ? a.price - b.price
          : sort.value === 'priceHigh'
            ? b.price - a.price
            : b.createdAt - a.createdAt,
      );
  });
  async function toggleSaved(id: string) {
    const item = listings.value.find((entry) => entry.id === id);
    if (!item || savingIds.value.has(id)) return;
    const saved = !item.saved;
    savingIds.value.add(id);
    saveError.value = false;
    try {
      await source.setSaved(id, saved);
      listings.value = listings.value.map((entry) =>
        entry.id === id ? { ...entry, saved } : entry,
      );
    } catch {
      saveError.value = true;
    } finally {
      savingIds.value.delete(id);
    }
  }
  return {
    listings,
    loading,
    loadError,
    saveError,
    query,
    appliedQuery,
    draft,
    draftSort,
    sort,
    invalidRange,
    savingIds,
    visible,
    load,
    search,
    applyFilters,
    clearFilters,
    toggleSaved,
  };
}

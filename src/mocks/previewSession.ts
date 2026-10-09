import { readonly, ref } from 'vue';
import type { CatalogSource } from '@/features/catalog/types';
import { createMockCatalogSource } from './catalog';

// This session is for sample UI data, never an authentication session.
// Lazy preview routes are its only application consumers. Reload discards everything.
export function createPreviewSession(initialSaved = ['mock-calculator', 'mock-book']) {
  const catalog = createMockCatalogSource(initialSaved);
  const revision = ref(0);
  const lastRemoved = ref<string | null>(null);
  const source: CatalogSource = {
    getListings: (locale) => catalog.getListings(locale),
    async setSaved(id, saved) {
      await catalog.setSaved(id, saved);
      if (saved && lastRemoved.value === id) lastRemoved.value = null;
      revision.value++;
    },
  };
  return {
    source,
    revision: readonly(revision),
    lastRemoved: readonly(lastRemoved),
    async remove(id: string) {
      const listing = (await source.getListings('es_419')).find((item) => item.id === id);
      if (!listing?.saved) return;
      await source.setSaved(id, false);
      lastRemoved.value = id;
    },
    async undo() {
      const id = lastRemoved.value;
      if (!id) return;
      await source.setSaved(id, true);
    },
  };
}
export const previewSession = createPreviewSession();

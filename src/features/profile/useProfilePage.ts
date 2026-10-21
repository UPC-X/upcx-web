import { onScopeDispose, ref, shallowRef } from 'vue';
import { ApiError } from '@/services/apiClient';

export const PROFILE_PAGE_SIZE = 20;
export function useProfilePage<T extends { id: string }>(
  fetchPage: (
    limit: number,
    offset: number,
    signal: AbortSignal,
  ) => Promise<T[] | { items: T[]; total: number | null }>,
) {
  const rows = shallowRef<T[]>([]),
    loading = ref(false),
    more = ref(false),
    total = ref<number | null>(null);
  const error = ref<number | null>(null);
  let controller: AbortController | undefined,
    generation = 0,
    offset = 0;
  let disposed = false,
    failedAppend = false;
  async function load(append = false) {
    if (disposed || (append && loading.value)) return;
    controller?.abort();
    controller = new AbortController();
    const version = ++generation;
    const start = append ? offset : 0;
    loading.value = true;
    error.value = null;
    failedAppend = append;
    if (!append) {
      rows.value = [];
      more.value = false;
    }
    try {
      const result = await fetchPage(PROFILE_PAGE_SIZE, start, controller.signal);
      const page = Array.isArray(result) ? result : result.items;
      if (disposed || version !== generation) return;
      rows.value = [
        ...new Map((append ? [...rows.value, ...page] : page).map((row) => [row.id, row])).values(),
      ];
      // Advance by the server page, even when records overlap after new activity.
      offset = start + page.length;
      total.value = Array.isArray(result) ? null : result.total;
      more.value = total.value === null ? page.length === PROFILE_PAGE_SIZE : offset < total.value;
    } catch (cause) {
      if (!disposed && version === generation) {
        error.value = cause instanceof ApiError ? cause.status : 0;
        if ([401, 403, 404].includes(error.value)) {
          rows.value = [];
          more.value = false;
        }
      }
    } finally {
      if (!disposed && version === generation) loading.value = false;
    }
  }
  onScopeDispose(() => {
    disposed = true;
    generation++;
    controller?.abort();
    rows.value = [];
  });
  return { rows, loading, more, total, error, load, retry: () => load(failedAppend) };
}

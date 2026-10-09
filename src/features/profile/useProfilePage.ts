import { onScopeDispose, ref, shallowRef } from 'vue';
import { ApiError } from '@/services/apiClient';

export const PROFILE_PAGE_SIZE = 20;
export function useProfilePage<T extends { id: string }>(
  fetchPage: (limit: number, offset: number, signal: AbortSignal) => Promise<T[]>,
) {
  const rows = shallowRef<T[]>([]),
    loading = ref(false),
    more = ref(false);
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
      const page = await fetchPage(PROFILE_PAGE_SIZE, start, controller.signal);
      if (disposed || version !== generation) return;
      rows.value = [
        ...new Map((append ? [...rows.value, ...page] : page).map((row) => [row.id, row])).values(),
      ];
      // Advance by the server page, even when records overlap after new activity.
      offset = start + page.length;
      more.value = page.length === PROFILE_PAGE_SIZE;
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
  return { rows, loading, more, error, load, retry: () => load(failedAppend) };
}

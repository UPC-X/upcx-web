import { onScopeDispose, ref, shallowRef, watch } from 'vue';
import { notificationService } from '@/services/notificationService';
import { refreshUnread } from '@/features/chats/unreadStore';
import type { Notification } from '@/types/notification';
export const NOTIFICATIONS_PAGE_SIZE = 30;
export function useNotifications() {
  const rows = shallowRef<Notification[]>([]);
  const unreadOnly = ref(false),
    loading = ref(false),
    error = ref(false),
    actionError = ref(false);
  const more = ref(false),
    total = ref<number | null>(null),
    marking = ref(false);
  let disposed = false,
    generation = 0,
    offset = 0;
  let controller: AbortController | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  function schedule() {
    clearTimeout(timer);
    if (!disposed)
      timer = setTimeout(() => {
        if (document.visibilityState === 'visible') void load();
        else schedule();
      }, 30000);
  }
  async function load(append = false, afterMutation = false) {
    if (disposed || (marking.value && !afterMutation) || (append && loading.value)) return;
    clearTimeout(timer);
    controller?.abort();
    controller = new AbortController();
    const version = ++generation,
      start = append ? offset : 0;
    loading.value = true;
    error.value = false;
    try {
      const page = await notificationService.notifications(
        {
          limit: NOTIFICATIONS_PAGE_SIZE,
          offset: start,
          ...(unreadOnly.value ? { unread: true } : {}),
        },
        controller.signal,
      );
      if (disposed || version !== generation) return;
      rows.value = [
        ...new Map(
          (append ? [...rows.value, ...page.items] : page.items).map((row) => [row.id, row]),
        ).values(),
      ];
      offset = start + page.items.length;
      total.value = page.total;
      more.value =
        page.total === null ? page.items.length === NOTIFICATIONS_PAGE_SIZE : offset < page.total;
    } catch {
      if (!disposed && version === generation) error.value = true;
    } finally {
      if (!disposed && version === generation) {
        loading.value = false;
        schedule();
      }
    }
  }
  async function markRead(ids?: string[]) {
    if (disposed || marking.value || ids?.length === 0) return;
    clearTimeout(timer);
    controller?.abort();
    generation++;
    loading.value = false;
    marking.value = true;
    actionError.value = false;
    try {
      await notificationService.markRead(ids);
      await refreshUnread(true);
      if (disposed) return;
      if (unreadOnly.value) await load(false, true);
      else {
        const now = new Date().toISOString();
        rows.value = rows.value.map((row) =>
          !row.readAt && (!ids || ids.includes(row.id)) ? { ...row, readAt: now } : row,
        );
      }
    } catch {
      if (!disposed) actionError.value = true;
    } finally {
      if (!disposed) {
        marking.value = false;
        schedule();
      }
    }
  }
  watch(unreadOnly, () => {
    rows.value = [];
    more.value = false;
    void load();
  });
  onScopeDispose(() => {
    disposed = true;
    generation++;
    clearTimeout(timer);
    controller?.abort();
    rows.value = [];
  });
  return { rows, unreadOnly, loading, error, actionError, marking, more, total, load, markRead };
}

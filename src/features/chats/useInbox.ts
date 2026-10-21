import { onScopeDispose, ref, shallowRef, watch } from 'vue';
import { chatService, type ConversationQuery } from '@/services/chatService';
import type { ConversationSummary } from '@/types/chat';
export function useInbox(query: () => ConversationQuery = () => ({})) {
  const unreadOnly = ref(false),
    total = ref<number | null>(null);
  const conversations = shallowRef<ConversationSummary[]>([]);
  const loading = ref(false),
    error = ref(false),
    more = ref(false);
  let disposed = false,
    generation = 0,
    nextOffset = 0,
    controller: AbortController | undefined;
  async function load(append = false) {
    if (disposed || (append && loading.value)) return;
    const version = ++generation;
    controller?.abort();
    controller = new AbortController();
    loading.value = true;
    error.value = false;
    const offset = append ? nextOffset : 0;
    try {
      const result = await chatService.conversationsPage(30, offset, controller.signal, {
        ...query(),
        ...(unreadOnly.value ? { unread: true } : {}),
      });
      const page = result.items;
      if (disposed || version !== generation) return;
      const combined = append ? [...conversations.value, ...page] : page;
      conversations.value = [...new Map(combined.map((row) => [row.id, row])).values()];
      nextOffset = offset + page.length;
      total.value = result.total;
      more.value = result.total === null ? page.length === 30 : nextOffset < result.total;
    } catch {
      if (!disposed && version === generation) error.value = true;
    } finally {
      if (!disposed && version === generation) loading.value = false;
    }
  }
  watch(unreadOnly, () => void load());
  onScopeDispose(() => {
    disposed = true;
    generation++;
    controller?.abort();
    conversations.value = [];
  });
  return { conversations, loading, error, more, total, unreadOnly, load };
}

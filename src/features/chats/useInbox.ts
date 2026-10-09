import { onScopeDispose, ref, shallowRef } from 'vue';
import { chatService } from '@/services/chatService';
import type { ConversationSummary } from '@/types/chat';
export function useInbox() {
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
      const page = await chatService.conversations(30, offset, controller.signal);
      if (disposed || version !== generation) return;
      const combined = append ? [...conversations.value, ...page] : page;
      conversations.value = [...new Map(combined.map((row) => [row.id, row])).values()];
      nextOffset = offset + page.length;
      more.value = page.length === 30;
    } catch {
      if (!disposed && version === generation) error.value = true;
    } finally {
      if (!disposed && version === generation) loading.value = false;
    }
  }
  onScopeDispose(() => {
    disposed = true;
    generation++;
    controller?.abort();
    conversations.value = [];
  });
  return { conversations, loading, error, more, load };
}

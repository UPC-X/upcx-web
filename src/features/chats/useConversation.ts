import { onScopeDispose, ref, shallowRef } from 'vue';
import { ApiError } from '@/services/apiClient';
import { chatService } from '@/services/chatService';
import { refreshUnread } from './unreadStore';
import type { Conversation } from '@/types/chat';
export const CHAT_POLL_MS = 5000;
export const MESSAGE_LIMIT = 2000;
export function useConversation(id: string, studentId: string) {
  const conversation = shallowRef<Conversation | null>(null);
  const loading = ref(false),
    sending = ref(false),
    mutating = ref(false),
    error = ref<number | null>(null);
  const sendError = ref(false),
    draft = ref(''),
    failedContent = ref('');
  let disposed = false,
    generation = 0,
    timer: ReturnType<typeof setTimeout> | undefined;
  let readController: AbortController | undefined, sendController: AbortController | undefined;
  let mutationController: AbortController | undefined;
  function stopRead() {
    clearTimeout(timer);
    readController?.abort();
    generation++;
  }
  let markedActivity = '';
  function markRead(row: Conversation) {
    if (!row.unreadCount || markedActivity === row.lastActivityAt) return;
    markedActivity = row.lastActivityAt;
    chatService
      .markRead(row.id)
      .then(refreshUnread)
      .catch(() => {
        markedActivity = '';
      });
  }
  function accept(row: Conversation) {
    if (row.buyerId !== studentId && row.sellerId !== studentId)
      throw new ApiError('Forbidden', 403);
    conversation.value = row;
    error.value = null;
    markRead(row);
  }
  function fail(cause: unknown) {
    const status = cause instanceof ApiError ? cause.status : 0;
    error.value = status;
    if ([401, 403, 404].includes(status)) conversation.value = null;
  }
  function schedule() {
    clearTimeout(timer);
    if (!disposed && ![401, 403, 404].includes(error.value ?? 0)) {
      timer = setTimeout(() => void load(true), CHAT_POLL_MS);
    }
  }
  async function load(quiet = false) {
    if (disposed || sending.value || mutating.value) return;
    stopRead();
    const version = generation;
    readController = new AbortController();
    loading.value = !quiet || !conversation.value;
    try {
      const row = await chatService.conversation(id, readController.signal);
      if (!disposed && version === generation) accept(row);
    } catch (cause) {
      if (!disposed && version === generation) fail(cause);
    } finally {
      if (!disposed && version === generation) {
        loading.value = false;
        schedule();
      }
    }
  }
  async function send() {
    const content = draft.value.trim();
    if (
      disposed ||
      sending.value ||
      mutating.value ||
      !conversation.value ||
      !content ||
      content.length > MESSAGE_LIMIT
    )
      return false;
    stopRead();
    loading.value = false;
    sending.value = true;
    sendError.value = false;
    sendController = new AbortController();
    try {
      const row = await chatService.send(id, content, sendController.signal);
      if (disposed) return false;
      accept(row);
      if (draft.value.trim() === content) draft.value = '';
      failedContent.value = '';
      return true;
    } catch (cause) {
      if (!disposed) {
        sendError.value = true;
        failedContent.value = content;
        if (cause instanceof ApiError && [401, 403, 404].includes(cause.status)) fail(cause);
      }
      return false;
    } finally {
      if (!disposed) {
        sending.value = false;
        schedule();
      }
    }
  }
  async function perform<T>(operation: (signal: AbortSignal) => Promise<T>): Promise<T | null> {
    if (disposed || sending.value || mutating.value || !conversation.value) return null;
    stopRead();
    loading.value = false;
    mutating.value = true;
    mutationController = new AbortController();
    try {
      const result = await operation(mutationController.signal);
      return disposed ? null : result;
    } catch (cause) {
      if (!disposed && cause instanceof ApiError && [401, 403, 404].includes(cause.status))
        fail(cause);
      throw cause;
    } finally {
      if (!disposed) {
        mutating.value = false;
        schedule();
      }
    }
  }
  async function mutate(operation: (signal: AbortSignal) => Promise<Conversation>) {
    return perform(async (signal) => {
      const row = await operation(signal);
      if (!disposed) accept(row);
      return row;
    });
  }
  function dispose() {
    disposed = true;
    stopRead();
    sendController?.abort();
    mutationController?.abort();
    conversation.value = null;
    draft.value = '';
    failedContent.value = '';
  }
  onScopeDispose(dispose);
  return {
    conversation,
    loading,
    sending,
    mutating,
    mutate,
    perform,
    error,
    sendError,
    failedContent,
    draft,
    load,
    send,
    dispose,
  };
}

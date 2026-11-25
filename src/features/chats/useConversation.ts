import { onScopeDispose, ref, shallowRef } from 'vue';
import { ApiError } from '@/services/apiClient';
import { chatService } from '@/services/chatService';
import { refreshUnread } from './unreadStore';
import type { Conversation, Message } from '@/types/chat';
export const CHAT_POLL_MS = 5000;
export const MESSAGE_LIMIT = 2000;
export type AttachmentKind = 'photos' | 'voice-notes';
// A retry may help after these; any other refusal would repeat itself.
const RETRYABLE = ['storage.unavailable', 'request.rate_limited', 'request.timeout'];
// These refuse one action, not the conversation: what was already said stays readable.
const ACTION_REFUSALS = ['contact.closed', 'terms.acceptance_required'];
function refusal(cause: unknown) {
  return cause instanceof ApiError && ACTION_REFUSALS.includes(cause.code ?? '') ? cause.code! : '';
}
function losesAccess(cause: unknown) {
  return cause instanceof ApiError && [401, 403, 404].includes(cause.status) && !refusal(cause);
}
export function useConversation(id: string, studentId: string, onRead?: () => void) {
  const conversation = shallowRef<Conversation | null>(null);
  const loading = ref(false),
    sending = ref(false),
    mutating = ref(false),
    error = ref<number | null>(null);
  const sendError = ref(false),
    draft = ref(''),
    failedContent = ref(''),
    sendRefusal = ref('');
  /** The earlier message the next one answers. */
  const replyingTo = shallowRef<Message | null>(null);
  /** The photo or voice note that could not be sent, kept for a retry with the same key. */
  const failedAttachment = shallowRef<{
    kind: AttachmentKind;
    file: Blob;
    fields: Record<string, string>;
    code: string;
    retryable: boolean;
  } | null>(null);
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
  let lastChangedAt = Date.now();
  let markedActivity = '';
  // Mutation responses contain only recent messages. Advance this cursor only after an incremental read.
  let messageCursor: string | undefined;
  let attempt: { content: string; clientId: string } | undefined;
  let attachmentAttempt: { file: Blob; clientId: string } | undefined;
  function mergeMessages(old: Message[], next: Message[]) {
    return [...new Map([...old, ...next].map((message) => [message.id, message])).values()].sort(
      (a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id),
    );
  }
  function markRead(row: Conversation) {
    // The detail contract does not include the inbox's unread_count.
    // Opening/refreshing a new activity acknowledges the conversation independently of that counter.
    if (markedActivity === row.lastActivityAt) return;
    markedActivity = row.lastActivityAt;
    chatService
      .markRead(row.id)
      .then(async () => {
        await refreshUnread(true);
        if (!disposed) onRead?.();
      })
      .catch(() => {
        markedActivity = '';
      });
  }
  function accept(row: Conversation) {
    if (row.buyerId !== studentId && row.sellerId !== studentId)
      throw new ApiError('Forbidden', 403);
    conversation.value = {
      ...row,
      messages: mergeMessages(conversation.value?.messages ?? [], row.messages),
    };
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
      const idleFor = Date.now() - lastChangedAt;
      const interval = idleFor < 30_000 ? CHAT_POLL_MS : idleFor < 120_000 ? 15_000 : 30_000;
      timer = setTimeout(() => {
        if (document.visibilityState === 'hidden') schedule();
        else void load(true);
      }, interval);
    }
  }
  async function load(quiet = false) {
    if (disposed || sending.value || mutating.value) return;
    stopRead();
    const version = generation;
    readController = new AbortController();
    loading.value = !quiet || !conversation.value;
    // A newer validator with its messages unread would answer 304 and hide them.
    let validatorAhead = false;
    try {
      const current = conversation.value;
      let row: Conversation;
      let nextCursor = messageCursor;
      if (!current) {
        row = await chatService.conversation(id, readController.signal);
        nextCursor = row.messages.at(-1)?.id;
      } else {
        const signal = readController.signal;
        const updates = async () => {
          let after = messageCursor;
          const messages: Message[] = [];
          for (;;) {
            const page = await chatService.messages(id, after, signal);
            messages.push(...page);
            if (page.length < 100 || signal.aborted) return messages;
            after = page.at(-1)!.id;
          }
        };
        const detail = await chatService.conversation(id, signal, false);
        if (!detail) {
          error.value = null;
          return;
        }
        validatorAhead = true;
        const messages = await updates();
        row = { ...detail, messages };
        nextCursor = messages.at(-1)?.id ?? messageCursor;
      }
      if (!disposed && version === generation) {
        if (row.lastActivityAt !== conversation.value?.lastActivityAt) lastChangedAt = Date.now();
        accept(row);
        messageCursor = nextCursor;
        validatorAhead = false;
      }
    } catch (cause) {
      if (!disposed && version === generation) fail(cause);
    } finally {
      if (validatorAhead) chatService.forgetValidator(id);
      if (!disposed && version === generation) {
        loading.value = false;
        schedule();
      }
    }
  }
  async function send(contentOverride?: string) {
    const content = (contentOverride ?? draft.value).trim();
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
    sendRefusal.value = '';
    sendController = new AbortController();
    if (attempt?.content !== content) attempt = { content, clientId: crypto.randomUUID() };
    const optimisticId = 'pending:' + attempt.clientId;
    const clearsDraft = draft.value.trim() === content;
    const replyTo = replyingTo.value?.id;
    conversation.value = {
      ...conversation.value,
      messages: [
        ...conversation.value.messages,
        {
          id: optimisticId,
          clientId: attempt.clientId,
          conversationId: id,
          senderId: studentId,
          content,
          createdAt: new Date().toISOString(),
          pending: true,
          ...(replyTo ? { replyToId: replyTo } : {}),
        },
      ],
    };
    if (clearsDraft) draft.value = '';
    try {
      const row = await chatService.send(
        id,
        content,
        sendController.signal,
        attempt.clientId,
        replyTo,
      );
      if (disposed || !conversation.value) return false;
      conversation.value = {
        ...conversation.value,
        messages: conversation.value.messages.filter((message) => message.id !== optimisticId),
      };
      if ('messages' in row) accept(row);
      else {
        conversation.value = {
          ...conversation.value,
          messages: mergeMessages(conversation.value.messages, [row]),
          lastActivityAt: row.createdAt,
        };
      }
      lastChangedAt = Date.now();
      failedContent.value = '';
      attempt = undefined;
      if (replyingTo.value?.id === replyTo) replyingTo.value = null;
      return true;
    } catch (cause) {
      if (!disposed) {
        if (conversation.value)
          conversation.value = {
            ...conversation.value,
            messages: conversation.value.messages.filter((message) => message.id !== optimisticId),
          };
        if (clearsDraft && !draft.value) draft.value = content;
        sendError.value = true;
        failedContent.value = content;
        sendRefusal.value = refusal(cause);
        if (losesAccess(cause)) fail(cause);
      }
      return false;
    } finally {
      if (!disposed) {
        sending.value = false;
        schedule();
      }
    }
  }
  /** Sends a photo or a voice note; a retry of the same file keeps its clientId, so the server stores one message. */
  async function sendAttachment(
    kind: AttachmentKind,
    file: Blob,
    fields: Record<string, string> = {},
  ) {
    if (disposed || sending.value || mutating.value || !conversation.value) return false;
    stopRead();
    loading.value = false;
    sending.value = true;
    failedAttachment.value = null;
    sendController = new AbortController();
    if (attachmentAttempt?.file !== file)
      attachmentAttempt = { file, clientId: crypto.randomUUID() };
    const replyTo = replyingTo.value?.id;
    try {
      const message = await chatService.attach(
        id,
        kind,
        file,
        { ...fields, clientId: attachmentAttempt.clientId, ...(replyTo ? { replyTo } : {}) },
        sendController.signal,
      );
      if (disposed || !conversation.value) return false;
      conversation.value = {
        ...conversation.value,
        messages: mergeMessages(conversation.value.messages, [message]),
        lastActivityAt: message.createdAt,
      };
      lastChangedAt = Date.now();
      attachmentAttempt = undefined;
      if (replyingTo.value?.id === replyTo) replyingTo.value = null;
      return true;
    } catch (cause) {
      if (!disposed) {
        const code = cause instanceof ApiError ? (cause.code ?? '') : '';
        failedAttachment.value = {
          kind,
          file,
          fields,
          code,
          retryable: !code || RETRYABLE.includes(code),
        };
        if (losesAccess(cause)) fail(cause);
      }
      return false;
    } finally {
      if (!disposed) {
        sending.value = false;
        schedule();
      }
    }
  }
  async function retryAttachment() {
    const failed = failedAttachment.value;
    return failed ? sendAttachment(failed.kind, failed.file, failed.fields) : false;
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
      if (!disposed && losesAccess(cause)) fail(cause);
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
  function visible() {
    if (document.visibilityState === 'visible' && !disposed) {
      lastChangedAt = Date.now();
      void load(true);
    }
  }
  document.addEventListener('visibilitychange', visible);
  function dispose() {
    disposed = true;
    document.removeEventListener('visibilitychange', visible);
    stopRead();
    sendController?.abort();
    mutationController?.abort();
    conversation.value = null;
    draft.value = '';
    failedContent.value = '';
    replyingTo.value = null;
    failedAttachment.value = null;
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
    sendRefusal,
    draft,
    replyingTo,
    failedAttachment,
    load,
    send,
    sendAttachment,
    retryAttachment,
    dispose,
  };
}

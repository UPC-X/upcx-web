import { effectScope } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useConversation, CHAT_POLL_MS } from './useConversation';
import { chatService } from '@/services/chatService';
import { ApiError } from '@/services/apiClient';
import type { Conversation } from '@/types/chat';
vi.mock('@/services/chatService', () => ({
  chatService: { conversation: vi.fn(), send: vi.fn() },
}));
const row = (ids: string[] = []): Conversation => ({
  id: 'chat',
  listingId: 'listing',
  buyerId: 'buyer',
  sellerId: 'seller',
  sellerName: 'Ana',
  buyerName: 'Bruno',
  title: 'Libro',
  createdAt: '2026-10-08T10:00:00Z',
  lastActivityAt: '2026-10-08T10:00:00Z',
  unreadCount: 0,
  campus: 'Villa',
  price: 12,
  listingStatus: 'available',
  continuous: false,
  deal: null,
  dealHistory: [],
  reviews: [],
  messages: ids.map((id) => ({
    id,
    content: id,
    conversationId: 'chat',
    senderId: 'buyer',
    createdAt: '2026-10-08T10:00:00Z',
  })),
});
let scope: ReturnType<typeof effectScope>;
beforeEach(() => {
  scope = effectScope();
  vi.resetAllMocks();
  vi.useFakeTimers();
  vi.mocked(chatService.conversation).mockResolvedValue(row());
});
afterEach(() => {
  scope.stop();
  vi.useRealTimers();
});
const start = () => scope.run(() => useConversation('chat', 'buyer'))!;
describe('conversation lifecycle', () => {
  it('serializes agreement mutations with polling and message sends, ignoring obsolete reads', async () => {
    const state = start();
    await state.load();
    let resolveRead!: (row: Conversation) => void;
    vi.mocked(chatService.conversation).mockImplementationOnce(
      () =>
        new Promise((done) => {
          resolveRead = done;
        }),
    );
    const old = state.load(true);
    let resolveMutation!: (row: Conversation) => void;
    const operation = vi.fn(
      () =>
        new Promise<Conversation>((done) => {
          resolveMutation = done;
        }),
    );
    const mutation = state.mutate(operation);
    await state.mutate(operation);
    state.draft.value = 'hello';
    await state.send();
    expect(operation).toHaveBeenCalledTimes(1);
    expect(chatService.send).not.toHaveBeenCalled();
    resolveMutation({ ...row(['new']), listingStatus: 'reserved' });
    await mutation;
    resolveRead(row(['old']));
    await old;
    expect(state.conversation.value?.listingStatus).toBe('reserved');
    expect(state.conversation.value?.messages[0]?.id).toBe('new');
    await vi.advanceTimersByTimeAsync(CHAT_POLL_MS);
    expect(chatService.conversation).toHaveBeenCalledTimes(3);
  });
  it('aborts an agreement mutation on leaving and ignores its late response', async () => {
    const state = start();
    await state.load();
    let resolve!: (row: Conversation) => void;
    let signal!: AbortSignal;
    const pending = state.mutate((active) => {
      signal = active;
      return new Promise((done) => {
        resolve = done;
      });
    });
    scope.stop();
    expect(signal.aborted).toBe(true);
    resolve(row());
    await pending;
    expect(state.conversation.value).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('polls without overlap and cancels its timer and requests on disposal', async () => {
    const state = start();
    await state.load();
    await vi.advanceTimersByTimeAsync(CHAT_POLL_MS);
    expect(chatService.conversation).toHaveBeenCalledTimes(2);
    const signal = vi.mocked(chatService.conversation).mock.calls.at(-1)![1]!;
    scope.stop();
    expect(signal.aborted).toBe(true);
    await vi.advanceTimersByTimeAsync(CHAT_POLL_MS * 3);
    expect(chatService.conversation).toHaveBeenCalledTimes(2);
    expect(state.conversation.value).toBeNull();
  });
  it('does not overwrite a send response with an older in-flight poll', async () => {
    const state = start();
    await state.load();
    let resolve!: (row: Conversation) => void;
    vi.mocked(chatService.conversation).mockImplementationOnce(
      () =>
        new Promise((done) => {
          resolve = done;
        }),
    );
    const poll = state.load(true);
    vi.mocked(chatService.send).mockResolvedValue(row(['new']));
    state.draft.value = ' hello ';
    await state.send();
    resolve(row(['old']));
    await poll;
    expect(state.conversation.value?.messages[0]?.id).toBe('new');
    expect(chatService.send).toHaveBeenCalledWith('chat', 'hello', expect.any(AbortSignal));
    expect(state.draft.value).toBe('');
  });
  it('retains the draft after failed send, adds no fictional message and lets the user retry', async () => {
    const state = start();
    await state.load();
    state.draft.value = 'Hello';
    vi.mocked(chatService.send)
      .mockRejectedValueOnce(new Error('Network'))
      .mockResolvedValueOnce(row(['sent']));
    expect(await state.send()).toBe(false);
    expect(state.sendError.value).toBe(true);
    expect(state.failedContent.value).toBe('Hello');
    expect(state.draft.value).toBe('Hello');
    expect(state.conversation.value?.messages).toEqual([]);
    expect(await state.send()).toBe(true);
    expect(state.sendError.value).toBe(false);
    expect(state.failedContent.value).toBe('');
  });
  it('rejects blank/overlong messages and prevents duplicate submits', async () => {
    const state = start();
    await state.load();
    state.draft.value = '  ';
    await state.send();
    state.draft.value = 'x'.repeat(2001);
    await state.send();
    expect(chatService.send).not.toHaveBeenCalled();
    let resolve!: (row: Conversation) => void;
    vi.mocked(chatService.send).mockImplementationOnce(
      () =>
        new Promise((done) => {
          resolve = done;
        }),
    );
    state.draft.value = 'Hola';
    const first = state.send();
    await state.send();
    expect(chatService.send).toHaveBeenCalledTimes(1);
    resolve(row(['new']));
    await first;
  });
  it.each([401, 403, 404])('clears protected detail and stops polling for %s', async (status) => {
    const state = start();
    await state.load();
    vi.mocked(chatService.conversation).mockRejectedValueOnce(new ApiError('Denied', status));
    await state.load(true);
    expect(state.error.value).toBe(status);
    expect(state.conversation.value).toBeNull();
    await vi.advanceTimersByTimeAsync(CHAT_POLL_MS * 3);
    expect(chatService.conversation).toHaveBeenCalledTimes(2);
  });
  it('retains history during a transient polling failure and recovers automatically', async () => {
    vi.mocked(chatService.conversation)
      .mockResolvedValueOnce(row(['old']))
      .mockRejectedValueOnce(new Error('Offline'))
      .mockResolvedValueOnce(row(['old', 'new']));
    const state = start();
    await state.load();
    await vi.advanceTimersByTimeAsync(CHAT_POLL_MS);
    expect(state.error.value).toBe(0);
    expect(state.conversation.value?.messages).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(CHAT_POLL_MS);
    expect(state.error.value).toBeNull();
    expect(state.conversation.value?.messages).toHaveLength(2);
  });
  it('ignores replies after leaving the view, including completed mutations', async () => {
    const state = start();
    await state.load();
    state.draft.value = 'Hola';
    let resolve!: (row: Conversation) => void;
    vi.mocked(chatService.send).mockImplementationOnce(
      () =>
        new Promise((done) => {
          resolve = done;
        }),
    );
    const pending = state.send();
    scope.stop();
    resolve(row(['late']));
    await pending;
    expect(state.conversation.value).toBeNull();
    expect(state.draft.value).toBe('');
    expect(vi.getTimerCount()).toBe(0);
  });
  it('rejects a detail response for another user even if the server erroneously returns it', async () => {
    const state = scope.run(() => useConversation('chat', 'outsider'))!;
    await state.load();
    expect(state.error.value).toBe(403);
    expect(state.conversation.value).toBeNull();
  });
});

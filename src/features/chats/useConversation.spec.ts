import { effectScope } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useConversation, CHAT_POLL_MS } from './useConversation';
import { chatService } from '@/services/chatService';
import { ApiError } from '@/services/apiClient';
import type { Conversation } from '@/types/chat';
vi.mock('@/services/chatService', () => ({
  chatService: {
    forgetValidator: vi.fn(),
    conversation: vi.fn(),
    messages: vi.fn(),
    send: vi.fn(),
    attach: vi.fn(),
    markRead: vi.fn(),
  },
}));
vi.mock('./unreadStore', () => ({ refreshUnread: vi.fn().mockResolvedValue(undefined) }));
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
  contactClosed: false,
  blockedByMe: false,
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
  vi.mocked(chatService.messages).mockResolvedValue([]);
  vi.mocked(chatService.markRead).mockResolvedValue(undefined);
});
afterEach(() => {
  scope.stop();
  vi.useRealTimers();
});
const start = () => scope.run(() => useConversation('chat', 'buyer'))!;
describe('conversation lifecycle', () => {
  it.each(['contact.closed', 'terms.acceptance_required'])(
    'keeps the conversation readable when a message is refused with %s',
    async (code) => {
      const state = start();
      await state.load();
      vi.mocked(chatService.send).mockRejectedValue(new ApiError('Refused', 403, code));
      expect(await state.send('Texto de prueba')).toBe(false);
      expect(state.sendRefusal.value).toBe(code);
      expect(state.sendError.value).toBe(true);
      expect(state.error.value).toBeNull();
      expect(state.conversation.value?.id).toBe('chat');
    },
  );
  it('still loses the conversation when access to it was really denied', async () => {
    const state = start();
    await state.load();
    vi.mocked(chatService.send).mockRejectedValue(new ApiError('Denied', 403));
    await state.send('Texto de prueba');
    expect(state.sendRefusal.value).toBe('');
    expect(state.error.value).toBe(403);
    expect(state.conversation.value).toBeNull();
  });
  it('keeps the conversation when a deal step is refused for a closed contact', async () => {
    const state = start();
    await state.load();
    await expect(
      state.perform(() => Promise.reject(new ApiError('Closed', 403, 'contact.closed'))),
    ).rejects.toThrow('Closed');
    expect(state.conversation.value?.id).toBe('chat');
  });
  it('marks the detail as read without an inbox counter and only once per activity', async () => {
    const state = start();
    await state.load();
    await state.load(true);
    expect(chatService.markRead).toHaveBeenCalledTimes(1);
    vi.mocked(chatService.conversation).mockResolvedValue({
      ...row(),
      lastActivityAt: '2026-10-08T11:00:00Z',
    });
    await state.load(true);
    expect(chatService.markRead).toHaveBeenCalledTimes(2);
    expect(chatService.markRead).toHaveBeenLastCalledWith('chat');
  });
  it('shares a payment message through the idempotent send without overwriting a composed draft', async () => {
    const state = start();
    await state.load();
    state.draft.value = 'Otro mensaje sin enviar';
    const content = 'Mi número es 987654321';
    vi.mocked(chatService.send)
      .mockRejectedValueOnce(new TypeError('offline'))
      .mockResolvedValueOnce(row(['payment']));
    await state.send(content);
    await state.send(content);
    expect(vi.mocked(chatService.send).mock.calls[0]![3]).toBe(
      vi.mocked(chatService.send).mock.calls[1]![3],
    );
    expect(state.draft.value).toBe('Otro mensaje sin enviar');
  });
  it('keeps the read cursor across mutation responses so a truncated recent history cannot skip messages', async () => {
    vi.mocked(chatService.conversation)
      .mockResolvedValueOnce(row(['initial']))
      .mockResolvedValue(row());
    vi.mocked(chatService.send).mockResolvedValue(row(['latest']));
    vi.mocked(chatService.messages).mockResolvedValue(row(['middle', 'latest']).messages);
    const state = start();
    await state.load();
    state.draft.value = 'hello';
    await state.send();
    await state.load(true);
    expect(chatService.messages).toHaveBeenCalledWith('chat', 'initial', expect.any(AbortSignal));
    expect(state.conversation.value?.messages).toHaveLength(3);
  });
  it('polls only new message pages, preserving history and using the last message as cursor', async () => {
    vi.mocked(chatService.conversation)
      .mockResolvedValueOnce(row(['initial']))
      .mockResolvedValue(row());
    const firstPage = Array.from({ length: 100 }, (_, index) => ({
      ...row(['message']).messages[0]!,
      id: `page-${String(index).padStart(3, '0')}`,
      createdAt: '2026-10-08T11:00:00Z',
    }));
    vi.mocked(chatService.messages)
      .mockResolvedValueOnce(firstPage)
      .mockResolvedValueOnce([{ ...firstPage[0]!, id: 'last', createdAt: '2026-10-08T12:00:00Z' }]);
    const state = start();
    await state.load();
    await state.load(true);
    expect(chatService.conversation).toHaveBeenLastCalledWith(
      'chat',
      expect.any(AbortSignal),
      false,
    );
    expect(chatService.messages).toHaveBeenNthCalledWith(
      1,
      'chat',
      'initial',
      expect.any(AbortSignal),
    );
    expect(chatService.messages).toHaveBeenNthCalledWith(
      2,
      'chat',
      'page-099',
      expect.any(AbortSignal),
    );
    expect(state.conversation.value?.messages).toHaveLength(102);
    expect(state.conversation.value?.messages.at(-1)?.id).toBe('last');
  });

  it('reuses clientId when retrying unchanged content and gives edited content a new identity', async () => {
    const state = start();
    await state.load();
    state.draft.value = 'hello';
    vi.mocked(chatService.send).mockRejectedValue(new Error('offline'));
    await state.send();
    await state.send();
    const first = vi.mocked(chatService.send).mock.calls[0]![3];
    expect(first).toMatch(/^[0-9a-f-]{36}$/);
    expect(vi.mocked(chatService.send).mock.calls[1]![3]).toBe(first);
    state.draft.value = 'edited';
    await state.send();
    expect(vi.mocked(chatService.send).mock.calls[2]![3]).not.toBe(first);
  });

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
    expect(chatService.send).toHaveBeenCalledWith(
      'chat',
      'hello',
      expect.any(AbortSignal),
      expect.any(String),
      undefined,
    );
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
    vi.mocked(chatService.messages).mockResolvedValueOnce(row(['new']).messages);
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
  it('skips message downloads on a 304 and pauses polling in a hidden tab', async () => {
    const state = start();
    await state.load();
    vi.mocked(chatService.conversation).mockResolvedValue(null);
    await state.load(true);
    expect(chatService.messages).not.toHaveBeenCalled();
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    const count = vi.mocked(chatService.conversation).mock.calls.length;
    await vi.advanceTimersByTimeAsync(30_000);
    expect(chatService.conversation).toHaveBeenCalledTimes(count);
    vi.restoreAllMocks();
  });
  it('shows a pending message immediately and reconciles the single-message response', async () => {
    const state = start();
    await state.load();
    let finish!: (message: import('@/types/chat').Message) => void;
    vi.mocked(chatService.send).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    state.draft.value = 'Instantáneo';
    const sending = state.send();
    expect(state.conversation.value?.messages[0]).toMatchObject({
      content: 'Instantáneo',
      pending: true,
    });
    expect(state.draft.value).toBe('');
    finish({ ...row(['saved']).messages[0]!, content: 'Instantáneo' });
    await sending;
    expect(state.conversation.value?.messages).toHaveLength(1);
    expect(state.conversation.value?.messages[0]?.id).toBe('saved');
    expect(state.conversation.value?.messages[0]?.pending).toBeUndefined();
  });
  it('asks for the messages again when the ones behind a validator could not be read', async () => {
    const state = start();
    await state.load();
    vi.mocked(chatService.messages).mockRejectedValueOnce(new Error('Down'));
    await state.load(true);
    expect(chatService.forgetValidator).toHaveBeenCalledWith('chat');
  });
  it('asks again when a newer read replaced the one holding those messages', async () => {
    const state = start();
    await state.load();
    let finish!: (rows: []) => void;
    vi.mocked(chatService.messages).mockReturnValueOnce(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    const replaced = state.load(true);
    await vi.advanceTimersByTimeAsync(0);
    const newer = state.load(true);
    finish([]);
    await Promise.all([replaced, newer]);
    expect(chatService.forgetValidator).toHaveBeenCalledWith('chat');
  });
  it('keeps the validator once its messages are on screen or nothing changed', async () => {
    const state = start();
    await state.load();
    await state.load(true);
    vi.mocked(chatService.conversation).mockResolvedValueOnce(null as never);
    await state.load(true);
    expect(chatService.forgetValidator).not.toHaveBeenCalled();
  });

  it('answers a message: the reply names it and the answer clears it', async () => {
    const state = start();
    await state.load();
    vi.mocked(chatService.send).mockResolvedValue({
      id: 'answer',
      conversationId: 'chat',
      senderId: 'buyer',
      content: 'Sí',
      createdAt: '2026-10-08T10:05:00Z',
      replyToId: 'question',
    });
    state.replyingTo.value = { ...row(['question']).messages[0]! };
    state.draft.value = 'Sí';
    expect(await state.send()).toBe(true);
    expect(chatService.send).toHaveBeenCalledWith(
      'chat',
      'Sí',
      expect.any(AbortSignal),
      expect.any(String),
      'question',
    );
    expect(state.replyingTo.value).toBeNull();
  });
  it('keeps one key per photo or voice note across retries and only offers a retry that can help', async () => {
    const state = start();
    await state.load();
    const voice = new Blob(['ogg'], { type: 'audio/ogg' });
    vi.mocked(chatService.attach).mockRejectedValueOnce(new TypeError('offline'));
    expect(await state.sendAttachment('voice-notes', voice, { durationMs: '4200' })).toBe(false);
    expect(state.failedAttachment.value).toMatchObject({ kind: 'voice-notes', retryable: true });
    vi.mocked(chatService.attach).mockResolvedValueOnce({
      id: 'voice',
      conversationId: 'chat',
      senderId: 'buyer',
      content: '',
      createdAt: '2026-10-08T10:06:00Z',
      hasVoice: true,
      voiceDurationMs: 4200,
    });
    expect(await state.retryAttachment()).toBe(true);
    const [first, second] = vi.mocked(chatService.attach).mock.calls;
    expect(second![3]).toEqual(first![3]);
    expect(first![3]).toMatchObject({ durationMs: '4200', clientId: expect.any(String) });
    expect(state.failedAttachment.value).toBeNull();
    expect(state.conversation.value?.messages.at(-1)).toMatchObject({
      id: 'voice',
      hasVoice: true,
    });

    vi.mocked(chatService.attach).mockRejectedValueOnce(
      new ApiError('Invalid', 400, 'image.format_invalid'),
    );
    expect(await state.sendAttachment('photos', new Blob(['x'], { type: 'image/jpeg' }))).toBe(
      false,
    );
    expect(state.failedAttachment.value).toMatchObject({
      code: 'image.format_invalid',
      retryable: false,
    });
  });
});

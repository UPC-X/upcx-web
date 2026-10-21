import { effectScope, nextTick } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useInbox } from './useInbox';
import { chatService } from '@/services/chatService';
import type { ConversationSummary } from '@/types/chat';
vi.mock('@/services/chatService', () => ({ chatService: { conversationsPage: vi.fn() } }));
let scope: ReturnType<typeof effectScope>;
const row = (id: string) => ({ id, title: id }) as ConversationSummary;
const page = (ids: string[], total: number | null = null) => ({ items: ids.map(row), total });
beforeEach(() => {
  scope = effectScope();
  vi.resetAllMocks();
});
afterEach(() => scope.stop());
describe('inbox', () => {
  it('deduplicates moving pages and uses the exact server total even for a full last page', async () => {
    vi.mocked(chatService.conversationsPage)
      .mockResolvedValueOnce(
        page(
          Array.from({ length: 30 }, (_, i) => String(i)),
          60,
        ),
      )
      .mockResolvedValueOnce(
        page(
          Array.from({ length: 30 }, (_, i) => String(i + 29)),
          60,
        ),
      );
    const state = scope.run(() => useInbox())!;
    await state.load();
    expect(state.more.value).toBe(true);
    await state.load(true);
    expect(state.conversations.value).toHaveLength(59);
    expect(state.total.value).toBe(60);
    expect(state.more.value).toBe(false);
    expect(chatService.conversationsPage).toHaveBeenLastCalledWith(
      30,
      30,
      expect.any(AbortSignal),
      {},
    );
  });
  it('sends unread and listing filters, resetting pagination when the unread filter changes', async () => {
    vi.mocked(chatService.conversationsPage).mockResolvedValue(page(['new'], 1));
    const state = scope.run(() => useInbox(() => ({ listing_id: 'listing' })))!;
    await state.load();
    state.unreadOnly.value = true;
    await nextTick();
    expect(chatService.conversationsPage).toHaveBeenLastCalledWith(30, 0, expect.any(AbortSignal), {
      listing_id: 'listing',
      unread: true,
    });
  });
  it('ignores obsolete responses and aborts on disposal', async () => {
    let resolve!: (value: ReturnType<typeof page>) => void;
    vi.mocked(chatService.conversationsPage)
      .mockImplementationOnce(
        () =>
          new Promise((done) => {
            resolve = done;
          }),
      )
      .mockResolvedValueOnce(page(['new']));
    const state = scope.run(() => useInbox())!;
    const old = state.load();
    await state.load();
    resolve(page(['old']));
    await old;
    expect(state.conversations.value[0]?.id).toBe('new');
    const signal = vi.mocked(chatService.conversationsPage).mock.calls[1]![2]!;
    scope.stop();
    expect(signal.aborted).toBe(true);
  });
  it('retains a recoverable error and supports retry', async () => {
    vi.mocked(chatService.conversationsPage)
      .mockRejectedValueOnce(new Error('Offline'))
      .mockResolvedValueOnce(page(['new']));
    const state = scope.run(() => useInbox())!;
    await state.load();
    expect(state.error.value).toBe(true);
    await state.load();
    expect(state.error.value).toBe(false);
    expect(state.conversations.value).toHaveLength(1);
  });
});

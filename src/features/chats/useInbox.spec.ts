import { effectScope } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useInbox } from './useInbox';
import { chatService } from '@/services/chatService';
import type { ConversationSummary } from '@/types/chat';
vi.mock('@/services/chatService', () => ({ chatService: { conversations: vi.fn() } }));
let scope: ReturnType<typeof effectScope>;
const row = (id: string) => ({ id, title: id }) as ConversationSummary;
beforeEach(() => {
  scope = effectScope();
  vi.resetAllMocks();
});
afterEach(() => scope.stop());
describe('inbox', () => {
  it('loads pages, deduplicates moving conversations and refreshes from offset zero', async () => {
    vi.mocked(chatService.conversations)
      .mockResolvedValueOnce(Array.from({ length: 30 }, (_, i) => row(String(i))))
      .mockResolvedValueOnce([row('29'), row('30')])
      .mockResolvedValueOnce([]);
    const state = scope.run(useInbox)!;
    await state.load();
    expect(state.more.value).toBe(true);
    await state.load(true);
    expect(state.conversations.value).toHaveLength(31);
    expect(state.more.value).toBe(false);
    expect(chatService.conversations).toHaveBeenNthCalledWith(2, 30, 30, expect.any(AbortSignal));
    await state.load();
    expect(state.conversations.value).toEqual([]);
  });
  it('advances by consumed rows when a full page contains duplicates', async () => {
    vi.mocked(chatService.conversations)
      .mockResolvedValueOnce(Array.from({ length: 30 }, (_, i) => row(String(i))))
      .mockResolvedValueOnce(Array.from({ length: 30 }, (_, i) => row(String(i + 29))))
      .mockResolvedValueOnce([]);
    const state = scope.run(useInbox)!;
    await state.load();
    await state.load(true);
    await state.load(true);
    expect(chatService.conversations).toHaveBeenNthCalledWith(3, 30, 60, expect.any(AbortSignal));
    expect(state.conversations.value).toHaveLength(59);
  });
  it('ignores obsolete responses and aborts on scope disposal', async () => {
    let resolve!: (rows: ConversationSummary[]) => void;
    vi.mocked(chatService.conversations)
      .mockImplementationOnce(
        () =>
          new Promise((done) => {
            resolve = done;
          }),
      )
      .mockResolvedValueOnce([row('new')]);
    const state = scope.run(useInbox)!;
    const old = state.load();
    await state.load();
    resolve([row('old')]);
    await old;
    expect(state.conversations.value[0]?.id).toBe('new');
    const signal = vi.mocked(chatService.conversations).mock.calls[1]![2]!;
    scope.stop();
    expect(signal.aborted).toBe(true);
  });
  it('shows an error without confusing it with an empty result and supports retry', async () => {
    vi.mocked(chatService.conversations)
      .mockRejectedValueOnce(new Error('Offline'))
      .mockResolvedValueOnce([row('new')]);
    const state = scope.run(useInbox)!;
    await state.load();
    expect(state.error.value).toBe(true);
    expect(state.loading.value).toBe(false);
    await state.load();
    expect(state.error.value).toBe(false);
    expect(state.conversations.value).toHaveLength(1);
  });
});

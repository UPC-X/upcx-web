import { effectScope, nextTick } from 'vue';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { useNotifications } from './useNotifications';
import { notificationService } from '@/services/notificationService';
import { refreshUnread } from '@/features/chats/unreadStore';
import type { Notification } from '@/types/notification';
vi.mock('@/services/notificationService', () => ({
  notificationService: { notifications: vi.fn(), markRead: vi.fn() },
}));
vi.mock('@/features/chats/unreadStore', () => ({ refreshUnread: vi.fn() }));
const row = (id: string): Notification => ({
  id,
  kind: 'deal_proposed',
  dealId: 'deal',
  conversationId: 'chat',
  actorName: 'Estudiante ficticio',
  listingTitle: 'Libro',
  readAt: null,
  createdAt: '2026-10-21T10:00:00Z',
});
let scope: ReturnType<typeof effectScope>;
beforeEach(() => {
  scope = effectScope();
  vi.resetAllMocks();
  vi.useFakeTimers();
});
afterEach(() => {
  scope.stop();
  vi.useRealTimers();
});
describe('notification state', () => {
  it('discards an older poll that finishes after a notification was marked read', async () => {
    vi.mocked(notificationService.notifications).mockResolvedValueOnce({
      items: [row('a')],
      total: 1,
    });
    const state = scope.run(useNotifications)!;
    await state.load();
    let resolve!: (value: { items: Notification[]; total: number }) => void;
    vi.mocked(notificationService.notifications).mockImplementationOnce(
      () =>
        new Promise((done) => {
          resolve = done;
        }),
    );
    const old = state.load();
    await state.markRead(['a']);
    resolve({ items: [row('a')], total: 1 });
    await old;
    expect(state.rows.value[0]?.readAt).toBeTruthy();
  });
  it('uses exact totals and marks selected records without changing other records', async () => {
    vi.mocked(notificationService.notifications).mockResolvedValue({
      items: [row('a'), row('b')],
      total: 2,
    });
    const state = scope.run(useNotifications)!;
    await state.load();
    await state.markRead(['a']);
    expect(state.more.value).toBe(false);
    expect(state.rows.value[0]?.readAt).toBeTruthy();
    expect(state.rows.value[1]?.readAt).toBeNull();
    expect(refreshUnread).toHaveBeenCalledWith(true);
  });
  it('reloads filtered offsets after reading and sends the unread filter to the server', async () => {
    vi.mocked(notificationService.notifications).mockResolvedValue({ items: [row('a')], total: 1 });
    const state = scope.run(useNotifications)!;
    state.unreadOnly.value = true;
    await nextTick();
    await vi.waitFor(() => expect(state.loading.value).toBe(false));
    vi.mocked(notificationService.notifications).mockResolvedValueOnce({ items: [], total: 0 });
    await state.markRead();
    expect(notificationService.notifications).toHaveBeenLastCalledWith(
      { limit: 30, offset: 0, unread: true },
      expect.any(AbortSignal),
    );
    expect(state.rows.value).toEqual([]);
    expect(state.total.value).toBe(0);
  });
  it('retains unread state when marking fails and cancels polling on disposal', async () => {
    vi.mocked(notificationService.notifications).mockResolvedValue({ items: [row('a')], total: 1 });
    vi.mocked(notificationService.markRead).mockRejectedValueOnce(new Error('offline'));
    const state = scope.run(useNotifications)!;
    await state.load();
    await state.markRead(['a']);
    expect(state.actionError.value).toBe(true);
    expect(state.rows.value[0]?.readAt).toBeNull();
    scope.stop();
    expect(vi.getTimerCount()).toBe(0);
  });
});

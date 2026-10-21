import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  refreshUnread,
  unreadConversations,
  unreadMessages,
  unreadNotifications,
  watchUnread,
} from './unreadStore';
import { notificationService } from '@/services/notificationService';
import { ApiError } from '@/services/apiClient';
vi.mock('@/services/notificationService', () => ({ notificationService: { summary: vi.fn() } }));
const summary = { unread_conversations: 73, unread_messages: 142, unread_notifications: 51 };
afterEach(() => {
  vi.clearAllMocks();
  unreadConversations.value = 0;
  unreadMessages.value = 0;
  unreadNotifications.value = 0;
});
describe('exact unread badges', () => {
  it('uses exact server counters beyond the first inbox page', async () => {
    vi.mocked(notificationService.summary).mockResolvedValue(summary);
    await refreshUnread();
    expect(unreadConversations.value).toBe(73);
    expect(unreadMessages.value).toBe(142);
    expect(unreadNotifications.value).toBe(51);
  });
  it('keeps counts offline and clears all counters when the session expires', async () => {
    vi.mocked(notificationService.summary)
      .mockResolvedValueOnce(summary)
      .mockRejectedValueOnce(new Error('offline'))
      .mockRejectedValueOnce(new ApiError('Unauthorized', 401));
    await refreshUnread();
    await refreshUnread();
    expect(unreadNotifications.value).toBe(51);
    await refreshUnread();
    expect(unreadNotifications.value).toBe(0);
    expect(unreadMessages.value).toBe(0);
    expect(unreadConversations.value).toBe(0);
  });
  it('shares its poll and rejects stale replies after the last shell unmounts', async () => {
    let resolve!: (value: typeof summary) => void;
    vi.mocked(notificationService.summary).mockImplementationOnce(
      () =>
        new Promise((done) => {
          resolve = done;
        }),
    );
    const first = watchUnread(),
      second = watchUnread();
    expect(notificationService.summary).toHaveBeenCalledTimes(1);
    first();
    second();
    resolve(summary);
    await Promise.resolve();
    await Promise.resolve();
    expect(unreadConversations.value).toBe(0);
    expect(unreadNotifications.value).toBe(0);
  });
  it('forces a fresh summary after a mutation even when an older poll was pending', async () => {
    let resolve!: (value: typeof summary) => void;
    vi.mocked(notificationService.summary)
      .mockImplementationOnce(
        () =>
          new Promise((done) => {
            resolve = done;
          }),
      )
      .mockResolvedValueOnce({ ...summary, unread_notifications: 0 });
    const old = refreshUnread(),
      fresh = refreshUnread(true);
    resolve(summary);
    await old;
    await fresh;
    expect(notificationService.summary).toHaveBeenCalledTimes(2);
    expect(unreadNotifications.value).toBe(0);
  });
});

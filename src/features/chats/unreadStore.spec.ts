import { afterEach, describe, expect, it, vi } from 'vitest';
import { refreshUnread, unreadConversations, watchUnread } from './unreadStore';
import { chatService } from '@/services/chatService';
import { ApiError } from '@/services/apiClient';

vi.mock('@/services/chatService', () => ({
  chatService: { conversations: vi.fn() },
}));

const row = (id: string, unreadCount: number) => ({ id, unreadCount }) as never;

afterEach(() => {
  vi.clearAllMocks();
  unreadConversations.value = 0;
});

describe('unread conversations badge', () => {
  it('counts conversations with unread messages, not the messages themselves', async () => {
    vi.mocked(chatService.conversations).mockResolvedValue([row('a', 3), row('b', 0), row('c', 1)]);
    await refreshUnread();
    expect(unreadConversations.value).toBe(2);
  });

  it('keeps the last known count when a refresh fails', async () => {
    vi.mocked(chatService.conversations).mockResolvedValueOnce([row('a', 1)]);
    await refreshUnread();
    vi.mocked(chatService.conversations).mockRejectedValueOnce(new Error('network'));
    await refreshUnread();
    expect(unreadConversations.value).toBe(1);
  });

  it('clears the count when the session has ended', async () => {
    vi.mocked(chatService.conversations).mockResolvedValueOnce([row('a', 1)]);
    await refreshUnread();
    vi.mocked(chatService.conversations).mockRejectedValueOnce(new ApiError('Unauthorized', 401));
    await refreshUnread();
    expect(unreadConversations.value).toBe(0);
  });

  it('shares one poll and clears the count only when the last shell releases it', async () => {
    vi.mocked(chatService.conversations).mockResolvedValue([row('a', 1)]);
    const first = watchUnread();
    const second = watchUnread();
    await vi.waitFor(() => expect(unreadConversations.value).toBe(1));
    first();
    expect(unreadConversations.value).toBe(1);
    second();
    expect(unreadConversations.value).toBe(0);
  });
});

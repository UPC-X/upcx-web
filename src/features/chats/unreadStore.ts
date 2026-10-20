import { ref } from 'vue';
import { chatService } from '@/services/chatService';
import { ApiError } from '@/services/apiClient';

const POLL_MS = 30000;

/** Conversations with unread messages, shown as the badge on the chats tab. */
export const unreadConversations = ref(0);

let subscribers = 0;
let timer: ReturnType<typeof setInterval> | undefined;

export async function refreshUnread() {
  try {
    const rows = await chatService.conversations(30, 0);
    unreadConversations.value = rows.filter((row) => row.unreadCount > 0).length;
  } catch (cause) {
    // Keep the last known count. A 401 means the session ended, so clear it.
    if (cause instanceof ApiError && cause.status === 401) unreadConversations.value = 0;
  }
}

/** Shares one poll between every mounted shell. Returns the function that releases this subscriber. */
export function watchUnread() {
  subscribers++;
  if (subscribers === 1) {
    void refreshUnread();
    timer = setInterval(() => {
      if (document.visibilityState === 'visible') void refreshUnread();
    }, POLL_MS);
  }
  let released = false;
  return () => {
    if (released) return;
    released = true;
    subscribers--;
    if (subscribers > 0) return;
    clearInterval(timer);
    timer = undefined;
    unreadConversations.value = 0;
  };
}

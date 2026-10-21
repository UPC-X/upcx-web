import { ref } from 'vue';
import { notificationService } from '@/services/notificationService';
import { ApiError } from '@/services/apiClient';
const POLL_MS = 30000;
export const unreadConversations = ref(0);
export const unreadMessages = ref(0);
export const unreadNotifications = ref(0);
let subscribers = 0,
  generation = 0;
let timer: ReturnType<typeof setInterval> | undefined;
let controller: AbortController | undefined;
let pending: Promise<void> | undefined;
function clearCounts() {
  unreadConversations.value = 0;
  unreadMessages.value = 0;
  unreadNotifications.value = 0;
}
/** Exact totals, independent of the pages loaded in the inbox. */
export function refreshUnread(force = false): Promise<void> {
  const version = generation;
  if (pending)
    return force
      ? pending.then(() => (version === generation ? refreshUnread() : undefined))
      : pending;
  controller = new AbortController();
  const request = notificationService
    .summary(controller.signal)
    .then((summary) => {
      if (version !== generation) return;
      unreadConversations.value = summary.unread_conversations;
      unreadMessages.value = summary.unread_messages;
      unreadNotifications.value = summary.unread_notifications;
    })
    .catch((cause: unknown) => {
      if (version === generation && cause instanceof ApiError && cause.status === 401)
        clearCounts();
    })
    .finally(() => {
      if (pending === request) pending = undefined;
    });
  pending = request;
  return request;
}
function refreshVisible() {
  if (document.visibilityState === 'visible') void refreshUnread();
}
/** Shares one poll between mounted shells and ignores responses after signing out. */
export function watchUnread() {
  subscribers++;
  if (subscribers === 1) {
    void refreshUnread();
    timer = setInterval(refreshVisible, POLL_MS);
    document.addEventListener('visibilitychange', refreshVisible);
    window.addEventListener('focus', refreshVisible);
  }
  let released = false;
  return () => {
    if (released) return;
    released = true;
    subscribers--;
    if (subscribers > 0) return;
    clearInterval(timer);
    document.removeEventListener('visibilitychange', refreshVisible);
    window.removeEventListener('focus', refreshVisible);
    controller?.abort();
    generation++;
    pending = undefined;
    timer = undefined;
    clearCounts();
  };
}

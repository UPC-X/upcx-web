import type { Page } from '@playwright/test';
/** Defaults for authenticated screens that do not exercise notifications or new incoming messages. */
export async function mockCommunication(page: Page) {
  await page.route('**/api/me/summary', (route) =>
    route.fulfill({
      json: {
        unread_notifications: 0,
        unread_conversations: 0,
        unread_messages: 0,
      },
    }),
  );
  await page.route('**/api/conversations/*/messages?*', (route) => route.fulfill({ json: [] }));
}

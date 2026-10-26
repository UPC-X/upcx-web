import type { Page } from '@playwright/test';
/** Defaults for authenticated screens that do not exercise notifications or new incoming messages. */
export async function mockCommunication(page: Page) {
  await page.route('**/api/conversations/*/read', (route) => route.fulfill({ status: 204 }));
  await page.route('**/api/meta', (route) =>
    route.fulfill({
      json: {
        suggested_meeting_points: {
          Villa: ['Entrada principal'],
          Monterrico: ['Biblioteca'],
          'San Miguel': ['Entrada principal'],
          'San Isidro': ['Entrada principal'],
        },
      },
    }),
  );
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

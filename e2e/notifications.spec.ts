import { expect, test } from '@playwright/test';
const student = { id: 'student', name: 'Estudiante ficticio', email: 'synthetic@upc.edu.pe' };
test('notifications use exact summary badges, filter unread, preserve deal links and mark all read', async ({
  page,
}) => {
  const notifications = [
    {
      id: 'one',
      kind: 'deal_proposed',
      deal_id: 'first-deal',
      conversation_id: 'chat',
      actor_id: 'actor',
      actor_name: 'Estudiante de prueba',
      listing_title: 'Libro sintético',
      read_at: null as string | null,
      created_at: '2026-10-21T10:00:00Z',
    },
    {
      id: 'two',
      kind: 'payment_evidence_disputed',
      deal_id: 'previous-deal',
      conversation_id: 'chat',
      actor_id: 'actor',
      actor_name: 'Estudiante de prueba',
      listing_title: 'Libro sintético',
      read_at: null as string | null,
      created_at: '2026-10-21T09:00:00Z',
    },
  ];
  await page.route('**/api/auth/me', (route) => route.fulfill({ json: student }));
  await page.route('**/api/me/summary', (route) =>
    route.fulfill({
      json: {
        unread_notifications: notifications.filter((row) => !row.read_at).length,
        unread_conversations: 73,
        unread_messages: 142,
      },
    }),
  );
  await page.route('**/api/me/notifications?*', (route) => {
    const query = new URL(route.request().url()).searchParams;
    const rows = notifications.filter((row) => query.get('unread') !== 'true' || !row.read_at);
    return route.fulfill({ json: rows, headers: { 'X-Total-Count': String(rows.length) } });
  });
  await page.route('**/api/me/notifications/read', (route) => {
    const ids = route.request().postDataJSON().ids as string[] | undefined;
    for (const row of notifications)
      if (!ids || ids.includes(row.id)) row.read_at = new Date().toISOString();
    return route.fulfill({ json: { message: 'Read' } });
  });
  await page.goto('/notificaciones');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Notificaciones');
  await expect(page.locator('.notification-list li')).toHaveCount(2);
  await expect(page.locator('.preview-nav a[href="/chats"] .preview-nav__badge')).toHaveText('73');
  await expect(
    page.locator('.preview-nav a[href="/notificaciones"] .preview-nav__badge'),
  ).toHaveText('2');
  await expect(page.locator('.notification-list li').nth(1).getByRole('link')).toHaveAttribute(
    'href',
    '/conversaciones/chat/evidencias?acuerdo=previous-deal',
  );
  await page.getByRole('button', { name: 'Sin leer', exact: true }).click();
  await page.getByRole('button', { name: 'Marcar como leída', exact: true }).first().click();
  await expect(page.locator('.notification-list li')).toHaveCount(1);
  await expect(
    page.locator('.preview-nav a[href="/notificaciones"] .preview-nav__badge'),
  ).toHaveText('1');
  await page.getByRole('button', { name: 'Marcar todas como leídas', exact: true }).click();
  await expect(
    page.getByText('Estás al día. No hay notificaciones sin leer.', { exact: true }),
  ).toBeVisible();
  await expect(
    page.locator('.preview-nav a[href="/notificaciones"] .preview-nav__badge'),
  ).toHaveCount(0);
  await page.getByRole('button', { name: 'Todas', exact: true }).click();
  await expect(page.locator('.notification-list li')).toHaveCount(2);
  await expect(page.locator('.notification-unread')).toHaveCount(0);
  await page.getByRole('button', { name: 'English', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Notifications');
  await expect(page.locator('.notification-list')).toContainText('reported an issue');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

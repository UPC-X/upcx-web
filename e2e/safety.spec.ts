import { expect, test, type Page } from '@playwright/test';
import { mockCommunication } from './helpers/communication';

const buyer = { id: 'buyer', name: 'Bruno Ficticio', email: 'buyer@upc.edu.pe' };
const summary = {
  id: 'chat',
  listing_id: 'listing',
  buyer_id: 'buyer',
  title: 'Libro sintético',
  seller_name: 'Ana Ficticia',
  buyer_name: 'Bruno Ficticio',
  created_at: '2026-10-08T10:00:00Z',
  last_activity_at: '2026-10-08T10:00:00Z',
  contact_closed: false,
  blocked_by_me: false,
};
const detail = {
  ...summary,
  seller_id: 'seller',
  campus: 'Villa',
  price: 20,
  listing_status: 'available',
  continuous: false,
  deal: null,
  deal_history: [],
  reviews: [],
  messages: [
    {
      id: 'message-1',
      conversation_id: 'chat',
      sender_id: 'seller',
      content: 'Mensaje de prueba',
      created_at: '2026-10-08T10:05:00Z',
    },
  ],
};
const listing = {
  id: 'listing',
  seller_id: 'seller',
  seller_name: 'Ana Ficticia',
  title: 'Libro sintético',
  description: 'Descripción de prueba',
  price: 20,
  campus: 'Villa',
  category: 'Libros',
  condition: 'Usado',
  type: 'product',
  continuous: false,
  image_id: 'image',
  status: 'available',
  created_at: '2026-10-08T10:00:00Z',
  reserved_deal_id: null,
  is_favorite: false,
};

async function mockSession(page: Page, student: object = buyer) {
  await mockCommunication(page);
  await page.route('**/api/auth/me', (route) => route.fulfill({ json: student }));
  await page.route('**/api/images/*', (route) => route.fulfill({ status: 204 }));
  await page.route('**/api/listings/listing', (route) => route.fulfill({ json: listing }));
  await page.route('**/api/conversations?*', (route) => route.fulfill({ json: [summary] }));
}
async function mockConversation(page: Page, row: () => object) {
  await page.route('**/api/conversations/chat', (route) => route.fulfill({ json: row() }));
  await page.route('**/api/conversations/chat?*', (route) => route.fulfill({ json: row() }));
}

test('a student reports one received message and then blocks its author', async ({ page }) => {
  let blocked = false;
  let report: unknown;
  await mockSession(page);
  await mockConversation(page, () => ({
    ...detail,
    contact_closed: blocked,
    blocked_by_me: blocked,
  }));
  await page.route('**/api/students/seller/reports', (route) => {
    report = route.request().postDataJSON();
    return route.fulfill({ json: { id: 'report-1', status: 'open' } });
  });
  await page.route('**/api/students/seller/block', (route) => {
    blocked = route.request().method() === 'POST';
    return route.fulfill({ json: { message: 'OK' } });
  });
  await page.goto('/conversaciones/chat');

  await page.getByRole('button', { name: 'Reportar este mensaje', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Reportar o bloquear a Ana Ficticia' });
  await expect(dialog.getByText('El reporte incluirá este mensaje')).toBeVisible();
  await dialog.getByLabel('Motivo', { exact: true }).selectOption('threats');
  await dialog.getByLabel('Detalle (opcional)', { exact: true }).fill('Texto de prueba');
  await dialog.getByRole('button', { name: 'Enviar reporte', exact: true }).click();
  await expect(dialog.getByRole('status')).toContainText('report-1');
  expect(report).toEqual({
    reason: 'threats',
    detail: 'Texto de prueba',
    conversationId: 'chat',
    messageId: 'message-1',
  });

  await dialog.getByRole('button', { name: 'Bloquear a Ana Ficticia', exact: true }).click();
  await expect(
    dialog.getByRole('button', { name: 'Desbloquear a Ana Ficticia', exact: true }),
  ).toBeVisible();
  await dialog.getByRole('button', { name: /close|cerrar/i }).click();

  await expect(page.locator('.chat-closed')).toContainText('Bloqueaste a Ana Ficticia');
  await expect(page.locator('.chat-composer')).toHaveCount(0);
  await expect(page.getByText('Mensaje de prueba')).toBeVisible();
});

test('a conversation closed by the other side does not say who closed it', async ({ page }) => {
  await mockSession(page);
  await mockConversation(page, () => ({ ...detail, contact_closed: true, blocked_by_me: false }));
  await page.goto('/conversaciones/chat');
  await expect(page.locator('.chat-closed')).toContainText(
    'Esta conversación ya no admite mensajes.',
  );
  await expect(page.locator('.chat-closed')).not.toContainText('Bloqueaste');
  await expect(page.getByRole('button', { name: 'Gestionar el bloqueo' })).toHaveCount(0);
  await expect(page.locator('.chat-composer')).toHaveCount(0);
});

test('a message refused because the contact closed keeps the conversation on screen', async ({
  page,
}) => {
  await mockSession(page);
  await mockConversation(page, () => detail);
  await page.route('**/api/conversations/chat/messages', (route) =>
    route.fulfill({
      status: 403,
      json: { message: 'Closed', code: 'contact.closed' },
    }),
  );
  await page.goto('/conversaciones/chat');
  await page.getByPlaceholder('Escribe un mensaje…').fill('Texto de prueba');
  await page.getByRole('button', { name: 'Enviar', exact: true }).click();
  await expect(page.locator('.chat-send-error')).toContainText(
    'No puedes contactar a esta persona',
  );
  await expect(page.getByRole('button', { name: 'Reintentar envío' })).toHaveCount(0);
  await expect(page.getByText('Mensaje de prueba')).toBeVisible();
});

test('the seller profile reports and blocks from a listing', async ({ page }) => {
  let blocked = false;
  await mockSession(page);
  await page.route('**/api/students/seller', (route) =>
    route.fulfill({
      json: {
        id: 'seller',
        name: 'Ana Ficticia',
        rating: 0,
        review_count: 0,
        reviews: [],
        blocked_by_me: blocked,
      },
    }),
  );
  await page.route('**/api/students/seller/block', (route) => {
    blocked = true;
    return route.fulfill({ json: { message: 'OK' } });
  });
  await page.goto('/avisos/listing');
  await page.getByRole('button', { name: 'Ver perfil', exact: true }).click();
  await page.getByRole('button', { name: 'Reportar o bloquear', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Reportar o bloquear a Ana Ficticia' });
  await dialog.getByRole('button', { name: 'Bloquear a Ana Ficticia', exact: true }).click();
  await expect(
    dialog.getByRole('button', { name: 'Desbloquear a Ana Ficticia', exact: true }),
  ).toBeVisible();
});

test('the profile lists blocked people and lifts a block', async ({ page }) => {
  const rows = [{ student_id: 'seller', name: 'Ana Ficticia', created_at: '2026-10-08T10:00:00Z' }];
  await mockSession(page);
  await page.route('**/api/students/seller/block', (route) => {
    expect(route.request().method()).toBe('DELETE');
    rows.pop();
    return route.fulfill({ json: { message: 'OK' } });
  });
  await page.route('**/api/me/blocks?*', (route) =>
    route.fulfill({ json: rows, headers: { 'X-Total-Count': String(rows.length) } }),
  );
  await page.goto('/perfil?section=bloqueos');
  await expect(page.locator('.safety-blocks li')).toContainText('Ana Ficticia');
  await page.getByRole('button', { name: 'Desbloquear a Ana Ficticia', exact: true }).click();
  await expect(page.getByText('No has bloqueado a nadie.')).toBeVisible();
});

test('deleting the account takes a code and ends on the public page', async ({ page }) => {
  let body: unknown;
  await mockSession(page);
  await page.route('**/api/me/deletion/code', (route) =>
    route.fulfill({ json: { challengeId: '514fc838-52c5-42b3-a4ef-1fd6391f7c8e' } }),
  );
  await page.route('**/api/me/deletion', (route) => {
    body = route.request().postDataJSON();
    return route.fulfill({ json: { message: 'OK' } });
  });
  await page.goto('/perfil?section=preferencias');
  await page.getByRole('button', { name: 'Eliminar mi cuenta', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: '¿Eliminar tu cuenta?' });
  await expect(dialog).toContainText('Qué se conserva');
  await dialog.getByRole('button', { name: 'Enviar código a mi correo', exact: true }).click();
  await expect(dialog).toContainText('buyer@upc.edu.pe');
  await dialog.getByRole('button', { name: 'Eliminar definitivamente', exact: true }).click();
  await expect(dialog.getByRole('alert')).toHaveText('Ingresa los 6 dígitos del código.');
  await dialog.getByLabel('Código de 6 dígitos', { exact: true }).fill('123456');
  await dialog.getByRole('button', { name: 'Eliminar definitivamente', exact: true }).click();
  await expect(page).toHaveURL(/\/eliminar-cuenta\?estado=eliminada$/);
  await expect(page.getByRole('status')).toContainText('Tu cuenta fue eliminada');
  expect(body).toEqual({ challengeId: '514fc838-52c5-42b3-a4ef-1fd6391f7c8e', code: '123456' });
});

test('an open deal stops the deletion before any code and points to the conversations', async ({
  page,
}) => {
  await mockSession(page);
  await page.route('**/api/me/deletion/code', (route) =>
    route.fulfill({ status: 409, json: { message: 'Open', code: 'account.open_deals' } }),
  );
  await page.goto('/perfil?section=preferencias');
  await page.getByRole('button', { name: 'Eliminar mi cuenta', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: '¿Eliminar tu cuenta?' });
  await dialog.getByRole('button', { name: 'Enviar código a mi correo', exact: true }).click();
  await expect(dialog.getByRole('alert')).toContainText('Cancela o completa tus acuerdos abiertos');
  await expect(dialog.getByRole('link', { name: 'Ir a mis conversaciones' })).toBeVisible();
  await expect(dialog.getByLabel('Código de 6 dígitos', { exact: true })).toHaveCount(0);
});

test('the public deletion page explains the path without a session', async ({ context, page }) => {
  await context.route('**/api/**', (route) => route.abort());
  await page.goto('/eliminar-cuenta');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Eliminar tu cuenta de UPC-X');
  await expect(page.getByText('Qué se borra', { exact: true })).toBeVisible();
  await expect(page.getByText('Qué se conserva', { exact: true })).toBeVisible();
  await expect(
    page.locator('.deletion-page').getByRole('link', { name: 'Contactar soporte' }),
  ).toHaveAttribute('href', '/soporte');
  await expect(page.locator('footer').getByRole('link', { name: 'Eliminar cuenta' })).toBeVisible();
});

test('a student without the current terms sees them, can postpone and then accept', async ({
  page,
}) => {
  let accepted: unknown;
  await mockSession(page, { ...buyer, terms_version: '2026-11', terms_accepted: false });
  await page.route('**/api/me/terms', (route) => {
    accepted = route.request().postDataJSON();
    return route.fulfill({ json: { message: 'OK' } });
  });
  await mockConversation(page, () => detail);
  await page.goto('/conversaciones/chat');
  const dialog = page.getByRole('dialog', { name: 'Acepta los términos de uso' });
  await expect(dialog).toContainText('UPC-X es una plataforma para estudiantes');
  await dialog.getByRole('button', { name: 'Ahora no', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  // Reading stays available, and the reminder stays until they accept.
  await expect(page.getByText('Mensaje de prueba')).toBeVisible();
  const banner = page.locator('.terms-banner');
  await expect(banner).toBeVisible();
  await banner.getByRole('button', { name: 'Revisar términos', exact: true }).click();
  await dialog.getByRole('button', { name: 'Acepto los términos', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(banner).toHaveCount(0);
  expect(accepted).toEqual({ version: '2026-11' });
});

test('an action refused for the terms brings them back, and an old build asks to reload', async ({
  page,
}) => {
  await mockSession(page, { ...buyer, terms_version: '2026-11', terms_accepted: true });
  await mockConversation(page, () => detail);
  await page.route('**/api/conversations/chat/messages', (route) =>
    route.fulfill({
      status: 403,
      json: { message: 'Terms', code: 'terms.acceptance_required' },
    }),
  );
  await page.route('**/api/me/terms', (route) =>
    route.fulfill({ status: 409, json: { message: 'Old', code: 'terms.version_outdated' } }),
  );
  await page.goto('/conversaciones/chat');
  await expect(page.locator('.terms-banner')).toHaveCount(0);
  await page.getByPlaceholder('Escribe un mensaje…').fill('Texto de prueba');
  await page.getByRole('button', { name: 'Enviar', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Acepta los términos de uso' });
  await expect(dialog).toBeVisible();
  await expect(page.getByText('Mensaje de prueba')).toBeVisible();
  await dialog.getByRole('button', { name: 'Acepto los términos', exact: true }).click();
  await expect(dialog.getByRole('alert')).toContainText('Hay una versión más reciente');
  await expect(dialog.getByRole('button', { name: 'Recargar la página' })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Acepto los términos' })).toHaveCount(0);
});

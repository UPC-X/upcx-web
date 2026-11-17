import { mockCommunication } from './helpers/communication';
import { expect, test } from './fixtures';
const student = { id: 'buyer', name: 'Bruno', email: 'buyer@upc.edu.pe' };
const summary = {
  id: 'chat',
  listing_id: 'listing',
  buyer_id: 'buyer',
  title: 'Libro de cálculo',
  seller_name: 'Ana',
  buyer_name: 'Bruno',
  created_at: '2026-10-08T10:00:00Z',
  last_activity_at: '2026-10-08T10:00:00Z',
};
const detail = {
  ...summary,
  seller_id: 'seller',
  campus: 'Villa',
  price: 20,
  listing_status: 'available',
  messages: [] as object[],
};
const apiListing = {
  id: 'listing',
  seller_id: 'seller',
  seller_name: 'Ana',
  title: summary.title,
  description: 'Libro',
  campus: 'Villa',
  price: 20,
  category: 'Libros',
  condition: 'Usado',
  image_id: 'image',
  status: 'available',
  created_at: detail.created_at,
};
test.beforeEach(async ({ page }) => {
  await mockCommunication(page);
  await page.route('**/api/auth/me', (route) => route.fulfill({ json: student }));
  await page.route('**/api/conversations?*', (route) => route.fulfill({ json: [summary] }));
  await page.route('**/api/listings/listing', (route) => route.fulfill({ json: apiListing }));
  await page.route('**/api/images/image', (route) =>
    route.fulfill({ path: 'e2e/fixtures/local-test.png', contentType: 'image/png' }),
  );
});

test('seller confirms sharing a valid private number through an idempotent chat message', async ({
  page,
}) => {
  await page.route('**/api/auth/me', (route) =>
    route.fulfill({
      json: { id: 'seller', name: 'Ana', email: 'a@upc.edu.pe', payment_phone: '987654321' },
    }),
  );
  let messages: object[] = [];
  const sent: { content: string; clientId: string }[] = [];
  await page.route(/\/api\/conversations\/chat(?:\?.*)?$/, (route) =>
    route.fulfill({ json: { ...detail, messages } }),
  );
  await page.route('**/api/conversations/chat/messages*', (route) => {
    const payload = route.request().postDataJSON();
    sent.push(payload);
    if (sent.length === 1) return route.abort();
    messages = [
      {
        id: 'phone-message',
        conversation_id: 'chat',
        sender_id: 'seller',
        content: payload.content,
        created_at: '2026-10-25T12:00:00Z',
      },
    ];
    return route.fulfill({ json: { ...detail, messages } });
  });
  await page.goto('/conversaciones/chat');
  await page.getByLabel('Escribe un mensaje…', { exact: true }).fill('Borrador que se conserva');
  await page.getByRole('button', { name: 'Compartir número de pago', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('987654321');
  expect(sent).toHaveLength(0);
  await dialog.getByRole('button', { name: 'Compartir número de pago', exact: true }).click();
  await expect(dialog.getByRole('alert')).toBeVisible();
  await dialog.getByRole('button', { name: 'Compartir número de pago', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  expect(sent[0]!.clientId).toBe(sent[1]!.clientId);
  await expect(page.getByLabel('Escribe un mensaje…', { exact: true })).toHaveValue(
    'Borrador que se conserva',
  );
});
test('legacy invalid payment numbers cannot be shared from the chat', async ({ page }) => {
  await page.route('**/api/auth/me', (route) =>
    route.fulfill({
      json: { id: 'seller', name: 'Ana', email: 'a@upc.edu.pe', payment_phone: '+51 987 654 321' },
    }),
  );
  await page.route(/\/api\/conversations\/chat(?:\?.*)?$/, (route) =>
    route.fulfill({ json: detail }),
  );
  await page.goto('/conversaciones/chat');
  await expect(
    page.getByRole('button', { name: 'Compartir número de pago', exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('link', { name: 'Configura un número de pago de 9 dígitos en tu perfil' }),
  ).toHaveAttribute('href', '/perfil?section=preferencias');
  await expect(page.getByText('+51 987 654 321', { exact: true })).toHaveCount(0);
});
test('inbox error/loading/empty and retry do not fabricate conversations', async ({ page }) => {
  let release!: () => void;
  const gate = new Promise<void>((done) => {
    release = done;
  });
  let fail = true;
  await page.route('**/api/conversations?*', async (route) => {
    await gate;
    await route.fulfill({ status: fail ? 500 : 200, json: fail ? { message: 'Offline' } : [] });
  });
  await page.goto('/chats');
  await expect(page.getByRole('status')).toContainText('Cargando');
  release();
  await expect(page.getByRole('alert')).toContainText('No se pudieron cargar los datos');
  await expect(page.getByText('Todavía no tienes conversaciones', { exact: true })).toHaveCount(0);
  fail = false;
  await page.getByRole('button', { name: 'Volver a intentar', exact: true }).click();
  await expect(page.getByText('Todavía no tienes conversaciones', { exact: true })).toBeVisible();
});
test('send failure retains the draft, retry sends once and locale changes translate chat UI', async ({
  page,
}) => {
  let messages: object[] = [],
    attempts = 0;
  await page.route(/\/api\/conversations\/chat(?:\?.*)?$/, (route) =>
    route.fulfill({ json: { ...detail, messages } }),
  );
  await page.route('**/api/conversations/chat/messages*', async (route) => {
    attempts++;
    expect(route.request().headers()['x-upcx-client']).toBe('web');
    expect(route.request().postDataJSON()).toMatchObject({ content: '¿Sigue disponible?' });
    expect(route.request().postDataJSON().clientId).toMatch(/^[0-9a-f-]{36}$/);
    if (attempts === 1) {
      await route.fulfill({ status: 503, json: { message: 'Offline' } });
      return;
    }
    messages = [
      {
        id: 'new',
        conversation_id: 'chat',
        sender_id: 'buyer',
        content: '¿Sigue disponible?',
        created_at: detail.created_at,
      },
    ];
    await route.fulfill({ json: { ...detail, messages } });
  });
  await page.goto('/conversaciones/chat');
  // Without words the round button records a voice note; with them it sends.
  await expect(page.getByRole('button', { name: 'Grabar nota de voz', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Enviar', exact: true })).toHaveCount(0);
  await page.getByLabel('Escribe un mensaje…', { exact: true }).fill('¿Sigue disponible?');
  await page.getByRole('button', { name: 'Enviar', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('No se pudo confirmar el envío');
  await expect(page.getByLabel('Escribe un mensaje…', { exact: true })).toHaveValue(
    '¿Sigue disponible?',
  );
  await expect(page.locator('.chat-message')).toHaveCount(0);
  await page.getByRole('button', { name: 'Reintentar envío', exact: true }).click();
  await expect(page.locator('.chat-message--sent')).toContainText('¿Sigue disponible?');
  expect(attempts).toBe(2);
  await expect(page.getByRole('alert')).toHaveCount(0);
  await page.getByRole('button', { name: 'English', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Talk. Coordinate. Connect.');
  await expect(page.getByLabel('Write a message…', { exact: true })).toBeVisible();
});
test('401 during conversation load sends the user to login and removes message UI', async ({
  page,
}) => {
  await page.route(/\/api\/conversations\/chat(?:\?.*)?$/, (route) =>
    route.fulfill({ status: 401, json: { message: 'Expired' } }),
  );
  await page.goto('/conversaciones/chat');
  await expect(page).toHaveURL(/\/acceso\/iniciar-sesion$/);
  await expect(page.getByLabel('Escribe un mensaje…', { exact: true })).toHaveCount(0);
});
test('conversation load error can recover, including an unavailable listing image', async ({
  page,
}) => {
  let fail = true;
  await page.route(/\/api\/conversations\/chat(?:\?.*)?$/, (route) =>
    route.fulfill({ status: fail ? 500 : 200, json: fail ? { message: 'Offline' } : detail }),
  );
  await page.route('**/api/listings/listing', (route) =>
    route.fulfill({ status: 404, json: { message: 'Withdrawn' } }),
  );
  await page.goto('/conversaciones/chat');
  await expect(page.getByRole('alert')).toContainText('No se pudo cargar la conversación');
  fail = false;
  await page.getByRole('button', { name: 'Volver a intentar', exact: true }).click();
  await expect(page.getByLabel('Escribe un mensaje…', { exact: true })).toBeVisible();
  await expect(page.locator('.chat-context')).toContainText('Libro de cálculo');
  await expect(page.locator('.chat-context')).toContainText('Villa');
});

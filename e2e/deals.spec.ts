import { expect, test } from '@playwright/test';
const summary = {
  id: 'chat',
  listing_id: 'listing',
  buyer_id: 'buyer',
  seller_name: 'Ana',
  buyer_name: 'Bruno',
  title: 'Libro',
  created_at: '2026-10-08T10:00:00Z',
  last_activity_at: '2026-10-08T10:00:00Z',
};
const base = {
  ...summary,
  seller_id: 'seller',
  campus: 'Villa',
  price: 20,
  listing_status: 'available',
  messages: [],
  deal: null,
};
const agreement = {
  id: 'deal',
  conversation_id: 'chat',
  price: 18,
  campus: 'Villa',
  meeting_point: 'Biblioteca',
  meeting_at: '2099-12-01T15:30:00Z',
  buyer_accepted: false,
  seller_accepted: true,
  buyer_confirmed: false,
  seller_confirmed: false,
  status: 'proposed',
};
test.beforeEach(async ({ page }) => {
  await page.route('**/api/auth/me', (route) =>
    route.fulfill({ json: { id: 'buyer', name: 'Bruno', email: 'b@upc.edu.pe' } }),
  );
  await page.route('**/api/conversations?*', (route) => route.fulfill({ json: [summary] }));
  await page.route('**/api/listings/listing', (route) =>
    route.fulfill({ status: 404, json: { message: 'Not found' } }),
  );
});
test('W11 validates price, place, campus and future date, retains draft on 400, refreshes on 409', async ({
  page,
}) => {
  let detail: object = base,
    posts = 0;
  await page.route('**/api/conversations/chat', (route) => route.fulfill({ json: detail }));
  await page.route('**/api/conversations/chat/deal', async (route) => {
    posts++;
    expect(Object.keys(route.request().postDataJSON()).sort()).toEqual([
      'campus',
      'meetingAt',
      'meetingPoint',
      'price',
    ]);
    expect(route.request().headers()['x-upcx-client']).toBe('web');
    if (posts === 1) await route.fulfill({ status: 400, json: { message: 'Invalid' } });
    else {
      detail = { ...base, deal: { ...agreement, status: 'cancelled' } };
      await route.fulfill({ status: 409, json: { message: 'Existing agreement' } });
    }
  });
  await page.goto('/conversaciones/chat/acuerdo');
  await page.getByLabel('Precio acordado en soles', { exact: true }).fill('0');
  await page.getByLabel('Campus', { exact: true }).selectOption('Monterrico');
  await page.getByLabel('Fecha', { exact: true }).fill('2000-01-01');
  await page.getByLabel('Hora', { exact: true }).fill('10:00');
  await page.getByRole('button', { name: 'Enviar propuesta', exact: true }).click();
  await expect(page.getByText('Elige una fecha y hora futuras.', { exact: true })).toBeVisible();
  await expect(
    page.getByText('El campus debe coincidir con el aviso: Villa.', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText('Escribe un punto de encuentro de entre 1 y 200 caracteres.', { exact: true }),
  ).toBeVisible();
  expect(posts).toBe(0);
  await page.getByLabel('Precio acordado en soles', { exact: true }).fill('18');
  await page.getByLabel('Campus', { exact: true }).selectOption('Villa');
  await page.getByLabel('Punto de encuentro', { exact: true }).fill('Biblioteca');
  await page.getByLabel('Fecha', { exact: true }).fill('2099-12-01');
  await page.getByRole('button', { name: 'Enviar propuesta', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('revisa los datos');
  await expect(page.getByLabel('Punto de encuentro', { exact: true })).toHaveValue('Biblioteca');
  await page.getByRole('button', { name: 'Enviar propuesta', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Revisa el estado actualizado');
  await expect(page.getByText('Acuerdo cancelado', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Enviar propuesta', exact: true })).toHaveCount(0);
  expect(posts).toBe(2);
});
test('W11 pending counterpart, duplicate acceptance protection, persistence, cancel and English', async ({
  page,
}) => {
  let detail = { ...base, deal: agreement },
    accepts = 0;
  await page.route('**/api/conversations/chat', (route) => route.fulfill({ json: detail }));
  await page.route('**/api/conversations/chat/deal/accept', async (route) => {
    accepts++;
    await new Promise((done) => setTimeout(done, 400));
    detail = {
      ...detail,
      listing_status: 'reserved',
      deal: { ...agreement, buyer_accepted: true, status: 'agreed' },
    };
    await route.fulfill({ json: detail });
  });
  await page.route('**/api/conversations/chat/deal/cancel', async (route) => {
    detail = {
      ...detail,
      listing_status: 'available',
      deal: { ...detail.deal, status: 'cancelled' },
    };
    await route.fulfill({ json: detail });
  });
  await page.goto('/conversaciones/chat/acuerdo');
  await expect(page.getByText('Pendiente de tu respuesta', { exact: true })).toBeVisible();
  const accept = page.getByRole('button', { name: 'Aceptar propuesta', exact: true });
  await accept.click();
  await expect(accept).toBeDisabled();
  await expect(page.getByText('Aceptado por ambos', { exact: true })).toBeVisible();
  expect(accepts).toBe(1);
  await page.reload();
  await expect(page.getByText('El aviso está reservado.', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Cancelar acuerdo', exact: true }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Conservar acuerdo', exact: true })
    .click();
  await expect(page.getByText('Aceptado por ambos', { exact: true })).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('button', { name: 'Cancelar acuerdo', exact: true }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Cancelar acuerdo', exact: true })
    .click();
  await expect(page.getByText('Acuerdo cancelado', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Cancelar acuerdo', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'English', exact: true }).click();
  await expect(page.getByText('Agreement cancelled', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Meet on campus.');
});

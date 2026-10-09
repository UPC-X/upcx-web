import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
const png = readFileSync(resolve('e2e/fixtures/local-test.png'));
const evidence = {
  id: 'receipt',
  conversation_id: 'chat',
  deal_id: 'deal',
  author_id: 'seller',
  image_id: 'secret',
  image_url: '/api/payment-evidences/receipt/image',
  created_at: '2026-10-08T12:00:00Z',
};
const deal = {
  id: 'deal',
  conversation_id: 'chat',
  price: 18,
  campus: 'Villa',
  meeting_point: 'Biblioteca',
  meeting_at: '2099-12-01T15:30:00Z',
  buyer_accepted: true,
  seller_accepted: true,
  buyer_confirmed: false,
  seller_confirmed: false,
  status: 'agreed',
};
const detail = {
  id: 'chat',
  listing_id: 'listing',
  buyer_id: 'buyer',
  seller_id: 'seller',
  buyer_name: 'Bruno',
  seller_name: 'Ana',
  title: 'Libro',
  price: 20,
  campus: 'Villa',
  listing_status: 'reserved',
  messages: [],
  deal,
  created_at: evidence.created_at,
  last_activity_at: evidence.created_at,
};
const listing = {
  id: 'listing',
  seller_id: 'seller',
  title: 'Libro',
  description: 'Un libro',
  price: 20,
  campus: 'Villa',
  category: 'Libros',
  condition: 'Usado',
  status: 'reserved',
  reserved_deal_id: 'deal',
  image_id: null,
  created_at: evidence.created_at,
  seller_name: 'Ana',
};
test.beforeEach(async ({ page }) => {
  await page.route('**/api/auth/me', (route) =>
    route.fulfill({ json: { id: 'buyer', name: 'Bruno', email: 'b@upc.edu.pe' } }),
  );
  await page.route('**/api/conversations/chat', (route) => route.fulfill({ json: detail }));
  await page.route('**/api/listings/listing', (route) => route.fulfill({ json: listing }));
  await page.route('**/api/conversations/chat/payment-evidences', (route) =>
    route.fulfill({ json: [] }),
  );
  await page.route('**/api/payment-evidences/receipt/image', (route) =>
    route.fulfill({
      body: png,
      contentType: 'image/png',
      headers: { 'Cache-Control': 'no-store' },
    }),
  );
});
test('W12 preview, explicit confirmation, multipart, duplicates, persistence and English', async ({
  page,
}) => {
  let rows: object[] = [],
    posts = 0;
  await page.route('**/api/conversations/chat/payment-evidences', async (route) => {
    if (route.request().method() === 'POST') {
      posts++;
      expect(route.request().headers()['x-upcx-client']).toBe('web');
      expect(route.request().headers()['content-type']).toContain('multipart/form-data; boundary=');
      expect(route.request().postDataBuffer()?.toString()).toContain('name="file"');
      await new Promise((done) => setTimeout(done, 300));
      rows = [evidence];
      await route.fulfill({ json: evidence });
    } else await route.fulfill({ json: rows });
  });
  await page.goto('/conversaciones/chat/acuerdo');
  await page.getByRole('link', { name: 'Evidencias de pago', exact: true }).click();
  await page
    .getByLabel('Seleccionar imagen', { exact: true })
    .setInputFiles({ name: 'evidencia-ficticia.png', mimeType: 'image/png', buffer: png });
  await expect(
    page.getByAltText('Vista previa de la imagen seleccionada', { exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Compartir evidencia', exact: true }).click();
  expect(posts).toBe(0);
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Seguir revisando', exact: true })
    .click();
  expect(posts).toBe(0);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('button', { name: 'Compartir evidencia', exact: true }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Compartir evidencia', exact: true })
    .click();
  await expect(
    page.getByRole('dialog').getByRole('button', { name: 'Adjuntando…', exact: true }),
  ).toBeDisabled();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByText('Evidencia adjuntada', { exact: true })).toBeVisible();
  expect(posts).toBe(1);
  await expect(page.getByAltText('Imagen de la evidencia compartida por Ana')).toBeVisible();
  expect(
    await page
      .getByAltText('Imagen de la evidencia compartida por Ana')
      .evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0),
  ).toBe(true);
  await page.reload();
  await expect(page.getByText('Compartido por Ana', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'English', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Share a receipt, if you need to.',
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
for (const state of ['proposed', 'cancelled', 'completed'])
  test('W12 read-only ' + state, async ({ page }) => {
    await page.route('**/api/conversations/chat', (route) =>
      route.fulfill({
        json: {
          ...detail,
          deal: { ...deal, status: state },
          listing_status: state === 'completed' ? 'sold' : 'available',
        },
      }),
    );
    await page.route('**/api/conversations/chat/payment-evidences', (route) =>
      route.fulfill({ json: [evidence] }),
    );
    await page.goto('/conversaciones/chat/evidencias');
    await expect(page.getByAltText('Imagen de la evidencia compartida por Ana')).toBeVisible();
    await expect(page.getByLabel('Seleccionar imagen', { exact: true })).toHaveCount(0);
    await expect(
      page.getByRole('button', { name: 'Compartir evidencia', exact: true }),
    ).toHaveCount(0);
  });
test('W12 different reservation blocks new uploads', async ({ page }) => {
  await page.route('**/api/listings/listing', (route) =>
    route.fulfill({ json: { ...listing, reserved_deal_id: 'another' } }),
  );
  await page.goto('/conversaciones/chat/evidencias');
  await expect(
    page.getByText('Todavía no hay evidencias compartidas.', { exact: true }),
  ).toBeVisible();
  await expect(page.getByLabel('Seleccionar imagen', { exact: true })).toHaveCount(0);
});
test('W12 validates actual format, empty, size, megapixels and corrupt image', async ({ page }) => {
  await page.goto('/conversaciones/chat/evidencias');
  const input = page.getByLabel('Seleccionar imagen', { exact: true });
  await expect(input).toBeEnabled();
  const tooMany = Buffer.from(png);
  tooMany.writeUInt32BE(5001, 16);
  tooMany.writeUInt32BE(4000, 20);
  for (const [buffer, text] of [
    [Buffer.from('not an image'), 'Selecciona una imagen JPEG o PNG.'],
    [Buffer.alloc(0), 'Selecciona una imagen de hasta 5 MB que no esté vacía.'],
    [Buffer.alloc(5 * 1024 * 1024 + 1), 'Selecciona una imagen de hasta 5 MB que no esté vacía.'],
    [tooMany, 'La imagen no debe superar los 20 megapíxeles.'],
    [png.subarray(0, 33), 'No se pudo abrir esta imagen. Selecciona otro JPEG o PNG.'],
  ] as const) {
    await input.setInputFiles({ name: 'fake.png', mimeType: 'image/png', buffer });
    await expect(page.getByRole('alert')).toContainText(text);
    await expect(
      page.getByRole('button', { name: 'Compartir evidencia', exact: true }),
    ).toBeDisabled();
  }
});
for (const [status, text] of [
  [400, 'La imagen no es válida'],
  [403, 'No tienes permiso'],
  [404, 'No se encontró'],
  [409, 'El acuerdo o la reserva cambió'],
  [413, 'El archivo supera'],
  [503, 'El almacenamiento no está disponible'],
] as const)
  test('W12 upload error ' + status, async ({ page }) => {
    await page.route('**/api/conversations/chat/payment-evidences', (route) =>
      route.request().method() === 'POST'
        ? route.fulfill({ status, json: { message: 'Rejected' } })
        : route.fulfill({ json: [] }),
    );
    await page.goto('/conversaciones/chat/evidencias');
    await page
      .getByLabel('Seleccionar imagen', { exact: true })
      .setInputFiles({ name: 'ficticia.png', mimeType: 'image/png', buffer: png });
    await expect(page.getByAltText('Vista previa de la imagen seleccionada')).toBeVisible();
    await page.getByRole('button', { name: 'Compartir evidencia', exact: true }).click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Compartir evidencia', exact: true })
      .click();
    await expect(page.getByRole('alert').first()).toContainText(text);
    await expect(page.getByText('Evidencia adjuntada', { exact: true })).toHaveCount(0);
  });
test('W12 private image 401 uses existing session expiration', async ({ page }) => {
  await page.route('**/api/conversations/chat/payment-evidences', (route) =>
    route.fulfill({ json: [evidence] }),
  );
  await page.route('**/api/payment-evidences/receipt/image', (route) =>
    route.fulfill({ status: 401, json: { message: 'Expired' } }),
  );
  await page.goto('/conversaciones/chat/evidencias');
  await expect(page).toHaveURL(new RegExp('acceso/iniciar-sesion'));
});
test('W12 failed private image has no public fallback and can retry storage failure', async ({
  page,
}) => {
  let calls = 0,
    publicCalls = 0;
  page.on('request', (request) => {
    if (request.url().includes('/api/images/secret')) publicCalls++;
  });
  await page.route('**/api/conversations/chat/payment-evidences', (route) =>
    route.fulfill({ json: [evidence] }),
  );
  await page.route('**/api/payment-evidences/receipt/image', (route) =>
    ++calls === 1
      ? route.fulfill({ status: 503, json: { message: 'Storage' } })
      : route.fulfill({ body: png, contentType: 'image/png' }),
  );
  await page.goto('/conversaciones/chat/evidencias');
  await expect(page.getByRole('alert')).toContainText('El almacenamiento no está disponible');
  await page.getByRole('button', { name: 'Reintentar', exact: true }).click();
  await expect(page.getByAltText('Imagen de la evidencia compartida por Ana')).toBeVisible();
  expect(publicCalls).toBe(0);
});

test('W12 valid JPEG preview is accepted and can be removed', async ({ page }) => {
  await page.goto('/conversaciones/chat/evidencias');
  const jpeg = Buffer.from(
    await page.evaluate(() => {
      const canvas = document.createElement('canvas');
      canvas.width = 40;
      canvas.height = 30;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#a6192e';
      ctx.fillRect(0, 0, 40, 30);
      return canvas.toDataURL('image/jpeg').split(',')[1]!;
    }),
    'base64',
  );
  await page
    .getByLabel('Seleccionar imagen', { exact: true })
    .setInputFiles({ name: 'ficticia.jpg', mimeType: 'image/jpeg', buffer: jpeg });
  await expect(
    page.getByAltText('Vista previa de la imagen seleccionada', { exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Quitar imagen', exact: true }).click();
  await expect(
    page.getByAltText('Vista previa de la imagen seleccionada', { exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Compartir evidencia', exact: true }),
  ).toBeDisabled();
});

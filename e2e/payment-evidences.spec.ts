import { mockCommunication } from './helpers/communication';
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
  method: null as string | null,
  amount: null as number | null,
  reference: null as string | null,
  status: 'sent',
  reviewed_by: null as string | null,
  reviewed_at: null as string | null,
  note: null as string | null,
  replaces_id: null as string | null,
  replaced_by: null as string | null,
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
  revision: 1,
  created_at: evidence.created_at,
  updated_at: evidence.created_at,
  holds_reservation: true,
  events: [],
  reviews: [],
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
  continuous: false,
  messages: [],
  deal,
  deal_history: [deal],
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
/** The text fields of a multipart body, by name; the file part is left out. */
function fields(body: string) {
  return Object.fromEntries(
    [...body.matchAll(/name="(\w+)"\r\n\r\n([^\r]*)\r\n/g)].map(([, name, value]) => [name, value]),
  );
}
const card = (page: import('@playwright/test').Page, text: string) =>
  page.getByRole('article').filter({ hasText: text });
test.beforeEach(async ({ page }) => {
  await mockCommunication(page);
  await page.route('**/api/auth/me', (route) =>
    route.fulfill({ json: { id: 'buyer', name: 'Bruno', email: 'b@upc.edu.pe' } }),
  );
  await page.route(/\/api\/conversations\/chat(?:\?.*)?$/, (route) =>
    route.fulfill({ json: detail }),
  );
  await page.route('**/api/listings/listing', (route) => route.fulfill({ json: listing }));
  await page.route('**/api/conversations/chat/payment-evidences', (route) =>
    route.fulfill({ json: [] }),
  );
  await page.route('**/api/payment-evidences/*/image', (route) =>
    route.fulfill({
      body: png,
      contentType: 'image/png',
      headers: { 'Cache-Control': 'no-store' },
    }),
  );
});
test('W12 preview, declared details, explicit confirmation, multipart, duplicates, persistence and English', async ({
  page,
}) => {
  const mine = {
    ...evidence,
    id: 'mine',
    author_id: 'buyer',
    method: 'yape',
    amount: 40.5,
    reference: 'A1',
  };
  let rows: object[] = [],
    posts = 0,
    sent: Record<string, string> = {};
  await page.route('**/api/conversations/chat/payment-evidences', async (route) => {
    if (route.request().method() === 'POST') {
      posts++;
      expect(route.request().headers()['x-upcx-client']).toBe('web');
      expect(route.request().headers()['content-type']).toContain('multipart/form-data; boundary=');
      const body = route.request().postDataBuffer()?.toString() ?? '';
      expect(body).toContain('name="file"');
      sent = fields(body);
      await new Promise((done) => setTimeout(done, 300));
      rows = [mine];
      await route.fulfill({ json: mine });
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
  await page.getByLabel('Medio de pago', { exact: true }).selectOption('yape');
  await page.getByLabel('Importe en soles', { exact: true }).fill('40,5');
  await page.getByLabel('Referencia', { exact: true }).fill('A1');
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
  expect(sent).toEqual({ dealId: 'deal', method: 'yape', amount: '40.5', reference: 'A1' });
  await expect(page.getByLabel('Importe en soles', { exact: true })).toHaveValue('');
  const shared = card(page, 'Compartido por Bruno');
  await expect(shared.getByAltText('Imagen de la evidencia compartida por Bruno')).toBeVisible();
  expect(
    await shared
      .getByAltText('Imagen de la evidencia compartida por Bruno')
      .evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0),
  ).toBe(true);
  await expect(shared.getByText('Pendiente de respuesta', { exact: true })).toBeVisible();
  await expect(shared.getByText('Yape', { exact: true })).toBeVisible();
  await expect(shared.getByText('S/ 40.50', { exact: true })).toBeVisible();
  // The author cannot answer an own receipt.
  await expect(shared.getByRole('button', { name: 'Confirmar recepción' })).toHaveCount(0);
  await page.reload();
  await expect(page.getByText('Compartido por Bruno', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'English', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Share a receipt, if you need to.',
  );
  await expect(page.getByText('Awaiting response', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
test('W12 the author corrects a receipt with a new one that keeps the earlier in the history', async ({
  page,
}) => {
  const mine = { ...evidence, id: 'mine', author_id: 'buyer', method: 'plin', amount: 40 };
  const fix = { ...mine, id: 'fix', amount: 45, replaces_id: 'mine' };
  let rows: object[] = [mine],
    sent: Record<string, string> = {};
  await page.route('**/api/conversations/chat/payment-evidences', async (route) => {
    if (route.request().method() === 'POST') {
      sent = fields(route.request().postDataBuffer()?.toString() ?? '');
      rows = [{ ...mine, replaced_by: 'fix' }, fix];
      await route.fulfill({ json: fix });
    } else await route.fulfill({ json: rows });
  });
  await page.goto('/conversaciones/chat/evidencias');
  await card(page, 'Compartido por Bruno')
    .getByRole('button', { name: 'Corregir evidencia', exact: true })
    .click();
  await expect(page.getByText(/Estás corrigiendo la evidencia del/)).toBeVisible();
  await expect(page.getByLabel('Medio de pago', { exact: true })).toHaveValue('plin');
  await expect(page.getByLabel('Importe en soles', { exact: true })).toHaveValue('40');
  await page.getByLabel('Importe en soles', { exact: true }).fill('45');
  await page
    .getByLabel('Seleccionar imagen', { exact: true })
    .setInputFiles({ name: 'correccion-ficticia.png', mimeType: 'image/png', buffer: png });
  await page.getByRole('button', { name: 'Compartir evidencia', exact: true }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Compartir evidencia', exact: true })
    .click();
  await expect(page.getByText('Evidencia adjuntada', { exact: true })).toBeVisible();
  expect(sent).toEqual({ dealId: 'deal', replacesId: 'mine', method: 'plin', amount: '45' });
  await expect(page.getByText(/Estás corrigiendo la evidencia del/)).toHaveCount(0);
  await expect(
    card(page, 'Se corrigió con una evidencia más reciente.').getByRole('button', {
      name: 'Corregir evidencia',
    }),
  ).toHaveCount(0);
  await expect(card(page, 'Corrige una evidencia anterior.')).toContainText('S/ 45.00');
});
test('W12 the other participant disputes one receipt with a note and confirms another', async ({
  page,
}) => {
  await page.route('**/api/auth/me', (route) =>
    route.fulfill({ json: { id: 'seller', name: 'Ana', email: 'a@upc.edu.pe' } }),
  );
  const first = { ...evidence, id: 'first', author_id: 'buyer', reference: '1111' };
  const second = { ...evidence, id: 'second', author_id: 'buyer', reference: '2222' };
  const answered = { reviewed_by: 'seller', reviewed_at: '2026-10-08T13:00:00Z' };
  let rows: object[] = [first, second];
  const answers: [string, string | undefined][] = [];
  await page.route('**/api/conversations/chat/payment-evidences', (route) =>
    route.fulfill({ json: rows }),
  );
  await page.route('**/api/payment-evidences/*/disputed', async (route) => {
    answers.push([route.request().url(), route.request().postData() ?? undefined]);
    const disputed = { ...first, ...answered, status: 'disputed', note: 'El importe no coincide' };
    rows = [disputed, second];
    await route.fulfill({ json: disputed });
  });
  await page.route('**/api/payment-evidences/*/received', async (route) => {
    answers.push([route.request().url(), route.request().postData() ?? undefined]);
    const received = { ...second, ...answered, status: 'received' };
    rows = [rows[0]!, received];
    await route.fulfill({ json: received });
  });
  await page.goto('/conversaciones/chat/evidencias');
  const dialog = page.getByRole('dialog');
  await card(page, '1111')
    .getByRole('button', { name: 'Reportar discrepancia', exact: true })
    .click();
  await expect(dialog).toContainText('para que Bruno pueda corregir la evidencia.');
  await dialog
    .getByLabel('Qué no coincide (opcional)', { exact: true })
    .fill('El importe no coincide');
  await dialog.getByRole('button', { name: 'Reportar discrepancia', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(card(page, '1111').getByText('Con discrepancia', { exact: true })).toBeVisible();
  await expect(card(page, '1111')).toContainText('El importe no coincide');
  await expect(card(page, '1111')).toContainText('Respondido por Ana');
  await expect(card(page, '1111').getByRole('button')).toHaveCount(0);
  await card(page, '2222')
    .getByRole('button', { name: 'Confirmar recepción', exact: true })
    .click();
  await expect(dialog).toContainText('Confírmalo solo si el dinero ya llegó a tu cuenta.');
  await dialog.getByRole('button', { name: 'Confirmar recepción', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(card(page, '2222').getByText('Recepción confirmada', { exact: true })).toBeVisible();
  expect(answers.map(([url, body]) => [new URL(url).pathname, body && JSON.parse(body)])).toEqual([
    ['/api/payment-evidences/first/disputed', { note: 'El importe no coincide' }],
    ['/api/payment-evidences/second/received', undefined],
  ]);
});
test('W12 declared details the API would reject are not sent', async ({ page }) => {
  let posts = 0;
  await page.route('**/api/conversations/chat/payment-evidences', (route) => {
    if (route.request().method() === 'POST') posts++;
    return route.fulfill({ json: [] });
  });
  await page.goto('/conversaciones/chat/evidencias');
  await page
    .getByLabel('Seleccionar imagen', { exact: true })
    .setInputFiles({ name: 'ficticia.png', mimeType: 'image/png', buffer: png });
  await page.getByLabel('Importe en soles', { exact: true }).fill('0');
  await page.getByLabel('Referencia', { exact: true }).fill('A-1');
  await page.getByRole('button', { name: 'Compartir evidencia', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Compartir evidencia', exact: true }).click();
  await expect(dialog.getByRole('alert')).toHaveText(
    'Revisa el importe y la referencia antes de adjuntar.',
  );
  await dialog.getByRole('button', { name: 'Seguir revisando', exact: true }).click();
  await expect(
    page.getByText('Ingresa un importe mayor que 0 con hasta dos decimales.', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText('La referencia tiene de 1 a 4 letras o dígitos.', { exact: true }),
  ).toBeVisible();
  expect(posts).toBe(0);
});
for (const state of ['proposed', 'cancelled', 'completed', 'no_show'])
  test('W12 read-only ' + state, async ({ page }) => {
    const current = { ...deal, status: state, holds_reservation: state === 'proposed' };
    await page.route(/\/api\/conversations\/chat(?:\?.*)?$/, (route) =>
      route.fulfill({
        json: {
          ...detail,
          deal: current,
          deal_history: [current],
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
test('W12 an agreed single item whose deal does not hold the reservation takes no uploads', async ({
  page,
}) => {
  const current = { ...deal, holds_reservation: false };
  await page.route(/\/api\/conversations\/chat(?:\?.*)?$/, (route) =>
    route.fulfill({ json: { ...detail, deal: current, deal_history: [current] } }),
  );
  await page.goto('/conversaciones/chat/evidencias');
  await expect(
    page.getByText('Todavía no hay evidencias compartidas.', { exact: true }),
  ).toBeVisible();
  await expect(page.getByLabel('Seleccionar imagen', { exact: true })).toHaveCount(0);
});
test('W12 a past deal shows only its receipts and links back to the current one', async ({
  page,
}) => {
  const old = {
    ...deal,
    id: 'old',
    status: 'completed',
    buyer_confirmed: true,
    seller_confirmed: true,
    holds_reservation: false,
    meeting_at: '2026-10-01T15:00:00Z',
  };
  const current = { ...deal, id: 'next', holds_reservation: false };
  await page.route(/\/api\/conversations\/chat(?:\?.*)?$/, (route) =>
    route.fulfill({
      json: {
        ...detail,
        listing_status: 'available',
        continuous: true,
        deal: current,
        deal_history: [current, old],
      },
    }),
  );
  await page.route('**/api/conversations/chat/payment-evidences', (route) =>
    route.fulfill({
      json: [
        { ...evidence, id: 'then', deal_id: 'old', reference: '1111' },
        { ...evidence, id: 'now', deal_id: 'next', reference: '2222' },
      ],
    }),
  );
  await page.goto('/conversaciones/chat/evidencias?acuerdo=old');
  await expect(page.getByText(/Estás viendo las evidencias del acuerdo del/)).toBeVisible();
  await expect(card(page, '1111')).toBeVisible();
  await expect(card(page, '2222')).toHaveCount(0);
  await expect(page.getByLabel('Seleccionar imagen', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Gestionar entrega', exact: true })).toHaveAttribute(
    'href',
    '/conversaciones/chat/cierre?acuerdo=old',
  );
  await page.getByRole('link', { name: 'Ver el acuerdo actual', exact: true }).click();
  await expect(card(page, '2222')).toBeVisible();
  await expect(card(page, '1111')).toHaveCount(0);
  await expect(page.getByLabel('Seleccionar imagen', { exact: true })).toBeEnabled();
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
for (const [status, code, text] of [
  [400, undefined, 'La imagen no es válida'],
  [403, undefined, 'No tienes permiso'],
  [404, undefined, 'No se encontró'],
  [409, undefined, 'El acuerdo o la reserva cambió'],
  [409, 'evidence.reservation_lost', 'El aviso ya no está reservado para este acuerdo.'],
  [413, undefined, 'El archivo supera'],
  [503, undefined, 'El almacenamiento no está disponible'],
] as const)
  test('W12 upload error ' + status + (code ? ' ' + code : ''), async ({ page }) => {
    await page.route('**/api/conversations/chat/payment-evidences', (route) =>
      route.request().method() === 'POST'
        ? route.fulfill({ status, json: { message: 'Rejected', ...(code ? { code } : {}) } })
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

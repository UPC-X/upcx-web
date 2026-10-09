import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { expect, test } from '@playwright/test';
import { loginLocalAccount } from './helpers/localAccount';
test.skip(
  process.env.UPCX_LIVE_API !== '1',
  'Local API and Mailpit; creates synthetic accounts and listings.',
);
test.setTimeout(120_000);
test.use({ actionTimeout: 15000 });
test('W12 real: private evidence, counterpart reading, access control and cancelled agreement reading', async ({
  page: a,
  browser,
}, info) => {
  const bContext = await browser.newContext({
      baseURL: 'http://127.0.0.1:4200',
      viewport: info.project.use.viewport,
      isMobile: info.project.name === 'mobile',
    }),
    b = await bContext.newPage();
  const outsider = await browser.newContext({ baseURL: 'http://127.0.0.1:4200' });
  const headers = { 'X-UPCX-Client': 'web', Origin: 'http://127.0.0.1:4200' };
  const title = 'W12 ' + randomUUID();
  const listings: string[] = [],
    conversations: string[] = [];
  const errors: string[] = [],
    warnings: string[] = [];
  for (const page of [a, b]) {
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (message) => {
      if (/Vue warn|intlify/.test(message.text())) warnings.push(message.text());
    });
  }
  const input = {
    price: 22.5,
    campus: 'Monterrico',
    meetingPoint: 'Biblioteca, ingreso principal',
    meetingAt: new Date(Date.now() + 48 * 3600_000).toISOString(),
  };
  const future = new Date(Date.now() + 48 * 3600_000);
  const pad = (n: number) => String(n).padStart(2, '0');
  const date =
    future.getFullYear() + '-' + pad(future.getMonth() + 1) + '-' + pad(future.getDate());
  async function propose(page: typeof a) {
    await page.getByLabel('Precio acordado en soles', { exact: true }).fill('22.50');
    await page.getByLabel('Punto de encuentro', { exact: true }).fill(input.meetingPoint);
    await page.getByLabel('Fecha', { exact: true }).fill(date);
    await page.getByLabel('Hora', { exact: true }).fill('15:30');
    await page.getByRole('button', { name: 'Enviar propuesta', exact: true }).click();
  }
  try {
    await loginLocalAccount(a, 'W12 Estudiante A');
    await a.getByRole('link', { name: 'Publicar aviso', exact: true }).click();
    await a.getByLabel('Título', { exact: true }).fill(title);
    await a.getByLabel('Categoría', { exact: true }).selectOption({ label: 'Libros' });
    await a.getByLabel('Precio en soles', { exact: true }).fill('25.50');
    await a.getByLabel('Condición', { exact: true }).selectOption({ label: 'Usado' });
    await a.getByLabel('Campus de entrega', { exact: true }).selectOption({ label: 'Monterrico' });
    await a
      .getByLabel('Descripción', { exact: true })
      .fill('Prueba local de evidencia ficticia de pago.');
    await a.getByRole('button', { name: 'Continuar', exact: true }).click();
    await a.locator('input[type=file]').setInputFiles(resolve('e2e/fixtures/local-test.png'));
    await a.getByRole('button', { name: 'Previsualizar', exact: true }).click();
    await a.getByRole('button', { name: 'Publicar aviso', exact: true }).click();
    await expect(a).toHaveURL(/\/mis-avisos\/[^/]+$/);
    const listingId = new URL(a.url()).pathname.split('/').at(-1)!;
    listings.push(listingId);
    await loginLocalAccount(b, 'W12 Estudiante B');
    await b.getByLabel('Buscar avisos', { exact: true }).fill(title);
    await b.getByRole('button', { name: 'Buscar', exact: true }).click();
    await b.getByRole('link', { name: title, exact: true }).click();
    await b.getByRole('button', { name: 'Contactar', exact: true }).click();
    await expect(b).toHaveURL(/\/conversaciones\/[^/]+$/);
    const id = new URL(b.url()).pathname.split('/').at(-1)!;
    conversations.push(id);
    await b
      .getByLabel('Escribe un mensaje…', { exact: true })
      .fill('Hola, coordinemos la entrega.');
    await b.getByRole('button', { name: 'Enviar', exact: true }).click();
    await expect(b.locator('.chat-message')).toContainText('Hola, coordinemos');
    const synthetic = Buffer.from(
      await a.evaluate(() => {
        const canvas = document.createElement('canvas');
        canvas.width = 600;
        canvas.height = 420;
        const ctx = canvas.getContext('2d')!;
        ctx.fillStyle = '#faf9f7';
        ctx.fillRect(0, 0, 600, 420);
        ctx.fillStyle = '#a6192e';
        ctx.font = 'bold 28px sans-serif';
        ctx.fillText('EVIDENCIA FICTICIA', 40, 80);
        ctx.fillStyle = '#1c1b1a';
        ctx.font = '22px sans-serif';
        ctx.fillText('Prueba local UPC-X', 40, 140);
        ctx.fillText('Sin valor de pago', 40, 190);
        return canvas.toDataURL('image/png').split(',')[1]!;
      }),
      'base64',
    );
    const multipart = {
      file: { name: 'evidencia-ficticia.png', mimeType: 'image/png', buffer: synthetic },
    };
    const endpoint = '/api/conversations/' + id + '/payment-evidences';
    expect((await b.request.post(endpoint, { headers, multipart })).status()).toBe(409);
    await a.goto('/conversaciones/' + id + '/acuerdo');
    await propose(a);
    await expect(
      a.getByText('Esperando la aceptación de la otra persona.', { exact: true }),
    ).toBeVisible();
    expect((await b.request.post(endpoint, { headers, multipart })).status()).toBe(409);
    await b.goto('/conversaciones/' + id + '/acuerdo');
    await b.getByRole('button', { name: 'Aceptar propuesta', exact: true }).click();
    await expect(b.getByText('Aceptado por ambos', { exact: true })).toBeVisible();
    await b.getByRole('link', { name: 'Evidencias de pago', exact: true }).click();
    await b.getByLabel('Seleccionar imagen', { exact: true }).setInputFiles(multipart.file);
    await expect(b.getByAltText('Vista previa de la imagen seleccionada')).toBeVisible();
    await b.screenshot({ path: info.outputPath('w12-preview.png'), fullPage: true });
    await b.getByRole('button', { name: 'Compartir evidencia', exact: true }).click();
    const received = b.waitForResponse(
      (response) => response.url().endsWith(endpoint) && response.request().method() === 'POST',
    );
    await b
      .getByRole('dialog')
      .getByRole('button', { name: 'Compartir evidencia', exact: true })
      .click();
    const upload = await received;
    expect(upload.status()).toBe(200);
    expect(upload.headers()['cache-control']).toBe('no-store');
    const metadata = await upload.json();
    expect(metadata.author_id).toBe((await (await b.request.get('/api/auth/me')).json()).id);
    await expect(b.getByRole('dialog')).toHaveCount(0);
    await expect(b.getByText('Evidencia adjuntada', { exact: true })).toBeVisible();
    await a.goto('/conversaciones/' + id);
    await a.getByRole('link', { name: 'Evidencias de pago', exact: true }).click();
    const image = a.getByAltText('Imagen de la evidencia compartida por W12 Estudiante B', {
      exact: true,
    });
    await expect(image).toBeVisible();
    expect(
      await image.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth === 600),
    ).toBe(true);
    await a.reload();
    await expect(image).toBeVisible();
    const privatePath = '/api/payment-evidences/' + metadata.id + '/image';
    const privateImage = await a.request.get(privatePath);
    expect(privateImage.status()).toBe(200);
    expect(privateImage.headers()['cache-control']).toBe('no-store');
    expect(privateImage.headers()['content-type']).toContain('image/png');
    expect((await a.request.get('/api/images/' + metadata.image_id)).status()).toBe(404);
    expect((await outsider.request.get(privatePath)).status()).toBe(401);
    expect((await outsider.request.get(endpoint)).status()).toBe(401);
    expect((await outsider.request.post(endpoint, { headers, multipart })).status()).toBe(401);
    const c = await outsider.newPage();
    await loginLocalAccount(c, 'W12 tercera cuenta');
    expect((await c.request.get(privatePath)).status()).toBe(403);
    expect((await c.request.get(endpoint)).status()).toBe(403);
    expect((await c.request.post(endpoint, { headers, multipart })).status()).toBe(403);
    expect(
      (await a.request.get('/api/payment-evidences/' + randomUUID() + '/image')).status(),
    ).toBe(404);
    await c.goto('/conversaciones/' + id + '/evidencias');
    await expect(c.getByRole('alert')).toContainText('No tienes acceso');
    const invalid = {
      file: { name: 'fake.png', mimeType: 'image/png', buffer: Buffer.from('not an image') },
    };
    expect((await a.request.post(endpoint, { headers, multipart: invalid })).status()).toBe(400);
    const tooLarge = {
      file: { name: 'large.png', mimeType: 'image/png', buffer: Buffer.alloc(5 * 1024 * 1024 + 1) },
    };
    expect([400, 413]).toContain(
      (await a.request.post(endpoint, { headers, multipart: tooLarge })).status(),
    );
    await a.screenshot({ path: info.outputPath('w12-shared.png'), fullPage: true });
    expect(await a.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    // A separate agreement proves cancellation keeps evidence readable and prohibits further uploads.
    const firstListing = await (await a.request.get('/api/listings/' + listingId)).json();
    const created = await a.request.post('/api/listings', {
      headers,
      data: {
        title: title + ' cancelar',
        description: 'Caso independiente de lectura',
        price: 25.5,
        campus: 'Monterrico',
        category: 'Libros',
        condition: 'Usado',
        imageId: firstListing.image_id,
      },
    });
    expect(created.ok()).toBe(true);
    const secondListing = (await created.json()).id;
    listings.push(secondListing);
    const contact = await b.request.post('/api/listings/' + secondListing + '/contact', {
      headers,
    });
    const second = (await contact.json()).id;
    conversations.push(second);
    expect(
      (
        await b.request.post('/api/conversations/' + second + '/deal', { headers, data: input })
      ).status(),
    ).toBe(200);
    expect(
      (await a.request.post('/api/conversations/' + second + '/deal/accept', { headers })).status(),
    ).toBe(200);
    const secondEndpoint = '/api/conversations/' + second + '/payment-evidences';
    const secondUpload = await b.request.post(secondEndpoint, { headers, multipart });
    expect(secondUpload.status()).toBe(200);
    const secondReceipt = await secondUpload.json();
    await a.goto('/conversaciones/' + second + '/evidencias');
    await expect(
      a.getByAltText('Imagen de la evidencia compartida por W12 Estudiante B'),
    ).toBeVisible();
    expect(
      (await b.request.post('/api/conversations/' + second + '/deal/cancel', { headers })).status(),
    ).toBe(200);
    await expect(a.getByText('Acuerdo cancelado', { exact: true })).toBeVisible({ timeout: 12000 });
    await expect(a.getByLabel('Seleccionar imagen', { exact: true })).toHaveCount(0);
    await a.reload();
    await expect(
      a.getByAltText('Imagen de la evidencia compartida por W12 Estudiante B'),
    ).toBeVisible();
    expect((await a.request.get(secondEndpoint)).status()).toBe(200);
    expect(
      (await a.request.get('/api/payment-evidences/' + secondReceipt.id + '/image')).status(),
    ).toBe(200);
    expect((await a.request.post(secondEndpoint, { headers, multipart })).status()).toBe(409);
    await a.screenshot({ path: info.outputPath('w12-cancelled-reading.png'), fullPage: true });
    expect(errors).toEqual([]);
    expect(warnings).toEqual([]);
  } finally {
    for (const id of conversations)
      await a.request
        .post('/api/conversations/' + id + '/deal/cancel', { headers, timeout: 5000 })
        .catch(() => undefined);
    for (const id of listings)
      await a.request
        .delete('/api/listings/' + id, { headers, timeout: 5000 })
        .catch(() => undefined);
    await bContext.close();
    await outsider.close();
  }
});

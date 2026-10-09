import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { expect, test } from '@playwright/test';
import { loginLocalAccount } from './helpers/localAccount';
test.skip(
  process.env.UPCX_LIVE_API !== '1',
  'Local API and Mailpit; creates synthetic accounts and listings.',
);
test.setTimeout(120_000);
test('W11 real: proposal, counterpart acceptance, reservation, reload, cancellation and conflicts', async ({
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
  const title = 'W11 ' + randomUUID();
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
    await loginLocalAccount(a, 'W11 Estudiante A');
    await a.getByRole('link', { name: 'Publicar aviso', exact: true }).click();
    await a.getByLabel('Título', { exact: true }).fill(title);
    await a.getByLabel('Categoría', { exact: true }).selectOption({ label: 'Libros' });
    await a.getByLabel('Precio en soles', { exact: true }).fill('25.50');
    await a.getByLabel('Condición', { exact: true }).selectOption({ label: 'Usado' });
    await a.getByLabel('Campus de entrega', { exact: true }).selectOption({ label: 'Monterrico' });
    await a
      .getByLabel('Descripción', { exact: true })
      .fill('Prueba local independiente de acuerdo.');
    await a.getByRole('button', { name: 'Continuar', exact: true }).click();
    await a.locator('input[type=file]').setInputFiles(resolve('e2e/fixtures/local-test.png'));
    await a.getByRole('button', { name: 'Previsualizar', exact: true }).click();
    await a.getByRole('button', { name: 'Publicar aviso', exact: true }).click();
    await expect(a).toHaveURL(/\/mis-avisos\/[^/]+$/);
    const listingId = new URL(a.url()).pathname.split('/').at(-1)!;
    listings.push(listingId);
    await loginLocalAccount(b, 'W11 Estudiante B');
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
    for (const body of [
      { ...input, price: 0 },
      { ...input, meetingPoint: ' ' },
      { ...input, campus: 'Villa' },
      { ...input, meetingAt: '2000-01-01T00:00:00Z' },
    ]) {
      const response = await a.request.post('/api/conversations/' + id + '/deal', {
        headers,
        data: body,
      });
      expect(response.status()).toBe(400);
    }
    await a.goto('/conversaciones/' + id);
    await a.getByRole('link', { name: 'Proponer encuentro', exact: true }).click();
    await expect(a).toHaveURL(new RegExp('/conversaciones/' + id + '/acuerdo$'));
    await expect(a.locator('.chat-context')).toContainText('W11 Estudiante B');
    await a.screenshot({ path: info.outputPath('w11-form.png'), fullPage: true });
    await propose(a);
    await expect(
      a.getByText('Esperando la aceptación de la otra persona.', { exact: true }),
    ).toBeVisible();
    await expect(a.getByRole('button', { name: 'Aceptar propuesta', exact: true })).toHaveCount(0);
    await expect(b.locator('.deal-chat-notice')).toContainText('Propuesta de encuentro', {
      timeout: 12000,
    });
    await b.getByRole('link', { name: 'Ver acuerdo', exact: true }).first().click();
    await expect(b.getByText('Pendiente de tu respuesta', { exact: true })).toBeVisible();
    await expect(b.locator('.deal-details')).toContainText(input.meetingPoint);
    await b.screenshot({ path: info.outputPath('w11-review.png'), fullPage: true });
    await b.getByRole('button', { name: 'Aceptar propuesta', exact: true }).click();
    await expect(b.getByText('Aceptado por ambos', { exact: true })).toBeVisible();
    await expect(a.getByText('Aceptado por ambos', { exact: true })).toBeVisible({
      timeout: 12000,
    });
    await expect(a.getByText('El aviso está reservado.', { exact: true })).toBeVisible();
    const persisted = await (await a.request.get('/api/conversations/' + id)).json();
    expect(persisted.deal.status).toBe('agreed');
    expect(persisted.deal.seller_accepted).toBe(true);
    expect(persisted.deal.buyer_accepted).toBe(true);
    expect(persisted.listing_status).toBe('reserved');
    expect((await (await b.request.get('/api/listings/' + listingId)).json()).status).toBe(
      'reserved',
    );
    await b.reload();
    await expect(b.getByText('Aceptado por ambos', { exact: true })).toBeVisible();
    await expect(b.locator('.deal-details')).toContainText(input.meetingPoint);
    await b.screenshot({ path: info.outputPath('w11-agreed.png'), fullPage: true });
    expect(await b.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(
      (await b.request.post('/api/conversations/' + id + '/deal/accept', { headers })).status(),
    ).toBe(409);
    expect(
      (
        await a.request.post('/api/conversations/' + id + '/deal', { headers, data: input })
      ).status(),
    ).toBe(409);
    expect(
      (
        await a.request.post('/api/conversations/' + randomUUID() + '/deal', {
          headers,
          data: input,
        })
      ).status(),
    ).toBe(404);
    expect(
      (
        await outsider.request.post('/api/conversations/' + id + '/deal/accept', { headers })
      ).status(),
    ).toBe(401);
    const c = await outsider.newPage();
    await loginLocalAccount(c, 'W11 control de acceso');
    for (const suffix of ['deal', 'deal/accept', 'deal/cancel']) {
      expect(
        (
          await c.request.post('/api/conversations/' + id + '/' + suffix, {
            headers,
            ...(suffix === 'deal' ? { data: input } : {}),
          })
        ).status(),
      ).toBe(403);
    }
    // Independent listing/conversation for cancellation: an agreed deal must release its own reservation.
    const listing = await (await a.request.get('/api/listings/' + listingId)).json();
    const created = await a.request.post('/api/listings', {
      headers,
      data: {
        title: title + ' cancelar',
        description: 'Segundo caso independiente',
        price: 25.5,
        campus: 'Monterrico',
        category: 'Libros',
        condition: 'Usado',
        imageId: listing.image_id,
      },
    });
    expect(created.ok()).toBe(true);
    const secondId = (await created.json()).id;
    listings.push(secondId);
    const contact = await b.request.post('/api/listings/' + secondId + '/contact', { headers });
    expect(contact.ok()).toBe(true);
    const second = (await contact.json()).id;
    conversations.push(second);
    await b.goto('/conversaciones/' + second);
    await b.getByRole('link', { name: 'Proponer encuentro', exact: true }).click();
    await propose(b);
    await expect(
      b.getByText('Esperando la aceptación de la otra persona.', { exact: true }),
    ).toBeVisible();
    await a.goto('/conversaciones/' + second + '/acuerdo');
    await a.getByRole('button', { name: 'Aceptar propuesta', exact: true }).click();
    await expect(a.getByText('El aviso está reservado.', { exact: true })).toBeVisible();
    await a.getByRole('button', { name: 'Cancelar acuerdo', exact: true }).click();
    const dialog = a.getByRole('dialog');
    await expect(dialog).toContainText('No podrás crear otra propuesta');
    await dialog.getByRole('button', { name: 'Cancelar acuerdo', exact: true }).click();
    await expect(a.getByText('Acuerdo cancelado', { exact: true })).toBeVisible();
    await expect(b.getByText('Acuerdo cancelado', { exact: true })).toBeVisible({ timeout: 12000 });
    await expect(a.getByRole('button', { name: 'Enviar propuesta', exact: true })).toHaveCount(0);
    await expect(a.getByRole('button', { name: 'Cancelar acuerdo', exact: true })).toHaveCount(0);
    await a.screenshot({ path: info.outputPath('w11-cancelled.png'), fullPage: true });
    const cancelled = await (await b.request.get('/api/conversations/' + second)).json();
    expect(cancelled.deal.status).toBe('cancelled');
    expect(cancelled.listing_status).toBe('available');
    expect(
      (
        await b.request.post('/api/conversations/' + second + '/deal', { headers, data: input })
      ).status(),
    ).toBe(409);
    expect(
      (await a.request.post('/api/conversations/' + second + '/deal/accept', { headers })).status(),
    ).toBe(409);
    await b.reload();
    await expect(b.getByText('Acuerdo cancelado', { exact: true })).toBeVisible();
    await b.getByRole('link', { name: 'Volver al chat', exact: true }).click();
    await expect(b.getByRole('link', { name: 'Proponer encuentro', exact: true })).toHaveCount(0);
    await expect(b.getByLabel('Escribe un mensaje…', { exact: true })).toBeVisible();
    expect(errors).toEqual([]);
    expect(warnings).toEqual([]);
  } finally {
    for (const id of conversations)
      await a.request.post('/api/conversations/' + id + '/deal/cancel', { headers });
    for (const id of listings) await a.request.delete('/api/listings/' + id, { headers });
    await bContext.close();
    await outsider.close();
  }
});

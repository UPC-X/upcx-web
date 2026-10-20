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
test('W13 real: bilateral completion, both reviews, profiles, persistence and access control', async ({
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
  const title = 'W13 ' + randomUUID();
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
    await loginLocalAccount(a, 'W13 Estudiante A');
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
    await loginLocalAccount(b, 'W13 Estudiante B');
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
    const confirmEndpoint = '/api/conversations/' + id + '/deal/confirm',
      reviewsEndpoint = '/api/conversations/' + id + '/reviews';
    const firstReview = { rating: 5, comment: 'Experiencia ficticia A: puntual y amable.' },
      secondReview = { rating: 4, comment: 'Experiencia ficticia B: todo según lo acordado.' };
    expect((await a.request.post(confirmEndpoint, { headers })).status()).toBe(404);
    expect((await a.request.post(reviewsEndpoint, { headers, data: firstReview })).status()).toBe(
      404,
    );
    await a.goto('/conversaciones/' + id + '/acuerdo');
    await propose(a);
    await expect(
      a.getByText('Esperando la aceptación de la otra persona.', { exact: true }),
    ).toBeVisible();
    expect((await a.request.post(confirmEndpoint, { headers })).status()).toBe(409);
    expect((await a.request.post(reviewsEndpoint, { headers, data: firstReview })).status()).toBe(
      409,
    );
    await b.goto('/conversaciones/' + id + '/acuerdo');
    await b.getByRole('button', { name: 'Aceptar propuesta', exact: true }).click();
    await expect(b.getByText('Aceptado por ambos', { exact: true })).toBeVisible();
    // No payment evidence is required to complete delivery. Read the optional W12 view and navigate from there.
    await b.getByRole('link', { name: 'Evidencias de pago', exact: true }).click();
    await b.getByRole('link', { name: 'Gestionar entrega', exact: true }).click();
    await expect(b.getByRole('button', { name: 'Confirmar entrega', exact: true })).toBeVisible();
    await a.goto('/conversaciones/' + id);
    await a.getByRole('link', { name: 'Gestionar entrega', exact: true }).click();
    await expect(a.getByRole('button', { name: 'Confirmar entrega', exact: true })).toBeVisible();
    await a.screenshot({ path: info.outputPath('w13-agreed.png'), fullPage: true });
    await a.getByRole('button', { name: 'Confirmar entrega', exact: true }).click();
    await a
      .getByRole('dialog')
      .getByRole('button', { name: 'Confirmar entrega', exact: true })
      .click();
    await expect(a.getByRole('dialog')).toHaveCount(0);
    await expect(
      a.getByText('Esperando la confirmación de W13 Estudiante B.', { exact: true }),
    ).toBeVisible();
    const pending = await (await a.request.get('/api/conversations/' + id)).json();
    expect(pending.deal.status).toBe('agreed');
    expect(pending.deal.seller_confirmed).toBe(true);
    expect(pending.deal.buyer_confirmed).toBe(false);
    expect(pending.listing_status).toBe('reserved');
    // The actual backend is idempotent for repeated own confirmation while still agreed.
    const repeated = await a.request.post(confirmEndpoint, { headers });
    expect(repeated.status()).toBe(200);
    expect((await repeated.json()).deal.status).toBe('agreed');
    expect((await b.request.post(reviewsEndpoint, { headers, data: secondReview })).status()).toBe(
      409,
    );
    await a.reload();
    await expect(
      a.getByText('Esperando la confirmación de W13 Estudiante B.', { exact: true }),
    ).toBeVisible();
    await expect(
      b.locator('.closeout-confirmations li').filter({ hasText: 'W13 Estudiante A' }),
    ).toContainText('Entrega confirmada', { timeout: 12000 });
    await a.screenshot({ path: info.outputPath('w13-pending.png'), fullPage: true });
    await b.getByRole('button', { name: 'Confirmar entrega', exact: true }).click();
    await b
      .getByRole('dialog')
      .getByRole('button', { name: 'Confirmar entrega', exact: true })
      .click();
    await expect(b.getByRole('dialog')).toHaveCount(0);
    await expect(b.getByText('Entrega confirmada por ambos', { exact: true })).toBeVisible();
    await expect(a.getByText('Entrega confirmada por ambos', { exact: true })).toBeVisible({
      timeout: 12000,
    });
    const completed = await (await a.request.get('/api/conversations/' + id)).json();
    expect(completed.deal.status).toBe('completed');
    expect(completed.deal.seller_confirmed).toBe(true);
    expect(completed.deal.buyer_confirmed).toBe(true);
    expect(completed.listing_status).toBe('sold');
    expect((await a.request.post(confirmEndpoint, { headers })).status()).toBe(409);
    const soldListing = await (await a.request.get('/api/listings/' + listingId)).json();
    expect(soldListing.status).toBe('sold');
    await a.screenshot({ path: info.outputPath('w13-review-form.png'), fullPage: true });
    for (const data of [
      { rating: 0, comment: 'x' },
      { rating: 6, comment: 'x' },
      { rating: 5, comment: ' ' },
      { rating: 5, comment: 'x'.repeat(1001) },
    ])
      expect((await a.request.post(reviewsEndpoint, { headers, data })).status()).toBe(400);
    async function review(page: typeof a, input: typeof firstReview) {
      await page.getByRole('radio', { name: input.rating + ' estrellas', exact: true }).check();
      await page.getByLabel('Comentario', { exact: true }).fill(input.comment);
      await page.getByRole('button', { name: 'Enviar reseña', exact: true }).click();
      await expect(page.getByText('Tu reseña fue enviada', { exact: true })).toBeVisible();
    }
    await review(a, firstReview);
    await review(b, secondReview);
    await expect(a.locator('.closeout-panel > .closeout-review')).toHaveCount(2, {
      timeout: 12000,
    });
    await expect(b.locator('.closeout-panel > .closeout-review')).toHaveCount(2);
    expect((await a.request.post(reviewsEndpoint, { headers, data: firstReview })).status()).toBe(
      409,
    );
    expect((await b.request.post(reviewsEndpoint, { headers, data: secondReview })).status()).toBe(
      409,
    );
    for (const page of [a, b]) {
      await page.reload();
      await expect(
        page.getByText('Ya publicaste tu reseña para esta entrega.', { exact: true }),
      ).toBeVisible();
      await expect(page.locator('.closeout-panel > .closeout-review')).toHaveCount(2);
      await expect(page.getByRole('button', { name: 'Enviar reseña', exact: true })).toHaveCount(0);
    }
    await a.screenshot({ path: info.outputPath('w13-reviewed.png'), fullPage: true });
    const aId = (await (await a.request.get('/api/auth/me')).json()).id,
      bId = (await (await b.request.get('/api/auth/me')).json()).id;
    const aReputation = await (await b.request.get('/api/students/' + aId)).json(),
      bReputation = await (await a.request.get('/api/students/' + bId)).json();
    expect(Number(aReputation.rating)).toBe(4);
    expect(Number(bReputation.rating)).toBe(5);
    expect(Number(aReputation.review_count)).toBe(1);
    expect(Number(bReputation.review_count)).toBe(1);
    await a.goto('/perfil');
    await expect(a.locator('.closeout-rating-summary')).toContainText('4 de 5 · 1 reseña');
    await expect(a.locator('.closeout-reputation')).toContainText(secondReview.comment);
    await b.goto('/perfil');
    await expect(b.locator('.closeout-rating-summary')).toContainText('5 de 5 · 1 reseña');
    await expect(b.locator('.closeout-reputation')).toContainText(firstReview.comment);
    await a.screenshot({ path: info.outputPath('w13-profile.png'), fullPage: true });
    await b.goto('/avisos/' + listingId);
    await b.getByRole('button', { name: 'Ver perfil', exact: true }).click();
    await expect(b.getByRole('dialog')).toContainText(secondReview.comment);
    await b.getByRole('dialog').getByRole('button', { name: 'Cerrar', exact: true }).last().click();
    expect((await outsider.request.post(confirmEndpoint, { headers })).status()).toBe(401);
    expect(
      (await outsider.request.post(reviewsEndpoint, { headers, data: firstReview })).status(),
    ).toBe(401);
    const c = await outsider.newPage();
    await loginLocalAccount(c, 'W13 Tercera cuenta');
    expect((await c.request.post(confirmEndpoint, { headers })).status()).toBe(403);
    expect((await c.request.post(reviewsEndpoint, { headers, data: firstReview })).status()).toBe(
      403,
    );
    await c.goto('/conversaciones/' + id + '/cierre');
    await expect(c.getByRole('alert')).toContainText('No tienes acceso');
    expect((await c.request.post('/api/auth/logout', { headers })).status()).toBe(200);
    expect((await c.request.post(confirmEndpoint, { headers })).status()).toBe(401);
    expect((await c.request.post(reviewsEndpoint, { headers, data: firstReview })).status()).toBe(
      401,
    );
    await c.goto('/conversaciones/' + id + '/cierre');
    await expect(c).toHaveURL(/acceso\/iniciar-sesion/);
    expect(
      (
        await a.request.post('/api/conversations/' + randomUUID() + '/deal/confirm', { headers })
      ).status(),
    ).toBe(404);
    expect(
      (
        await a.request.post('/api/conversations/' + randomUUID() + '/reviews', {
          headers,
          data: firstReview,
        })
      ).status(),
    ).toBe(404);
    // Independent cancellation, reusing W11, never enabling closure/reviews afterward.
    const created = await a.request.post('/api/listings', {
      headers,
      data: {
        title: title + ' cancelar',
        description: 'Prueba independiente cancelada',
        price: 25.5,
        campus: 'Monterrico',
        category: 'Libros',
        condition: 'Usado',
        imageId: soldListing.image_id,
      },
    });
    expect(created.status()).toBe(200);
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
    await a.goto('/conversaciones/' + second + '/cierre');
    await a.getByRole('link', { name: 'Ver acuerdo', exact: true }).first().click();
    await a.getByRole('button', { name: 'Cancelar acuerdo', exact: true }).click();
    await a
      .getByRole('dialog')
      .getByRole('button', { name: 'Cancelar acuerdo', exact: true })
      .click();
    await expect(a.getByRole('dialog')).toHaveCount(0);
    await a.getByRole('link', { name: 'Gestionar entrega', exact: true }).click();
    await expect(a.getByText('Acuerdo cancelado', { exact: true })).toBeVisible();
    await expect(a.getByRole('button', { name: 'Confirmar entrega', exact: true })).toHaveCount(0);
    await expect(a.getByRole('button', { name: 'Enviar reseña', exact: true })).toHaveCount(0);
    expect(
      (
        await b.request.post('/api/conversations/' + second + '/deal/confirm', { headers })
      ).status(),
    ).toBe(409);
    expect(
      (
        await b.request.post('/api/conversations/' + second + '/reviews', {
          headers,
          data: secondReview,
        })
      ).status(),
    ).toBe(409);
    await a.screenshot({ path: info.outputPath('w13-cancelled.png'), fullPage: true });
    expect(await a.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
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

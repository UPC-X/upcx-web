import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { expect, test } from '@playwright/test';
import { loginLocalAccount as login, webOrigin } from './helpers/localAccount';
test.skip(
  process.env.UPCX_LIVE_API !== '1',
  'Opt-in: local API + Mailpit, creates test accounts and withdraws its own test listing.',
);
test.setTimeout(90_000);
test('live local marketplace: image, publication, refresh, status, details, favorites/undo, contact, edit, withdrawal, continuous offer', async ({
  page,
  browser,
}, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const warnings: string[] = [];
  page.on('console', (message) => {
    if (/intlify|Vue warn/.test(message.text())) warnings.push(message.text());
  });
  const title = 'UPC-X E2E ' + randomUUID();
  const headers = { 'X-UPCX-Client': 'web', Origin: webOrigin };
  let listingId = '',
    offerId = '';
  await login(page, 'UPC-X E2E Seller');
  try {
    await page
      .getByRole('navigation', { name: 'Navegación del marketplace', exact: true })
      .getByRole('link', { name: 'Publicar aviso', exact: true })
      .click();
    await page.getByLabel('Título', { exact: true }).fill(title);
    await page.getByLabel('Categoría', { exact: true }).selectOption({ label: 'Libros' });
    await page.getByLabel('Precio en soles', { exact: true }).fill('25.50');
    await page.getByLabel('Condición', { exact: true }).selectOption({ label: 'Usado' });
    await page
      .getByLabel('Campus de entrega', { exact: true })
      .selectOption({ label: 'Monterrico' });
    await page
      .getByLabel('Descripción', { exact: true })
      .fill('Aviso temporal de prueba E2E local.');
    await page.getByRole('button', { name: 'Continuar', exact: true }).click();
    await expect(page.locator('input[type=file]')).toHaveAttribute('multiple');
    await page.locator('input[type=file]').setInputFiles(resolve('e2e/fixtures/local-test.png'));
    await expect(page.getByAltText('local-test.png', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Previsualizar', exact: true }).click();
    await expect(page).toHaveURL(/\/publicar\/previsualizacion$/);
    await page.getByRole('button', { name: 'Volver a editar', exact: true }).click();
    await expect(page.getByLabel('Título', { exact: true })).toHaveValue(title);
    await page.getByRole('button', { name: 'Continuar', exact: true }).click();
    await page.getByRole('button', { name: 'Previsualizar', exact: true }).click();
    await page.getByRole('button', { name: 'Publicar aviso', exact: true }).click();
    await expect(page).toHaveURL(/\/mis-avisos\/[^/]+$/);
    listingId = new URL(page.url()).pathname.split('/').at(-1)!;
    await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible();
    // An empty search must offer an action that actually resets the query in place.
    await page.goto('/inicio');
    await page.getByRole('searchbox', { name: 'Buscar avisos', exact: true }).fill(randomUUID());
    await page.getByRole('button', { name: 'Buscar', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'No hay avisos para mostrar.' })).toBeVisible();
    await page.locator('.preview-empty').getByRole('button', { name: 'Limpiar filtros' }).click();
    await expect(page.getByRole('searchbox', { name: 'Buscar avisos' })).toHaveValue('');
    await expect(page.getByRole('link', { name: title, exact: true })).toBeVisible();
    await page.goto('/mis-avisos/' + listingId);
    await page.reload();
    await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible();
    // The owner pauses and resumes; only an accepted agreement reserves the listing.
    await expect(page.getByRole('button', { name: 'Reservar', exact: true })).toHaveCount(0);
    await page.getByRole('button', { name: 'Pausar', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Reactivar', exact: true })).toBeVisible();
    await page.reload();
    await page.getByRole('button', { name: 'Reactivar', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Pausar', exact: true })).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Marcar como vendido', exact: true }),
    ).toBeVisible();
    const imageId = (await (await page.request.get('/api/listings/' + listingId)).json()).image_id;
    const buyerContext = await browser.newContext({
      baseURL: webOrigin,
      viewport: testInfo.project.use.viewport,
    });
    const buyer = await buyerContext.newPage();
    buyer.on('pageerror', (error) => errors.push(error.message));
    try {
      await login(buyer, 'UPC-X E2E Buyer');
      await buyer.getByLabel('Buscar avisos', { exact: true }).fill(title);
      await buyer.getByRole('button', { name: 'Buscar', exact: true }).click();
      await buyer.getByRole('link', { name: title, exact: true }).click();
      await expect(buyer).toHaveURL(new RegExp('/avisos/' + listingId + '$'));
      await buyer.getByRole('button', { name: 'Guardar aviso', exact: true }).click();
      await expect(
        buyer.getByRole('button', { name: 'Quitar de Guardados', exact: true }),
      ).toBeVisible();
      await buyer.getByRole('link', { name: 'Guardados', exact: true }).click();
      await expect(buyer.getByRole('link', { name: title, exact: true })).toBeVisible();
      await buyer
        .getByRole('button', { name: 'Quitar ' + title + ' de Guardados', exact: true })
        .click();
      await expect(buyer.getByRole('link', { name: title, exact: true })).toHaveCount(0);
      await buyer.getByRole('button', { name: 'Deshacer', exact: true }).click();
      await expect(buyer.getByRole('link', { name: title, exact: true })).toBeVisible();
      await buyer
        .getByRole('button', { name: 'Quitar ' + title + ' de Guardados', exact: true })
        .click();
      await buyer.goto('/avisos/' + listingId);
      await buyer.getByRole('button', { name: 'Contactar', exact: true }).click();
      await expect(buyer).toHaveURL(/\/conversaciones\/[^/]+$/);
      await expect(buyer.getByLabel('Escribe un mensaje…', { exact: true })).toBeVisible();
    } finally {
      await buyerContext.close();
    }
    await page.getByRole('button', { name: 'Editar aviso', exact: true }).click();
    await page.getByLabel('Título', { exact: true }).fill(title + ' editado');
    await page.getByLabel('Precio en soles', { exact: true }).fill('30');
    await page.getByRole('button', { name: 'Guardar cambios', exact: true }).click();
    await page.getByRole('button', { name: 'Previsualizar', exact: true }).click();
    await page.getByRole('button', { name: 'Guardar cambios', exact: true }).click();
    await expect(
      page.getByRole('heading', { name: title + ' editado', exact: true }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Retirar aviso', exact: true }).click();
    await page.getByRole('button', { name: 'Retirar aviso', exact: true }).click();
    await expect(page.getByText('Retirado', { exact: true })).toBeVisible();
    await page.getByRole('link', { name: 'Mis avisos', exact: true }).click();
    await expect(page.getByRole('link', { name: title + ' editado', exact: true })).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath('real-marketplace.png'), fullPage: true });
    const storage = await page.evaluate(() => Object.keys(localStorage));
    expect(storage.filter((key) => key !== 'upcx-locale')).toEqual([]);
    // A continuous offer stays available through every agreement, so it is never marked sold.
    const offer = await page.request.post('/api/listings', {
      headers,
      data: {
        title: title + ' tutoría',
        description: 'Tutoría ficticia continua',
        price: 30,
        campus: 'Monterrico',
        category: 'Otros',
        type: 'tutoring',
        continuous: true,
        imageId,
      },
    });
    expect(offer.ok()).toBe(true);
    offerId = (await offer.json()).id;
    await page.goto('/mis-avisos/' + offerId);
    await expect(page.getByRole('button', { name: 'Pausar', exact: true })).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Marcar como vendido', exact: true }),
    ).toHaveCount(0);
    const sold = await page.request.put('/api/listings/' + offerId + '/status', {
      headers,
      data: { status: 'sold' },
    });
    expect(sold.status()).toBe(409);
    expect((await sold.json()).code).toBe('listing.continuous_not_sold');
    expect(errors).toEqual([]);
    expect(warnings).toEqual([]);
  } finally {
    for (const id of [listingId, offerId])
      if (id) await page.request.delete('/api/listings/' + id, { headers });
  }
});

import { test, expect, APIRequestContext, Page } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
const api = process.env['API_URL'] || 'http://localhost:8080';
const mail = process.env['MAILPIT_URL'] || 'http://localhost:8025';
const password = 'Synthetic-browser-password-2026!';
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j6xkAAAAASUVORK5CYII=',
  'base64',
);
async function code(request: APIRequestContext, email: string) {
  let id: string | undefined;
  await expect
    .poll(
      async () => {
        const messages = await (await request.get(mail + '/api/v1/messages')).json();
        id = messages.messages.find((m: { ID: string; To: { Address: string }[] }) =>
          m.To.some((t) => t.Address === email),
        )?.ID;
        return id;
      },
      { timeout: 10000 },
    )
    .toBeTruthy();
  const detail = await (await request.get(mail + '/api/v1/message/' + id)).json();
  return detail.Text.match(/\b\d{6}\b/)[0];
}
async function register(page: Page, request: APIRequestContext, name: string) {
  const email = `synthetic-browser-${crypto.randomUUID()}@upc.edu.pe`;
  await page.goto('/');
  await page.getByRole('button', { name: 'Crear cuenta', exact: true }).click();
  await page.getByLabel('Tu nombre').fill(name);
  await page.getByLabel('Correo institucional').fill(email);
  await page.getByLabel('Contraseña', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Continuar', exact: true }).click();
  await expect(page.getByLabel('Código de verificación')).toBeVisible();
  await page.getByLabel('Código de verificación').fill(await code(request, email));
  await page.getByRole('button', { name: 'Continuar', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Ingresar', exact: true })).toBeVisible();
  await page.getByLabel('Contraseña', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Ingresar', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Explora los avisos' })).toBeVisible();
  return email;
}
test('two students publish, coordinate, complete and review a delivery', async ({
  browser,
  request,
}) => {
  const sellerContext = await browser.newContext();
  const buyerContext = await browser.newContext();
  const seller = await sellerContext.newPage();
  const buyer = await buyerContext.newPage();
  const errors: string[] = [];
  seller.on('pageerror', (e) => errors.push(e.message));
  buyer.on('pageerror', (e) => errors.push(e.message));
  const sellerEmail = await register(seller, request, 'Vendedora de prueba');
  const buyerEmail = await register(buyer, request, 'Comprador de prueba');
  await buyer.getByRole('button', { name: 'Guardados', exact: true }).click();
  await expect(buyer.getByRole('heading', { name: 'Todavía no tienes guardados' })).toBeVisible();
  await buyer.getByRole('button', { name: 'Explorar avisos', exact: true }).click();
  await buyer.getByLabel('Buscar', { exact: true }).fill('sin-resultados-' + crypto.randomUUID());
  await buyer.getByRole('button', { name: 'Buscar', exact: true }).click();
  await expect(
    buyer.getByRole('heading', { name: 'Aún no hay avisos para esta búsqueda' }),
  ).toBeVisible();
  let releaseLoad!: () => void;
  const loadGate = new Promise<void>((resolve) => {
    releaseLoad = resolve;
  });
  await buyer.route('**/api/listings?**', async (route) => {
    await loadGate;
    await route.continue();
  });
  await buyer.getByLabel('Buscar', { exact: true }).fill('');
  await buyer.getByRole('button', { name: 'Buscar', exact: true }).click();
  await expect(buyer.getByText('Cargando tus avisos y conversaciones…')).toBeVisible();
  releaseLoad();
  await expect(buyer.getByText('Cargando tus avisos y conversaciones…')).toHaveCount(0);
  await buyer.unroute('**/api/listings?**');
  await buyer.route('**/api/listings?**', (route) => route.abort('failed'));
  await buyer.getByRole('button', { name: 'Buscar', exact: true }).click();
  await expect(buyer.getByRole('heading', { name: 'No pudimos cargar los avisos' })).toBeVisible();
  await expect(buyer.getByRole('alert')).toContainText('No pudimos conectar');
  await expect(
    buyer.getByRole('heading', { name: 'Aún no hay avisos para esta búsqueda' }),
  ).toHaveCount(0);
  await buyer.unroute('**/api/listings?**');
  await buyer.getByRole('button', { name: 'Reintentar carga' }).click();
  await expect(buyer.getByRole('heading', { name: 'No pudimos cargar los avisos' })).toHaveCount(0);
  await seller.getByRole('button', { name: 'Publicar', exact: true }).click();
  const title = 'Calculadora navegador ' + Date.now();
  await seller.getByLabel('Título', { exact: true }).fill(title);
  await seller
    .getByLabel('Descripción')
    .fill('Calculadora usada para prueba del recorrido completo.');
  await seller.getByLabel('Precio en soles', { exact: true }).fill('65');
  await expect(seller.locator('input[type=file]')).toBeEnabled();
  await seller
    .locator('input[type=file]')
    .setInputFiles({ name: 'calculator.png', mimeType: 'image/png', buffer: png });
  await expect(seller.getByRole('button', { name: 'Revisar aviso' })).toBeEnabled();
  await seller.getByRole('button', { name: 'Revisar aviso' }).click();
  await seller.getByRole('button', { name: 'Confirmar publicación' }).click();
  await expect(seller.getByRole('status')).toContainText('Tu aviso ya está publicado.');
  await seller.getByRole('button', { name: 'Perfil', exact: true }).click();
  await expect(seller.getByRole('heading', { name: 'Mi perfil', exact: true })).toBeVisible();
  await seller.getByRole('button', { name: 'Mis avisos', exact: true }).click();
  await seller
    .locator('.card')
    .filter({ hasText: title })
    .getByRole('button', { name: 'Editar aviso' })
    .click();
  await expect(seller.getByRole('heading', { name: 'Edita tu aviso' })).toBeVisible();
  await seller.getByLabel('Precio en soles', { exact: true }).fill('70');
  await seller.getByRole('button', { name: 'Revisar aviso' }).click();
  await seller.getByRole('button', { name: 'Guardar cambios', exact: true }).click();
  await expect(seller.getByRole('status')).toContainText('Los cambios de tu aviso se guardaron.');
  await expect(seller.locator('.card').filter({ hasText: title })).toContainText('70.00');
  // A separate listing demonstrates reversible confirmation, then withdrawal with preserved history.
  await seller.getByRole('button', { name: 'Publicar', exact: true }).click();
  const withdrawnTitle = 'Aviso para retirar ' + Date.now();
  await seller.getByLabel('Título', { exact: true }).fill(withdrawnTitle);
  await seller.getByLabel('Descripción').fill('Aviso sintético de gestión propia.');
  await seller
    .locator('input[type=file]')
    .setInputFiles({ name: 'book.png', mimeType: 'image/png', buffer: png });
  await seller.getByRole('button', { name: 'Revisar aviso' }).click();
  await seller.getByRole('button', { name: 'Confirmar publicación' }).click();
  await expect(seller.getByRole('status')).toContainText('Tu aviso ya está publicado.');
  await seller.getByRole('button', { name: 'Perfil', exact: true }).click();
  await seller.getByRole('button', { name: 'Mis avisos', exact: true }).click();
  await seller
    .locator('.card')
    .filter({ hasText: withdrawnTitle })
    .getByRole('button', { name: 'Retirar aviso' })
    .click();
  await seller.getByRole('button', { name: 'Conservar aviso' }).click();
  await expect(seller.locator('.confirmation')).toHaveCount(0);
  await seller
    .locator('.card')
    .filter({ hasText: withdrawnTitle })
    .getByRole('button', { name: 'Retirar aviso' })
    .click();
  await seller.getByRole('button', { name: 'Confirmar retirada' }).click();
  await expect(seller.locator('.card').filter({ hasText: withdrawnTitle })).toContainText(
    'Retirado',
  );
  await buyer.getByLabel('Buscar', { exact: true }).fill(title);
  await buyer.getByRole('button', { name: 'Buscar', exact: true }).click();
  await expect(buyer.locator('.card').filter({ hasText: title })).toBeVisible();
  await buyer
    .locator('.card')
    .filter({ hasText: title })
    .getByRole('button', { name: 'Guardar aviso', exact: true })
    .click();
  await buyer.getByRole('button', { name: 'Guardados', exact: true }).click();
  await expect(buyer.getByRole('heading', { name: 'Tus guardados' })).toBeVisible();
  await buyer.reload();
  await buyer.getByRole('button', { name: 'Guardados', exact: true }).click();
  await expect(buyer.locator('.card').filter({ hasText: title })).toBeVisible();
  await buyer
    .locator('.card')
    .filter({ hasText: title })
    .getByRole('button', { name: 'Ver aviso' })
    .click();
  await buyer.getByRole('button', { name: 'Contactar vendedor' }).click();
  await expect(buyer.getByRole('heading', { name: 'Evidencia de pago opcional' })).toBeVisible();
  await expect(buyer.getByText('Aún no hay evidencias adjuntas.')).toBeVisible();
  await buyer.getByLabel('Mensaje', { exact: true }).fill('¿Nos encontramos en la biblioteca?');
  await buyer.getByRole('button', { name: 'Enviar', exact: true }).click();
  await buyer.getByLabel('Precio acordado en soles').fill('60');
  await buyer.getByLabel('Punto de encuentro en Monterrico').fill('Biblioteca');
  const future = new Date(Date.now() + 86400000).toISOString().slice(0, 16);
  await buyer.getByLabel('Fecha y hora local').fill(future);
  await buyer.getByRole('button', { name: 'Proponer encuentro' }).click();
  await expect(buyer.getByText('Esperando aceptación', { exact: true })).toBeVisible();
  await seller.getByRole('button', { name: 'Conversaciones', exact: true }).click();
  await seller.getByRole('button').filter({ hasText: title }).click();
  await expect(
    seller.getByText('¿Nos encontramos en la biblioteca?', { exact: true }),
  ).toBeVisible();
  await seller.getByRole('button', { name: 'Aceptar encuentro', exact: true }).click();
  await expect(seller.getByText('Encuentro acordado', { exact: true })).toBeVisible();
  await seller.getByRole('button', { name: 'Modificar encuentro' }).click();
  await seller.getByLabel('Punto de encuentro en Monterrico').fill('Entrada de biblioteca');
  await seller.getByRole('button', { name: 'Guardar propuesta revisada' }).click();
  await expect(seller.getByText('Esperando aceptación', { exact: true })).toBeVisible();
  await expect(
    seller.getByRole('button', { name: 'Confirmo que entregué el producto' }),
  ).toHaveCount(0);
  await buyer.getByRole('button', { name: 'Actualizar', exact: true }).click();
  await buyer.getByRole('button', { name: 'Aceptar encuentro', exact: true }).click();
  await expect(buyer.getByText('Encuentro acordado', { exact: true })).toBeVisible();
  await buyer
    .getByLabel('Adjuntar evidencia (JPEG o PNG, hasta 5 MB)')
    .setInputFiles({ name: 'evidence.png', mimeType: 'image/png', buffer: png });
  await expect(buyer.locator('.evidence-card')).toHaveCount(1);
  await expect(buyer.locator('.evidence-card img')).toHaveAttribute('src', /^blob:/);
  await expect(buyer.getByRole('status')).toContainText('Evidencia adjuntada');
  await seller.getByRole('button', { name: 'Actualizar', exact: true }).click();
  await expect(seller.locator('.evidence-card')).toHaveCount(1);
  await expect(seller.locator('.evidence-card')).toContainText('Adjuntada por tu contraparte');
  // Private evidence cannot be retrieved anonymously through its regular API URL.
  const evidenceResponse = await buyerContext.request.get(
    new URL('/api/conversations', buyer.url()).href,
    { headers: { 'X-UPCX-Client': 'web' } },
  );
  const evidenceThreads = await evidenceResponse.json();
  const ownThread = evidenceThreads.find((t: { title: string }) => t.title === title);
  const evidenceRecords = await (
    await buyerContext.request.get(
      new URL(`/api/conversations/${ownThread.id}/payment-evidences`, buyer.url()).href,
      { headers: { 'X-UPCX-Client': 'web' } },
    )
  ).json();
  const anonymousEvidence = await request.get(
    `${api}/api/payment-evidences/${evidenceRecords[0].id}/image`,
  );
  expect(anonymousEvidence.status()).toBe(401);
  await seller.getByRole('button', { name: 'Confirmo que entregué el producto' }).click();
  await expect(seller.getByRole('button', { name: 'Publicar reseña', exact: true })).toHaveCount(0);
  await buyer.getByRole('button', { name: 'Actualizar', exact: true }).click();
  await expect(buyer.getByText('Encuentro acordado', { exact: true })).toBeVisible();
  await buyer.getByRole('button', { name: 'Confirmo que recibí el producto' }).click();
  await expect(buyer.getByText('Entrega completada', { exact: true })).toBeVisible();
  await buyer.getByLabel('Tu reseña', { exact: true }).fill('Entrega conforme en campus');
  await buyer.getByRole('button', { name: 'Publicar reseña', exact: true }).click();
  await expect(buyer.getByText('5/5 · Entrega conforme en campus')).toBeVisible();
  await expect(buyer.locator('.evidence-card')).toHaveCount(1);
  await seller.getByRole('button', { name: 'Perfil', exact: true }).click();
  await expect(seller.locator('.profile')).toContainText('Entrega conforme en campus');
  await expect(seller.locator('.profile')).toContainText('5/5');
  await seller.getByRole('button', { name: 'Mis avisos', exact: true }).click();
  await expect(seller.locator('.card').filter({ hasText: title })).toContainText('Vendido');
  await seller.getByRole('button', { name: 'Explorar', exact: true }).click();
  await seller.getByLabel('Buscar', { exact: true }).fill(title);
  await seller.getByRole('button', { name: 'Buscar', exact: true }).click();
  await expect(seller.locator('.card').filter({ hasText: title })).toHaveCount(0);
  await buyer.screenshot({ path: 'test-results/delivery-desktop.png', fullPage: true });
  await buyer.setViewportSize({ width: 390, height: 844 });
  await buyer.screenshot({ path: 'test-results/delivery-mobile-web.png', fullPage: true });
  expect(
    await buyer.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
  ).toBe(true);
  await buyer.getByRole('button', { name: 'Guardados', exact: true }).click();
  await buyer
    .locator('.card')
    .filter({ hasText: title })
    .getByRole('button', { name: 'Ver aviso' })
    .click();
  await buyer.getByRole('button', { name: 'Ver perfil y reseñas' }).click();
  await expect(buyer.locator('.profile')).toContainText('Entrega conforme en campus');
  await expect(buyer.locator('.profile')).not.toContainText(sellerEmail);
  expect(
    await buyer.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
  ).toBe(true);
  await buyer.getByRole('button', { name: 'Perfil', exact: true }).click();
  await expect(buyer.locator('.profile')).toContainText(buyerEmail);
  expect(
    await buyer.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
  ).toBe(true);
  expect(errors).toEqual([]);
  if (process.env['UPCX_TEST_HANDOFF']) {
    const handoffPath = process.env['UPCX_TEST_HANDOFF'];
    await mkdir(dirname(handoffPath), { recursive: true });
    await writeFile(
      handoffPath,
      JSON.stringify({
        sellerEmail,
        buyerEmail,
        sellerPassword: password,
        buyerPassword: password,
      }),
      { mode: 0o600 },
    );
  }
  // Revoke the real cookie session from another tab/context request, then act in the stale UI.
  const revoked = await buyerContext.request.post(new URL('/api/auth/logout', buyer.url()).href, {
    data: {},
    headers: { 'X-UPCX-Client': 'web' },
  });
  expect(revoked.status()).toBe(200);
  await buyer.getByRole('button', { name: 'Explorar', exact: true }).click();
  await expect(buyer.getByRole('alert')).toContainText('Tu sesión ha vencido');
  await expect(buyer.getByRole('heading', { name: 'Ingresa a UPC-X' })).toBeVisible();
  await expect(buyer.locator('.card')).toHaveCount(0);
  await sellerContext.close();
  await buyerContext.close();
});

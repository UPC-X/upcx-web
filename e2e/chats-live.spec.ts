import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { expect, test } from '@playwright/test';
import { loginLocalAccount, webOrigin } from './helpers/localAccount';
test.skip(
  process.env.UPCX_LIVE_API !== '1',
  'Requires local API and Mailpit. Creates local test accounts and withdraws only its own test listing.',
);
test.setTimeout(120_000);
test('real W09/W10: two accounts contact, inbox, send, reply, polling, access control and cleanup', async ({
  page: seller,
  browser,
}, testInfo) => {
  const buyerContext = await browser.newContext({
    baseURL: webOrigin,
    viewport: testInfo.project.use.viewport,
    isMobile: testInfo.project.name === 'mobile',
  });
  const outsiderContext = await browser.newContext({ baseURL: webOrigin });
  const buyer = await buyerContext.newPage();
  const errors: string[] = [],
    warnings: string[] = [];
  for (const page of [seller, buyer]) {
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (/intlify|Vue warn/.test(message.text())) warnings.push(message.text());
    });
  }
  const title = 'W09 W10 local ' + randomUUID();
  const headers = { 'X-UPCX-Client': 'web', Origin: webOrigin };
  let listingId = '';
  try {
    await loginLocalAccount(seller, 'Chat estudiante A');
    await seller
      .getByRole('navigation', { name: 'Navegación del marketplace', exact: true })
      .getByRole('link', { name: 'Publicar aviso', exact: true })
      .click();
    await seller.getByLabel('Título', { exact: true }).fill(title);
    await seller.getByLabel('Categoría', { exact: true }).selectOption({ label: 'Libros' });
    await seller.getByLabel('Precio en soles', { exact: true }).fill('25.50');
    await seller.getByLabel('Condición', { exact: true }).selectOption({ label: 'Usado' });
    await seller
      .getByLabel('Campus de entrega', { exact: true })
      .selectOption({ label: 'Monterrico' });
    await seller
      .getByLabel('Descripción', { exact: true })
      .fill('Producto temporal para probar dos cuentas reales.');
    await seller.getByRole('button', { name: 'Continuar', exact: true }).click();
    await seller.locator('input[type=file]').setInputFiles(resolve('e2e/fixtures/local-test.png'));
    await seller.getByRole('button', { name: 'Previsualizar', exact: true }).click();
    await seller.getByRole('button', { name: 'Publicar aviso', exact: true }).click();
    await expect(seller).toHaveURL(/\/mis-avisos\/[^/]+$/);
    listingId = new URL(seller.url()).pathname.split('/').at(-1)!;
    await loginLocalAccount(buyer, 'Chat estudiante B');
    await buyer.getByRole('link', { name: 'Chats', exact: true }).click();
    await expect(
      buyer.getByText('Todavía no tienes conversaciones', { exact: true }),
    ).toBeVisible();
    await buyer.getByRole('link', { name: 'Explorar avisos', exact: true }).click();
    await buyer.getByLabel('Buscar avisos', { exact: true }).fill(title);
    await buyer.getByRole('button', { name: 'Buscar', exact: true }).click();
    await buyer.getByRole('link', { name: title, exact: true }).click();
    await buyer.getByRole('button', { name: 'Contactar', exact: true }).click();
    await expect(buyer).toHaveURL(/\/conversaciones\/[^/]+$/);
    const conversationId = new URL(buyer.url()).pathname.split('/').at(-1)!;
    await expect(
      buyer.getByText('Aún no hay mensajes. Inicia la conversación.', { exact: true }),
    ).toBeVisible();
    const first = 'Hola A, me interesa tu libro ' + randomUUID();
    await buyer.getByLabel('Escribe un mensaje…', { exact: true }).fill(first);
    await buyer.getByRole('button', { name: 'Enviar', exact: true }).click();
    await expect(buyer.locator('.chat-message--sent')).toContainText(first);
    await expect(buyer.getByLabel('Escribe un mensaje…', { exact: true })).toHaveValue('');
    // Contact is idempotent: returning to W05 recovers the same conversation.
    await buyer.goto('/avisos/' + listingId);
    await buyer.getByRole('button', { name: 'Contactar', exact: true }).click();
    await expect(buyer).toHaveURL(new RegExp('/conversaciones/' + conversationId + '$'));
    await seller.getByRole('link', { name: 'Chats', exact: true }).click();
    await expect(seller.locator('.chat-inbox-item')).toContainText('Chat estudiante B');
    await expect(seller.locator('.chat-inbox-item')).toContainText(title);
    await seller.screenshot({ path: testInfo.outputPath('w09-real-inbox.png'), fullPage: true });
    await seller.locator('.chat-inbox-item').click();
    await expect(seller.locator('.chat-message:not(.chat-message--sent)')).toContainText(first);
    const reply = 'Hola B, está disponible ' + randomUUID();
    await seller.getByLabel('Escribe un mensaje…', { exact: true }).fill(reply);
    await seller.getByRole('button', { name: 'Enviar', exact: true }).click();
    // No reload: the buyer receives A's response through polling.
    await expect(buyer.locator('.chat-message:not(.chat-message--sent)')).toContainText(reply, {
      timeout: 12_000,
    });
    await expect(buyer.locator('.chat-context')).toContainText(title);
    await expect(buyer.locator('.chat-context')).toContainText('Monterrico');
    await buyer.screenshot({
      path: testInfo.outputPath('w10-real-conversation.png'),
      fullPage: true,
    });
    expect(await buyer.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    const cookie = (await buyerContext.cookies()).find((item) => item.httpOnly);
    expect(cookie).toBeDefined();
    expect(
      await buyer.evaluate(() => Object.keys(localStorage).filter((key) => key !== 'upcx-locale')),
    ).toEqual([]);
    const anonymous = await outsiderContext.request.get('/api/conversations/' + conversationId);
    expect(anonymous.status()).toBe(401);
    const missing = await seller.request.get('/api/conversations/' + randomUUID());
    expect(missing.status()).toBe(404);
    const outsider = await outsiderContext.newPage();
    await loginLocalAccount(outsider, 'Chat control de acceso');
    const denied = await outsider.request.get('/api/conversations/' + conversationId);
    expect(denied.status()).toBe(403);
    const deniedSend = await outsider.request.post(
      '/api/conversations/' + conversationId + '/messages',
      { headers, data: { content: 'Unauthorized' } },
    );
    expect(deniedSend.status()).toBe(403);
    await outsider.goto('/conversaciones/' + conversationId);
    await expect(
      outsider.getByText('No tienes acceso a esta conversación.', { exact: true }),
    ).toBeVisible();
    await expect(outsider.getByLabel('Escribe un mensaje…', { exact: true })).toHaveCount(0);
    await buyer.goto('/conversaciones/' + randomUUID());
    await expect(
      buyer.getByText('No se encontró esta conversación.', { exact: true }),
    ).toBeVisible();
    // Preserve conversation history after withdrawal, even though B cannot reopen W05.
    await seller.request.delete('/api/listings/' + listingId, { headers });
    await buyer.goto('/conversaciones/' + conversationId);
    await expect(buyer.locator('.chat-context')).toContainText('Retirado');
    await expect(buyer.locator('.chat-message')).toHaveCount(2);
    let detailRequests = 0;
    buyer.on('request', (request) => {
      if (
        request.method() === 'GET' &&
        new URL(request.url()).pathname === '/api/conversations/' + conversationId
      )
        detailRequests++;
    });
    await buyer.getByRole('link', { name: 'Volver a Chats', exact: true }).click();
    const count = detailRequests;
    await buyer.waitForTimeout(6200);
    expect(detailRequests).toBe(count);
    expect(errors).toEqual([]);
    expect(warnings).toEqual([]);
  } finally {
    if (listingId) await seller.request.delete('/api/listings/' + listingId, { headers });
    await buyerContext.close();
    await outsiderContext.close();
  }
});

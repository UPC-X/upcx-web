import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { loginLocalAccount } from './helpers/localAccount';
test.skip(process.env.UPCX_LIVE_API !== '1', 'Local API and Mailpit; synthetic accounts only.');
test.setTimeout(120_000);
test('real notifications, exact counters and idempotent incremental messages', async ({
  page: seller,
  browser,
}, info) => {
  const buyerContext = await browser.newContext({ baseURL: 'http://127.0.0.1:4200' });
  const buyer = await buyerContext.newPage();
  const headers = { 'X-UPCX-Client': 'web', Origin: 'http://127.0.0.1:4200' };
  const title = 'Notificaciones sintéticas ' + randomUUID();
  let listingId = '',
    conversationId = '',
    republicationId = '';
  const errors: string[] = [];
  seller.on('pageerror', (error) => errors.push(error.message));
  try {
    await loginLocalAccount(seller, 'Notificaciones vendedor ficticio');
    await loginLocalAccount(buyer, 'Notificaciones comprador ficticio');
    const upload = await seller.request.post('/api/images', {
      headers,
      multipart: {
        file: {
          name: 'synthetic.png',
          mimeType: 'image/png',
          buffer: await readFile('e2e/fixtures/local-test.png'),
        },
      },
    });
    expect(upload.ok()).toBe(true);
    const imageId = (await upload.json()).id;
    const publication = await seller.request.post('/api/listings', {
      headers,
      data: {
        title,
        description: 'Prueba local de comunicación',
        price: 0,
        campus: 'Villa',
        category: 'Libros',
        condition: 'Usado',
        type: 'product',
        continuous: false,
        imageIds: [imageId],
      },
    });
    expect(publication.ok()).toBe(true);
    listingId = (await publication.json()).id;
    const contact = await buyer.request.post('/api/listings/' + listingId + '/contact', {
      headers,
    });
    expect(contact.ok()).toBe(true);
    conversationId = (await contact.json()).id;
    const path = '/api/conversations/' + conversationId;
    const clientId = randomUUID(),
      content = 'Mensaje sintético sin duplicar';
    const first = await buyer.request.post(path + '/messages', {
      headers,
      data: { content, clientId },
    });
    const retry = await buyer.request.post(path + '/messages', {
      headers,
      data: { content, clientId },
    });
    expect(first.ok()).toBe(true);
    expect(retry.ok()).toBe(true);
    const allMessages = await (await seller.request.get(path + '/messages?limit=100')).json();
    expect(allMessages).toHaveLength(1);
    expect(allMessages[0].client_id).toBe(clientId);
    expect(
      await (await seller.request.get(path + '/messages?after=' + allMessages[0].id)).json(),
    ).toEqual([]);
    expect(await (await seller.request.get('/api/me/summary')).json()).toMatchObject({
      unread_conversations: 1,
      unread_messages: 1,
      unread_notifications: 0,
    });
    const proposed = await buyer.request.post(path + '/deal', {
      headers,
      data: {
        price: 0,
        campus: 'Villa',
        meetingPoint: 'Biblioteca de prueba',
        meetingAt: new Date(Date.now() + 48 * 3600_000).toISOString(),
      },
    });
    expect(proposed.ok()).toBe(true);
    const deal = (await proposed.json()).deal;
    const notificationResponse = await seller.request.get('/api/me/notifications?unread=true');
    expect(notificationResponse.headers()['x-total-count']).toBe('1');
    expect(await notificationResponse.json()).toMatchObject([
      { kind: 'deal_proposed', deal_id: deal.id },
    ]);
    await seller.goto('/notificaciones');
    await expect(seller.locator('.notification-list')).toContainText(title);
    await expect(seller.locator('.notification-list')).toContainText('propuso una coordinación');
    await seller.screenshot({ path: info.outputPath('notifications-real.png'), fullPage: true });
    await seller.getByRole('button', { name: 'Marcar todas como leídas', exact: true }).click();
    await expect
      .poll(
        async () =>
          (await (await seller.request.get('/api/me/summary')).json()).unread_notifications,
      )
      .toBe(0);
    await seller.goto('/conversaciones/' + conversationId);
    await expect(seller.locator('.chat-message')).toHaveCount(1);
    await expect
      .poll(
        async () => (await (await seller.request.get('/api/me/summary')).json()).unread_messages,
      )
      .toBe(0);
    await expect(seller.locator('.chat-inbox-item--active .preview-trust-badge')).toHaveCount(0);
    const later = await buyer.request.post(path + '/messages', {
      headers,
      data: { content: 'Respuesta incremental sintética', clientId: randomUUID() },
    });
    expect(later.ok()).toBe(true);
    await expect(seller.locator('.chat-message')).toHaveCount(2, { timeout: 12_000 });
    const current = await (await seller.request.get(path)).json();
    await seller.request.post(path + '/deal/cancel', {
      headers,
      data: { dealId: current.deal.id },
    });
    expect((await seller.request.delete('/api/listings/' + listingId, { headers })).ok()).toBe(
      true,
    );
    await seller.goto('/mis-avisos/' + listingId);
    await seller.getByRole('button', { name: 'Republicar aviso', exact: true }).click();
    await expect(seller.getByLabel('Precio en soles', { exact: true })).toHaveValue('0');
    await seller.getByRole('button', { name: 'Continuar', exact: true }).click();
    await seller.getByRole('button', { name: 'Previsualizar', exact: true }).click();
    await seller.getByRole('button', { name: 'Publicar aviso', exact: true }).click();
    await expect(seller).toHaveURL(/\/mis-avisos\/[^/]+$/);
    republicationId = new URL(seller.url()).pathname.split('/').at(-1)!;
    expect(republicationId).not.toBe(listingId);
    const republication = await (
      await seller.request.get('/api/listings/' + republicationId)
    ).json();
    expect(republication.image_ids).toEqual([imageId]);
    expect(republication.price).toBe(0);
    expect(errors).toEqual([]);
  } finally {
    if (conversationId) {
      const response = await seller.request.get('/api/conversations/' + conversationId);
      if (response.ok()) {
        const row = await response.json();
        if (row.deal && ['proposed', 'agreed'].includes(row.deal.status))
          await seller.request.post('/api/conversations/' + conversationId + '/deal/cancel', {
            headers,
            data: { dealId: row.deal.id },
          });
      }
    }
    if (republicationId)
      await seller.request.delete('/api/listings/' + republicationId, { headers });
    if (listingId) await seller.request.delete('/api/listings/' + listingId, { headers });
    await buyerContext.close();
  }
});

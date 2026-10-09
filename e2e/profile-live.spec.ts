import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test } from '@playwright/test';
import { loginLocalAccount } from './helpers/localAccount';

async function openAccountMenu(page: import('@playwright/test').Page) {
  const summary = page.locator('.profile-sidebar summary');
  if (
    (await summary.isVisible()) &&
    (await page.locator('.profile-sidebar details').getAttribute('open')) === null
  )
    await summary.click();
}

test.skip(
  process.env.UPCX_LIVE_API !== '1',
  'Local API and Mailpit; creates fictitious accounts and listings.',
);
test.setTimeout(120_000);
test.use({ actionTimeout: 15000 });
test('W14 real: identity, four own listing states, favorites, conversations, received review, language and confirmed logout', async ({
  page: a,
  browser,
}, info) => {
  const bContext = await browser.newContext({
    baseURL: 'http://127.0.0.1:4200',
    viewport: info.project.use.viewport,
    isMobile: info.project.name === 'mobile',
  });
  const b = await bContext.newPage();
  const headers = { 'X-UPCX-Client': 'web', Origin: 'http://127.0.0.1:4200' };
  const title = 'W14 ' + randomUUID(),
    listings: { id: string; owner: 'a' | 'b' }[] = [],
    conversations: string[] = [];
  const errors: string[] = [],
    warnings: string[] = [];
  a.on('pageerror', (error) => errors.push(error.message));
  a.on('console', (message) => {
    if (/Vue warn|intlify/.test(message.text())) warnings.push(message.text());
  });
  try {
    await loginLocalAccount(a, 'W14 Estudiante A');
    const identity = await (await a.request.get('/api/auth/me')).json();
    await a.goto('/perfil');
    await expect(a.locator('.profile-identity')).toContainText(identity.name);
    await expect(a.locator('.profile-identity')).toContainText(identity.email);
    await expect(a.locator('.profile-verified')).toHaveText('Correo UPC verificado');
    await expect(a.getByText('Todavía no ha recibido reseñas.', { exact: true })).toBeVisible();
    await openAccountMenu(a);
    await a
      .getByRole('navigation', { name: 'Opciones de mi cuenta' })
      .getByRole('link', { name: 'Mis publicaciones', exact: true })
      .click();
    await expect(a.getByText('Todavía no tienes publicaciones.', { exact: true })).toBeVisible();
    await a.getByRole('link', { name: 'Crear aviso', exact: true }).click();
    await a.getByLabel('Título', { exact: true }).fill(title);
    await a.getByLabel('Categoría', { exact: true }).selectOption({ label: 'Libros' });
    await a.getByLabel('Precio en soles', { exact: true }).fill('25.50');
    await a.getByLabel('Condición', { exact: true }).selectOption({ label: 'Usado' });
    await a.getByLabel('Campus de entrega', { exact: true }).selectOption({ label: 'Monterrico' });
    await a
      .getByLabel('Descripción', { exact: true })
      .fill('Publicación ficticia para probar W14.');
    await a.getByRole('button', { name: 'Continuar', exact: true }).click();
    await a.locator('input[type=file]').setInputFiles(resolve('e2e/fixtures/local-test.png'));
    await a.getByRole('button', { name: 'Previsualizar', exact: true }).click();
    await a.getByRole('button', { name: 'Publicar aviso', exact: true }).click();
    await expect(a).toHaveURL(/\/mis-avisos\/[^/]+$/);
    const listingId = new URL(a.url()).pathname.split('/').at(-1)!;
    listings.push({ id: listingId, owner: 'a' });
    const original = await (await a.request.get('/api/listings/' + listingId)).json();
    await a.goto('/perfil?section=publicaciones');
    await expect(a.locator('.profile-listing-status')).toHaveText('Disponible');
    await a.getByRole('link', { name: title, exact: true }).click();
    await expect(a).toHaveURL(new RegExp('/mis-avisos/' + listingId + '$'));
    await loginLocalAccount(b, 'W14 Estudiante B');
    await b.getByLabel('Buscar avisos', { exact: true }).fill(title);
    await b.getByRole('button', { name: 'Buscar', exact: true }).click();
    await b.getByRole('link', { name: title, exact: true }).click();
    await b.getByRole('button', { name: 'Contactar', exact: true }).click();
    await expect(b).toHaveURL(/\/conversaciones\/[^/]+$/);
    const conversationId = new URL(b.url()).pathname.split('/').at(-1)!;
    conversations.push(conversationId);
    const input = {
      price: 22.5,
      campus: 'Monterrico',
      meetingPoint: 'Biblioteca - prueba W14',
      meetingAt: new Date(Date.now() + 48 * 3600_000).toISOString(),
    };
    expect(
      (
        await b.request.post('/api/conversations/' + conversationId + '/deal', {
          headers,
          data: input,
        })
      ).status(),
    ).toBe(200);
    expect(
      (
        await a.request.post('/api/conversations/' + conversationId + '/deal/accept', { headers })
      ).status(),
    ).toBe(200);
    await a.goto('/perfil?section=publicaciones');
    await expect(a.locator('.profile-listing-status')).toHaveText('Reservado');
    for (const participant of [a, b])
      expect(
        (
          await participant.request.post('/api/conversations/' + conversationId + '/deal/confirm', {
            headers,
          })
        ).status(),
      ).toBe(200);
    const comment = 'Reseña ficticia para el perfil de A.';
    expect(
      (
        await b.request.post('/api/conversations/' + conversationId + '/reviews', {
          headers,
          data: { rating: 4, comment },
        })
      ).status(),
    ).toBe(200);
    await a.goto('/perfil');
    await expect(a.locator('.closeout-rating-summary')).toHaveText('4 de 5 · 1 reseña');
    await expect(a.locator('.closeout-review')).toContainText(comment);
    await expect(a.locator('.closeout-review')).toContainText('W14 Estudiante B');
    await a.screenshot({ path: info.outputPath('w14-home.png'), fullPage: true });
    const listingInput = {
      description: 'Datos totalmente ficticios',
      price: 15,
      campus: 'Monterrico',
      category: 'Libros',
      condition: 'Usado',
      imageId: original.image_id,
    };
    const ownIds: string[] = [];
    for (const suffix of ['disponible', 'reservado', 'retirado']) {
      const created = await a.request.post('/api/listings', {
        headers,
        data: { ...listingInput, title: title + ' ' + suffix },
      });
      expect(created.status()).toBe(200);
      const id = (await created.json()).id;
      listings.push({ id, owner: 'a' });
      ownIds.push(id);
    }
    const reservedContact = await b.request.post('/api/listings/' + ownIds[1] + '/contact', {
      headers,
    });
    expect(reservedContact.status()).toBe(200);
    const reservedConversation = (await reservedContact.json()).id;
    conversations.push(reservedConversation);
    expect(
      (
        await b.request.post('/api/conversations/' + reservedConversation + '/deal', {
          headers,
          data: input,
        })
      ).status(),
    ).toBe(200);
    expect(
      (
        await a.request.post('/api/conversations/' + reservedConversation + '/deal/accept', {
          headers,
        })
      ).status(),
    ).toBe(200);
    expect((await a.request.delete('/api/listings/' + ownIds[2], { headers })).status()).toBe(200);
    await a.goto('/perfil?section=publicaciones');
    await expect(a.locator('.profile-list .preview-card')).toHaveCount(4);
    for (const state of ['Disponible', 'Reservado', 'Vendido', 'Retirado']) {
      await a
        .getByRole('group', { name: 'Estado de mis publicaciones' })
        .getByRole('button', { name: state, exact: true })
        .click();
      await expect(a.locator('.profile-listing-status')).toHaveText(state);
    }
    await a.getByRole('button', { name: 'Todos', exact: true }).click();
    await a.evaluate(() => window.scrollTo(0, 0));
    await a.screenshot({ path: info.outputPath('w14-publications.png'), fullPage: true });
    await a.reload();
    await expect(a.locator('.profile-list .preview-card')).toHaveCount(4);
    const image = await b.request.post('/api/images', {
      headers,
      multipart: {
        file: {
          name: 'w14-test.png',
          mimeType: 'image/png',
          buffer: readFileSync(resolve('e2e/fixtures/local-test.png')),
        },
      },
    });
    expect(image.status()).toBe(200);
    const peer = await b.request.post('/api/listings', {
      headers,
      data: { ...listingInput, title: title + ' de B', imageId: (await image.json()).id },
    });
    expect(peer.status()).toBe(200);
    const peerId = (await peer.json()).id;
    listings.push({ id: peerId, owner: 'b' });
    expect((await a.request.put('/api/me/favorites/' + peerId, { headers })).status()).toBe(200);
    await a.goto('/perfil?section=guardados');
    await expect(a.getByRole('link', { name: title + ' de B', exact: true })).toHaveAttribute(
      'href',
      '/avisos/' + peerId,
    );
    await a.goto('/perfil?section=conversaciones');
    await expect(a.locator('.profile-conversations li')).toHaveCount(2);
    await expect(a.locator('.profile-conversations')).toContainText('W14 Estudiante B');
    await expect(
      a.locator('.profile-conversations a').filter({ hasText: title }).first(),
    ).toBeVisible();
    await a.screenshot({ path: info.outputPath('w14-conversations.png'), fullPage: true });
    await a.goto('/perfil?section=reputacion');
    await a.reload();
    await expect(a.locator('.closeout-rating-summary')).toHaveText('4 de 5 · 1 reseña');
    await expect(a.locator('.closeout-review')).toContainText(comment);
    await a.screenshot({ path: info.outputPath('w14-reputation.png'), fullPage: true });
    await a.goto('/perfil?section=preferencias');
    await a.getByLabel('Idioma en este navegador', { exact: true }).selectOption('en_US');
    await a.reload();
    await expect(a.getByLabel('Language in this browser', { exact: true })).toHaveValue('en_US');
    await expect(
      a.getByText(
        'This preference is stored in this browser. It is not synced with your account.',
        { exact: true },
      ),
    ).toBeVisible();
    expect(await a.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    // Retire synthetic active fixtures before signing out; the completed sale is immutable.
    expect(
      (
        await b.request.post('/api/conversations/' + reservedConversation + '/deal/cancel', {
          headers,
        })
      ).status(),
    ).toBe(200);
    for (const ownId of ownIds)
      expect((await a.request.delete('/api/listings/' + ownId, { headers })).status()).toBe(200);
    expect((await a.request.delete('/api/me/favorites/' + peerId, { headers })).status()).toBe(200);
    await openAccountMenu(a);
    const accountNav = a.getByRole('navigation', { name: 'My account options' });
    await accountNav.getByRole('button', { name: 'Sign out', exact: true }).click();
    await a.getByRole('dialog').getByRole('button', { name: 'Go back', exact: true }).click();
    expect((await a.request.get('/api/auth/me')).status()).toBe(200);
    await accountNav.getByRole('button', { name: 'Sign out', exact: true }).click();
    await a.getByRole('dialog').evaluate(async (element) => {
      await Promise.all(
        element.getAnimations().map((animation) => animation.finished.catch(() => undefined)),
      );
    });
    await a.evaluate(() => window.scrollTo(0, 0));
    await a.screenshot({ path: info.outputPath('w14-logout.png'), fullPage: true });
    const logoutResponse = a.waitForResponse(
      (response) =>
        response.url().endsWith('/api/auth/logout') && response.request().method() === 'POST',
    );
    await a.getByRole('dialog').getByRole('button', { name: 'Yes, sign out', exact: true }).click();
    expect((await logoutResponse).status()).toBe(200);
    await expect(a).toHaveURL(/acceso\/iniciar-sesion/);
    expect((await a.request.get('/api/auth/me')).status()).toBe(401);
    await expect(a.getByText(identity.email, { exact: true })).toHaveCount(0);
    await expect(a.locator('.closeout-review')).toHaveCount(0);
    await a.goBack();
    await expect(a).toHaveURL(/acceso\/iniciar-sesion/);
    for (const protectedPath of [
      '/perfil',
      '/perfil?section=publicaciones',
      '/mis-avisos/' + listingId,
      '/conversaciones/' + conversationId,
    ]) {
      await a.goto(protectedPath);
      await expect(a).toHaveURL(/acceso\/iniciar-sesion/);
    }
    expect((await b.request.get('/api/auth/me')).status()).toBe(200);
    expect(errors).toEqual([]);
    expect(warnings).toEqual([]);
  } finally {
    // A signed out intentionally. Revoke B's pending proposals; do not impersonate A to erase sold records.
    for (const id of conversations)
      await b.request
        .post('/api/conversations/' + id + '/deal/cancel', { headers, timeout: 5000 })
        .catch(() => undefined);
    for (const item of listings.filter((row) => row.owner === 'b'))
      await b.request
        .delete('/api/listings/' + item.id, { headers, timeout: 5000 })
        .catch(() => undefined);
    await bContext.close();
  }
});

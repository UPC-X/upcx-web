import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { loginLocalAccount } from './helpers/localAccount';

test.skip(
  process.env.UPCX_LIVE_API !== '1',
  'Local API and Mailpit; one fictitious account per viewport.',
);
test.setTimeout(60_000);
test('W16 local support creates a private ticket, restores the session and exposes guest support after logout', async ({
  page,
}, info) => {
  await loginLocalAccount(page, 'W16 Persona ficticia');
  const identity = await (await page.request.get('/api/auth/me')).json();
  // Enter through a settled private view; scrolling the catalog footer can start lazy image loads.
  await page.getByRole('link', { name: 'Perfil', exact: true }).click();
  await expect(page.locator('.closeout-reputation h2')).toContainText(identity.name);
  const requests: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.startsWith('/api/'))
      requests.push(request.method() + ' ' + request.url());
  });
  await page.locator('footer').getByRole('link', { name: 'Contactar soporte' }).click();
  await expect(page.locator('.preview-persona')).toContainText(identity.name);
  await page.getByLabel('Asunto', { exact: true }).fill('Consulta de prueba');
  await page.getByLabel('Mensaje', { exact: true }).fill('Sin datos personales reales. No enviar.');
  await page.getByRole('button', { name: 'Enviar consulta', exact: true }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'Consulta recibida' })).toBeVisible();
  expect(requests.some((row) => row.startsWith('POST ') && row.includes('/api/support'))).toBe(
    true,
  );
  await page.reload();
  await expect(page.locator('.preview-persona')).toContainText(identity.name);
  await expect(page.getByRole('heading', { name: 'Mis solicitudes' })).toBeVisible();
  await expect(page.locator('.support-ticket-history')).toContainText('Consulta de prueba');
  await page.screenshot({ path: info.outputPath('support-own-real.png'), fullPage: true });
  expect((await page.request.get('/api/auth/me')).status()).toBe(200);
  await page.getByRole('link', { name: 'Inicio', exact: true }).click();
  await expect(page.locator('.preview-persona')).toContainText(identity.name);
  await page.locator('footer').getByRole('button', { name: 'Cerrar sesión', exact: true }).click();
  await page.getByRole('button', { name: 'Sí, cerrar sesión', exact: true }).click();
  await expect(page).toHaveURL(/\/acceso\/iniciar-sesion$/);
  expect((await page.request.get('/api/auth/me')).status()).toBe(401);
  const before = requests.filter((row) => row.startsWith('POST ')).length;
  await page.goto('/soporte');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Estamos para ayudarte.');
  await expect(page.getByLabel('Correo de respuesta', { exact: true })).toBeVisible();
  expect(requests.filter((row) => row.startsWith('POST ')).length).toBe(before);
  await page
    .getByLabel('Correo de respuesta', { exact: true })
    .fill('guest-' + randomUUID() + '@example.com');
  await page.getByLabel('Asunto', { exact: true }).fill('Consulta invitada ficticia');
  await page
    .getByLabel('Mensaje', { exact: true })
    .fill('Sin datos reales. Solo se registra el ticket local.');
  const received = page.waitForResponse(
    (response) =>
      response.url().endsWith('/api/support/guest') && response.request().method() === 'POST',
  );
  await page.getByRole('button', { name: 'Enviar consulta', exact: true }).click();
  expect((await received).status()).toBe(201);
  await expect(page.getByRole('heading', { name: 'Consulta recibida' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Mis solicitudes' })).toHaveCount(0);
  await page.screenshot({ path: info.outputPath('support-guest-real.png'), fullPage: true });
});

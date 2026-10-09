import { expect, test } from '@playwright/test';
import { loginLocalAccount } from './helpers/localAccount';

test.skip(
  process.env.UPCX_LIVE_API !== '1',
  'Local API and Mailpit; one fictitious account per viewport.',
);
test.setTimeout(60_000);
test('W16 external contact works with a real session, public reload and after logout without mutations', async ({
  page,
}) => {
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
  await page.getByLabel('Correo de respuesta', { exact: true }).fill('ficticio@example.com');
  await page.getByLabel('Asunto / motivo', { exact: true }).fill('Consulta de prueba');
  await page
    .getByLabel('Descripción del problema', { exact: true })
    .fill('Sin datos personales reales. No enviar.');
  await page.getByRole('button', { name: 'Preparar correo', exact: true }).click();
  await expect(page.locator('#support-prepared-title')).toHaveText(
    'Correo preparado. Envíalo desde tu aplicación de correo.',
  );
  expect(requests).toEqual([]);
  await page.reload();
  await expect(page.locator('.preview-persona')).toHaveCount(0);
  await expect(page.locator('#support-email')).toHaveValue('');
  expect((await page.request.get('/api/auth/me')).status()).toBe(200);
  expect(requests).toEqual([]);
  await page.getByRole('link', { name: 'Marketplace', exact: true }).click();
  await expect(page.locator('.preview-persona')).toContainText(identity.name);
  await page.locator('footer').getByRole('button', { name: 'Cerrar sesión', exact: true }).click();
  await page.getByRole('button', { name: 'Sí, cerrar sesión', exact: true }).click();
  await expect(page).toHaveURL(/\/acceso\/iniciar-sesion$/);
  expect((await page.request.get('/api/auth/me')).status()).toBe(401);
  const before = requests.length;
  await page.goto('/soporte');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Estamos para ayudarte.');
  expect(requests.length).toBe(before);
});

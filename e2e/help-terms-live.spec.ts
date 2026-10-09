import { expect, test } from '@playwright/test';
import { loginLocalAccount } from './helpers/localAccount';

test.skip(
  process.env.UPCX_LIVE_API !== '1',
  'Local API and Mailpit; creates one fictitious account per viewport.',
);
test.setTimeout(60_000);
test('W15/W17 real session, public reload, private guard and consultation after logout', async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (/Vue warn|intlify/.test(message.text())) errors.push(message.text());
  });
  await loginLocalAccount(page, 'W15 Estudiante ficticio');
  const me = await page.request.get('/api/auth/me');
  expect(me.status()).toBe(200);
  const identity = await me.json();
  await page.locator('footer').getByRole('link', { name: 'Ayuda', exact: true }).click();
  await expect(page.locator('.preview-persona')).toContainText(identity.name);
  await page.screenshot({ path: info.outputPath('w15-authenticated.png'), fullPage: true });
  await page.locator('.help-support').getByRole('link', { name: 'Términos y privacidad' }).click();
  await expect(
    page.getByRole('heading', { name: 'Borrador informativo pendiente de aprobación' }),
  ).toBeVisible();
  await page.screenshot({ path: info.outputPath('w17-authenticated.png'), fullPage: true });
  await page.reload();
  // Public startup deliberately does not restore private identity or require the API.
  await expect(page.locator('.preview-persona')).toHaveCount(0);
  expect((await page.request.get('/api/auth/me')).status()).toBe(200);
  await page.getByRole('link', { name: 'Marketplace', exact: true }).click();
  await expect(page).toHaveURL(/\/inicio$/);
  await expect(page.locator('.preview-persona')).toContainText(identity.name);
  await page.locator('footer').getByRole('button', { name: 'Cerrar sesión', exact: true }).click();
  await page.getByRole('button', { name: 'Sí, cerrar sesión', exact: true }).click();
  await expect(page).toHaveURL(/\/acceso\/iniciar-sesion$/);
  expect((await page.request.get('/api/auth/me')).status()).toBe(401);
  await page.goto('/ayuda');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('¿En qué podemos ayudarte?');
  await expect(page.locator('.preview-persona')).toHaveCount(0);
  await page.locator('.help-support').getByRole('link', { name: 'Términos y privacidad' }).click();
  await expect(page).toHaveURL(/\/terminos$/);
  await expect(
    page.getByRole('heading', { name: 'Borrador informativo pendiente de aprobación' }),
  ).toBeVisible();
  await page.getByRole('link', { name: 'Ir al centro de ayuda' }).click();
  await expect(page).toHaveURL(/\/ayuda$/);
  await page.getByRole('button', { name: 'English', exact: true }).click();
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('How can we help you?');
  expect(errors).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
});

import { expect, test } from '@playwright/test';
import { TERMS_VERSION } from '../src/features/auth/terms';

test.beforeEach(async ({ context }) => {
  // Catch every backend request, including those from the internal page opened in another tab.
  await context.route('**/api/**', (route) => route.abort());
});

test('registration terms modal keeps draft and checkbox, traps focus and closes by keyboard/button', async ({
  page,
}, info) => {
  await page.goto('/acceso/registro');
  await page.getByLabel('Tu nombre', { exact: true }).fill('Persona ficticia');
  await page.getByLabel('Correo institucional', { exact: true }).fill('persona@upc.edu.pe');
  const checkbox = page.getByRole('checkbox', { name: 'Acepto los' });
  const opener = page.getByRole('button', { name: 'términos de uso y privacidad', exact: true });
  await opener.focus();
  await opener.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Términos de uso y privacidad', exact: true });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('UPC-X es una plataforma para estudiantes de la UPC');
  await expect(dialog).toContainText('no procesa ni verifica pagos');
  await expect(dialog).not.toContainText('Este módulo está en desarrollo');
  await expect(dialog.locator('a')).toHaveAttribute('href', '/terminos');
  await expect(dialog.locator('a')).toHaveAttribute('rel', 'noopener noreferrer');
  await expect(dialog.locator('a[href*="figma"], a[href*="github"]')).toHaveCount(0);
  await expect(checkbox).not.toBeChecked();
  // PrimeVue transfers focus after the opening transition, rather than at initial visibility.
  await expect
    .poll(() => dialog.evaluate((element) => element.contains(document.activeElement)))
    .toBe(true);
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press('Tab');
    expect(await dialog.evaluate((element) => element.contains(document.activeElement))).toBe(true);
  }
  const box = await dialog.boundingBox();
  expect(box!.width).toBeLessThanOrEqual(info.project.name === 'mobile' ? 350 : 640);
  expect(box!.height).toBeLessThanOrEqual(info.project.name === 'mobile' ? 804 : 960);
  await page.screenshot({ path: info.outputPath('terms-modal-es.png') });
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(opener).toBeFocused();
  await expect(page.getByLabel('Tu nombre', { exact: true })).toHaveValue('Persona ficticia');
  await expect(checkbox).not.toBeChecked();
  await checkbox.check();
  await opener.click();
  await dialog.getByRole('button', { name: 'Cerrar', exact: true }).last().click();
  await expect(opener).toBeFocused();
  await expect(checkbox).toBeChecked();
});

test('registration modal opens the existing public terms draft and translates without recording consent', async ({
  page,
  context,
}, info) => {
  const api: string[] = [];
  context.on('request', (request) => {
    if (new URL(request.url()).pathname.startsWith('/api/'))
      api.push(request.method() + ' ' + request.url());
  });
  await page.goto('/acceso/registro');
  await page.getByLabel('Tu nombre', { exact: true }).fill('Persona ficticia');
  await page.getByRole('button', { name: 'términos de uso y privacidad', exact: true }).click();
  const popupPromise = context.waitForEvent('page');
  await page
    .getByRole('dialog')
    .getByRole('link', { name: 'Consultar términos y privacidad' })
    .click();
  const terms = await popupPromise;
  await terms.waitForLoadState();
  await expect(terms).toHaveURL(/\/terminos$/);
  await expect(
    terms.getByRole('heading', { name: 'Borrador informativo pendiente de aprobación' }),
  ).toBeVisible();
  await terms.close();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Cerrar', exact: true })
    .last()
    .click();
  await expect(page.getByLabel('Tu nombre', { exact: true })).toHaveValue('Persona ficticia');
  await page.getByRole('button', { name: 'Cambiar idioma a inglés' }).click();
  await page.getByRole('button', { name: 'terms of use and privacy', exact: true }).click();
  await expect(
    page.getByRole('dialog', { name: 'Terms of use and privacy', exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('dialog')).toContainText('does not process or verify payments');
  await expect(
    page.getByRole('dialog').getByRole('link', { name: 'Read terms and privacy' }),
  ).toHaveAttribute('href', '/terminos');
  await expect
    .poll(() =>
      page.getByRole('dialog').evaluate((element) => element.contains(document.activeElement)),
    )
    .toBe(true);
  await page.screenshot({ path: info.outputPath('terms-modal-en.png') });
  await page.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).last().click();
  expect(api).toEqual([]);
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual(['upcx-locale']);
});

test('registration checkbox stays mandatory and mock registration sends the accepted version', async ({
  page,
}) => {
  let payload: unknown;
  await page.route('**/api/auth/register', (route) => {
    payload = route.request().postDataJSON();
    expect(route.request().headers()['x-upcx-client']).toBe('web');
    return route.fulfill({ json: { challengeId: '514fc838-52c5-42b3-a4ef-1fd6391f7c8e' } });
  });
  await page.goto('/acceso/registro');
  await page.getByLabel('Tu nombre', { exact: true }).fill('Persona ficticia');
  await page.getByLabel('Correo institucional', { exact: true }).fill('persona@upc.edu.pe');
  await page
    .getByLabel('Contraseña de tu cuenta UPC-X', { exact: true })
    .fill('Fictitious-pass-123');
  await page.getByRole('button', { name: 'términos de uso y privacidad', exact: true }).click();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Crear cuenta y enviar código' }).click();
  await expect(
    page.getByText('Acepta los términos de uso y privacidad para continuar.'),
  ).toBeVisible();
  expect(payload).toBeUndefined();
  await page.getByRole('checkbox', { name: 'Acepto los' }).check();
  await page.getByRole('button', { name: 'Crear cuenta y enviar código' }).click();
  await expect(page).toHaveURL(/\/acceso\/verificacion$/);
  expect(payload).toEqual({
    name: 'Persona ficticia',
    email: 'persona@upc.edu.pe',
    password: 'Fictitious-pass-123',
    termsVersion: TERMS_VERSION,
  });
});

import { expect, test, type Page } from '@playwright/test';
import { mockCommunication } from './helpers/communication';
import { TERMS_VERSION } from '../src/features/auth/terms';

const email = 'student@upc.edu.pe';
const password = 'valid-password-123';
const challengeId = '514fc838-52c5-42b3-a4ef-1fd6391f7c8e';
const browserErrors = new WeakMap<Page, string[]>();

test.beforeEach(async ({ page }) => {
  await mockCommunication(page);
  const errors: string[] = [];
  browserErrors.set(page, errors);
  page.on('pageerror', (error) => errors.push(error.message));
  // HTTP 4xx/5xx messages are expected in the failure-state tests.
  page.on('console', (message) => {
    if (message.type() === 'error' && !message.text().includes('Failed to load resource'))
      errors.push(message.text());
    if (message.type() === 'warning' && /intlify|Vue warn/.test(message.text()))
      errors.push(message.text());
  });
});
test.afterEach(async ({ page }) => {
  expect(browserErrors.get(page)).toEqual([]);
  expect(await page.evaluate(() => Object.keys(localStorage))).not.toEqual(
    expect.arrayContaining(['token', 'accessToken', 'challengeId', 'password']),
  );
});

async function registration(page: Page) {
  await page.getByLabel('Tu nombre', { exact: true }).fill(' Student ');
  await page.getByLabel('Correo institucional', { exact: true }).fill(email);
  await page.getByLabel('Contraseña de tu cuenta UPC-X', { exact: true }).fill(password);
  await page.getByRole('checkbox', { name: 'Acepto los' }).check();
}
async function recovery(page: Page) {
  await page.route('**/api/auth/forgot', (route) => route.fulfill({ json: { challengeId } }));
  await page.goto('/acceso/recuperar');
  await page.getByLabel('Correo institucional', { exact: true }).fill(email);
  await page.getByRole('button', { name: 'Enviar código', exact: true }).click();
  await expect(page.getByRole('status')).toContainText(`Si ${email} tiene una cuenta`);
  await page.getByRole('link', { name: 'Ya tengo el código' }).click();
}

test('W-01/W-01a: registration validation, labels, focus and invalid institutional email', async ({
  page,
}) => {
  let calls = 0;
  await page.route('**/api/auth/register', (route) => {
    calls++;
    return route.fulfill({ json: { challengeId } });
  });
  await page.goto('/acceso/registro');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Tu próxima oportunidad está en el campus.',
  );
  await page.getByRole('button', { name: 'Crear cuenta y enviar código' }).click();
  await expect(page.getByLabel('Tu nombre', { exact: true })).toBeFocused();
  await expect(
    page.getByText('Acepta los términos de uso y privacidad para continuar.'),
  ).toBeVisible();
  await registration(page);
  await page.getByLabel('Correo institucional', { exact: true }).fill('student@gmail.com');
  await page.getByRole('button', { name: 'Crear cuenta y enviar código' }).click();
  const input = page.getByLabel('Correo institucional', { exact: true });
  await expect(input).toHaveAttribute('aria-invalid', 'true');
  await expect(input).toBeFocused();
  await expect(page.getByText('Usa un correo con terminación @upc.edu.pe.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Corregir y enviar código' })).toBeVisible();
  expect(calls).toBe(0);
});

test('W-01: successful registration opens the verification form in W-02', async ({ page }) => {
  let payload: unknown;
  await page.route('**/api/auth/register', (route) => {
    payload = route.request().postDataJSON();
    return route.fulfill({ json: { challengeId } });
  });
  await page.goto('/acceso/registro');
  await registration(page);
  await page.getByLabel('Correo institucional', { exact: true }).fill(' Student@UPC.EDU.PE ');
  await page.getByRole('button', { name: 'Crear cuenta y enviar código' }).click();
  await expect(page).toHaveURL(/\/acceso\/verificacion$/);
  expect(payload).toEqual({ name: 'Student', email, password, termsVersion: TERMS_VERSION });
  await expect(page.getByLabel('Código de verificación', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Verificar correo', exact: true })).toBeVisible();
});

test('W-01b/W-01c: failed login can be corrected and authenticates through the cookie client', async ({
  page,
}) => {
  let attempts = 0;
  await page.route('**/api/auth/login', async (route) => {
    expect(route.request().headers()['x-upcx-client']).toBe('web');
    expect(route.request().headers().authorization).toBeUndefined();
    attempts++;
    await route.fulfill(
      attempts === 1
        ? { status: 401, json: { message: 'Credenciales inválidas' } }
        : { json: { message: 'OK' } },
    );
  });
  await page.route('**/api/auth/me', (route) =>
    route.fulfill({ json: { id: 'student-id', name: 'Student', email } }),
  );
  await page.route('**/api/listings?*', (route) => route.fulfill({ json: [] }));
  await page.route('**/api/me/favorites?*', (route) => route.fulfill({ json: [] }));
  await page.goto('/acceso/ingresar');
  await page.getByLabel('Correo institucional', { exact: true }).fill(email);
  await page.getByLabel('Contraseña', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('No pudimos iniciar sesión');
  await expect(page.getByLabel('Contraseña', { exact: true })).toHaveAttribute(
    'aria-invalid',
    'true',
  );
  await page.getByLabel('Contraseña', { exact: true }).fill(password + '4');
  await expect(page.getByRole('alert')).toHaveCount(0);
  await page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click();
  await expect(page).toHaveURL(/\/inicio$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Encuentra tu próxima oportunidad.',
  );
});

test('W-01b: an unverified account is verified with a recovery code and then signs in', async ({
  page,
}) => {
  let recovered = false;
  let requested: unknown;
  await page.route('**/api/auth/login', (route) =>
    route.fulfill(
      recovered
        ? { json: { message: 'Sesión iniciada' } }
        : { status: 401, json: { message: 'Credenciales inválidas' } },
    ),
  );
  await page.route('**/api/auth/forgot', async (route) => {
    expect(route.request().headers()['x-upcx-client']).toBe('web');
    requested = route.request().postDataJSON();
    await route.fulfill({ json: { challengeId } });
  });
  await page.route('**/api/auth/reset', async (route) => {
    expect(route.request().postDataJSON()).toEqual({ challengeId, code: '482913', password });
    recovered = true;
    await route.fulfill({ json: { message: 'Contraseña actualizada. Inicia sesión.' } });
  });
  await page.route('**/api/auth/me', (route) =>
    route.fulfill({ json: { id: 'student-id', name: 'Student', email } }),
  );
  await page.route('**/api/listings?*', (route) => route.fulfill({ json: [] }));
  await page.route('**/api/me/favorites?*', (route) => route.fulfill({ json: [] }));

  await page.goto('/acceso/ingresar');
  await page.getByLabel('Correo institucional', { exact: true }).fill(email);
  await page.getByLabel('Contraseña', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click();
  await page
    .getByRole('link', { name: 'Verifica tu correo o crea una contraseña nueva con un código' })
    .click();
  await expect(page).toHaveURL(/\/acceso\/recuperar$/);
  await expect(page.getByLabel('Correo institucional', { exact: true })).toHaveValue(email);
  await page.getByRole('button', { name: 'Enviar código', exact: true }).click();
  expect(requested).toEqual({ email });
  await page.getByRole('link', { name: 'Ya tengo el código' }).click();

  await page.getByLabel('Código de recuperación', { exact: true }).fill('482913');
  await page.getByLabel('Nueva contraseña', { exact: true }).fill(password);
  await page.getByLabel('Repetir contraseña', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Guardar contraseña' }).click();
  await page.getByRole('link', { name: 'Volver a iniciar sesión' }).click();

  await page.getByLabel('Correo institucional', { exact: true }).fill(email);
  await page.getByLabel('Contraseña', { exact: true }).fill(password);
  const summary = page.waitForResponse((response) => response.url().endsWith('/api/me/summary'));
  await page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click();
  expect((await summary).status()).toBe(200);
  await expect(page).toHaveURL(/\/inicio$/);
});
test('W-02: resending from the verification form keeps the sign-up challenge', async ({ page }) => {
  const resentId = 'b0b2a1f4-63a3-4f4e-9d51-7a7f0d1f2c11';
  let resent: unknown;
  let submittedCode: unknown;
  await page.clock.install();
  await page.route('**/api/auth/register', (route) => route.fulfill({ json: { challengeId } }));
  await page.route('**/api/auth/resend', async (route) => {
    resent = route.request().postDataJSON();
    await route.fulfill({ json: { challengeId: resentId } });
  });
  await page.route('**/api/auth/verify', async (route) => {
    submittedCode = route.request().postDataJSON();
    await route.fulfill({ json: { message: 'Correo verificado. Ya puedes ingresar.' } });
  });
  await page.goto('/acceso/registro');
  await registration(page);
  await page.getByRole('button', { name: 'Crear cuenta y enviar código' }).click();
  await expect(page).toHaveURL(/\/acceso\/verificacion$/);
  await page.clock.fastForward(61_000);
  await page.getByRole('button', { name: 'Reenviar código' }).click();
  await expect(page.getByText(`Se envió un nuevo código a ${email}.`)).toBeVisible();
  expect(resent).toEqual({ email, challengeId });

  await page.getByLabel('Código de verificación').fill('482913');
  await page.getByRole('button', { name: 'Verificar correo', exact: true }).click();
  await expect(page).toHaveURL(/\/acceso\/(ingresar|iniciar-sesion)$/);
  expect(submittedCode).toEqual({ challengeId: resentId, code: '482913' });
});
test('W-02: without a sign-up in this browser, verification points to the recovery code', async ({
  page,
}) => {
  await page.goto('/acceso/verificacion');
  await expect(page.getByText('Registro pendiente')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Reenviar código' })).toHaveCount(0);
  await page
    .getByRole('link', { name: 'Verifica tu correo o crea una contraseña nueva con un código' })
    .click();
  await expect(page).toHaveURL(/\/acceso\/recuperar$/);
});
test('W-01: a registration that already exists offers recovery with the same email', async ({
  page,
}) => {
  await page.route('**/api/auth/register', (route) =>
    route.fulfill({
      status: 409,
      json: { message: 'Cuenta registrada. Inicia sesión o solicita recuperar el acceso.' },
    }),
  );
  await page.goto('/acceso/registro');
  await registration(page);
  await page.getByRole('button', { name: 'Crear cuenta y enviar código' }).click();
  await expect(page.getByRole('alert')).toContainText('Esta cuenta ya está registrada');
  await page
    .getByRole('link', { name: 'Verifica tu correo o crea una contraseña nueva con un código' })
    .click();
  await expect(page).toHaveURL(/\/acceso\/recuperar$/);
  await expect(page.getByLabel('Correo institucional', { exact: true })).toHaveValue(email);
});
test('W-01d/f/g/j/i: recovery code, mismatch, rejected code and successful password update', async ({
  page,
}) => {
  let attempts = 0;
  await page.route('**/api/auth/reset', async (route) => {
    expect(route.request().postDataJSON()).toEqual({ challengeId, code: '123456', password });
    attempts++;
    await route.fulfill(
      attempts === 1
        ? { status: 400, json: { message: 'Código inválido o vencido.' } }
        : { json: { message: 'OK' } },
    );
  });
  await recovery(page);
  await page.getByLabel('Código de recuperación', { exact: true }).fill('123456');
  await page.getByLabel('Nueva contraseña', { exact: true }).fill(password);
  await page.getByLabel('Repetir contraseña', { exact: true }).fill('different-password');
  await page.getByRole('button', { name: 'Guardar contraseña' }).click();
  await expect(page.getByText('Las contraseñas no coinciden. Corrige este campo.')).toBeVisible();
  expect(attempts).toBe(0);
  await page.getByLabel('Repetir contraseña', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Guardar contraseña' }).click();
  await expect(
    page.getByText('Código incorrecto o vencido. Corrígelo o solicita uno nuevo.'),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Guardar contraseña' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Contraseña actualizada');
  await page.getByRole('link', { name: 'Volver a iniciar sesión' }).click();
  await expect(page).toHaveURL(/\/acceso\/iniciar-sesion$/);
});

test('W-01h: expired code requests a new one; reload never restores sensitive challenges', async ({
  page,
}) => {
  await page.clock.install();
  await recovery(page);
  await page.clock.fastForward(600_001);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('El código venció');
  await page.getByRole('link', { name: 'Solicitar otro código' }).click();
  await expect(page).toHaveURL(/\/acceso\/recuperar$/);
  await page.goto('/acceso/restablecer');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('El código venció');
  await expect(page.getByRole('textbox')).toHaveCount(0);
});

test('W-01h: backend expiry takes priority over the local countdown', async ({ page }) => {
  await page.route('**/api/auth/reset', (route) =>
    route.fulfill({
      status: 400,
      json: { message: 'Código inválido o vencido. Solicita uno nuevo.' },
    }),
  );
  await recovery(page);
  await page.getByLabel('Código de recuperación', { exact: true }).fill('123456');
  await page.getByLabel('Nueva contraseña', { exact: true }).fill(password);
  await page.getByLabel('Repetir contraseña', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Guardar contraseña' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('El código venció');
});

for (const [status, title] of [
  [409, 'Esta cuenta ya está registrada'],
  [500, 'No pudimos conectar'],
] as const) {
  test(`registration handles HTTP ${status} without fake success`, async ({ page }) => {
    await page.route('**/api/auth/register', (route) =>
      route.fulfill({ status, json: { message: 'Failure' } }),
    );
    await page.goto('/acceso/registro');
    await registration(page);
    await page.getByRole('button', { name: 'Crear cuenta y enviar código' }).click();
    await expect(page.getByRole('alert')).toContainText(title);
    await expect(page).toHaveURL(/\/acceso\/registro$/);
    await expect(page.getByRole('button', { name: 'Crear cuenta y enviar código' })).toBeEnabled();
  });
}
for (const [status, title] of [
  [404, 'No encontramos una cuenta activa'],
  [429, 'Espera un momento'],
] as const) {
  test(`recovery handles HTTP ${status}`, async ({ page }) => {
    await page.route('**/api/auth/forgot', (route) =>
      route.fulfill({ status, json: { message: 'Failure' } }),
    );
    await page.goto('/acceso/recuperar');
    await page.getByLabel('Correo institucional', { exact: true }).fill(email);
    await page.getByRole('button', { name: 'Enviar código', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText(title);
    await expect(page.getByRole('button', { name: 'Enviar código', exact: true })).toBeEnabled();
  });
}

test('responsive design, language switching, keyboard dialog and no commercial-license banner', async ({
  page,
}, testInfo) => {
  await page.goto('/acceso/ingresar');
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('html')).toHaveAttribute('lang', 'es-419');
  await expect(page.locator('#p-license-host')).toHaveCount(0);
  await expect(page.getByText('Invalid PrimeUI License')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await page.screenshot({ path: testInfo.outputPath('W-01b.png'), fullPage: true });
  const help = page.getByRole('button', { name: 'Ayuda', exact: true }).first();
  await help.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toContainText(
    'No uses la contraseña de tu correo universitario',
  );
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(help).toBeFocused();
  await page.getByRole('button', { name: 'Cambiar idioma a inglés' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Good to see you again.');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual(['upcx-locale']);
});

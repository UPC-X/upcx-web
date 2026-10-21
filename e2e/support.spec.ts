import { expect, test, type Page } from '@playwright/test';

const requests = new WeakMap<Page, string[]>();
const errors = new WeakMap<Page, string[]>();
test.beforeEach(async ({ page }) => {
  requests.set(page, []);
  errors.set(page, []);
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.startsWith('/api/'))
      requests.get(page)!.push(request.url());
  });
  page.on('pageerror', (error) => errors.get(page)!.push(error.message));
  page.on('console', (message) => {
    if (/Vue warn|intlify/.test(message.text())) errors.get(page)!.push(message.text());
  });
  await page.route('**/api/**', (route) => route.abort());
});
test.afterEach(async ({ page }) => {
  expect(errors.get(page)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
async function fill(page: Page) {
  await page.getByLabel('Nombre de contacto (opcional)', { exact: true }).fill('Lucía Ficticia');
  await page.getByLabel('Correo de respuesta', { exact: true }).fill('respuesta@example.com');
  await page.getByLabel('Asunto / motivo', { exact: true }).fill('Consulta ¿# &?');
  await page
    .getByLabel('Descripción del problema', { exact: true })
    .fill('Contexto ficticio.\n¿Dónde & cómo?');
}
async function prepare(page: Page) {
  await fill(page);
  await page.getByRole('button', { name: 'Preparar correo', exact: true }).click();
  await expect(page.locator('#support-prepared-title')).toBeFocused();
}

test('W16 public navigation follows Help → Support → Help and footer/terms without backend', async ({
  page,
}, info) => {
  await page.goto('/ayuda');
  await page
    .locator('.help-support')
    .getByRole('link', { name: 'Contactar soporte', exact: true })
    .click();
  await expect(page).toHaveURL(/\/soporte$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Estamos para ayudarte.');
  await expect(page.locator('.preview-persona')).toHaveCount(0);
  await page.screenshot({ path: info.outputPath('w16-form.png'), fullPage: true });
  await page.getByRole('link', { name: 'Volver a Ayuda', exact: true }).click();
  await expect(page).toHaveURL(/\/ayuda$/);
  await page.locator('footer').getByRole('link', { name: 'Contactar soporte' }).click();
  await expect(page).toHaveURL(/\/soporte$/);
  await page.locator('footer').getByRole('link', { name: 'Términos y privacidad' }).click();
  await page.locator('#consulta').getByRole('link', { name: 'Contactar soporte' }).click();
  await expect(page).toHaveURL(/\/soporte$/);
  expect(requests.get(page)).toEqual([]);
});

test('W16a validation focuses the first invalid field, retains text and supports keyboard preparation', async ({
  page,
}, info) => {
  await page.goto('/soporte');
  await page.getByRole('button', { name: 'Preparar correo', exact: true }).click();
  await expect(page.locator('#support-email')).toBeFocused();
  for (const id of ['email', 'subject', 'description']) {
    await expect(page.locator('#support-' + id)).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('#support-' + id + '-help')).toHaveText('Completa este campo.');
  }
  await fill(page);
  await page.locator('#support-email').fill('correo-invalido');
  await page.getByRole('button', { name: 'Preparar correo', exact: true }).click();
  await expect(page.locator('#support-email-help')).toContainText('nombre@ejemplo.com');
  await expect(page.locator('#support-description')).toHaveValue(
    'Contexto ficticio.\n¿Dónde & cómo?',
  );
  await page.screenshot({ path: info.outputPath('w16a-validation.png'), fullPage: true });
  await page.locator('#support-email').fill('respuesta@example.com');
  await page.getByRole('button', { name: 'Preparar correo', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#support-prepared-title')).toBeFocused();
  expect(requests.get(page)).toEqual([]);
});

test('W16 prepares an encoded external email and copies only after clipboard completion without tickets', async ({
  page,
  context,
}, info) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/soporte');
  await prepare(page);
  const href = await page
    .getByRole('link', { name: 'Abrir aplicación de correo', exact: true })
    .getAttribute('href');
  const mail = new URL(href!);
  expect(mail.protocol).toBe('mailto:');
  expect(mail.pathname).toBe('u201821684@upc.edu.pe');
  expect([...mail.searchParams.keys()]).toEqual(['subject', 'body']);
  expect(mail.searchParams.get('subject')).toBe('[UPC-X] Consulta ¿# &?');
  expect(mail.searchParams.get('body')).toContain(
    'Nombre de contacto: Lucía Ficticia\r\nCorreo de respuesta: respuesta@example.com',
  );
  expect(mail.searchParams.get('body')).toContain('Contexto ficticio.\n¿Dónde & cómo?');
  await expect(page.locator('.support-prepared')).toContainText('no confirma envío ni recepción');
  await expect(page.getByRole('status')).toHaveCount(0);
  await page.getByRole('button', { name: 'Copiar mensaje', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Mensaje copiado.');
  const preview = await page.locator('#support-preview').inputValue();
  // Windows clipboard uses CRLF; textarea values normalize line endings to LF.
  expect((await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, '\n')).toBe(
    preview,
  );
  await page.screenshot({ path: info.outputPath('w16-prepared.png'), fullPage: true });
  await page.getByRole('button', { name: 'Editar consulta', exact: true }).click();
  await expect(page.locator('#support-email')).toBeFocused();
  await expect(page.locator('#support-subject')).toHaveValue('Consulta ¿# &?');
  expect(requests.get(page)).toEqual([]);
  // Do not invoke the user's external mail app or send an actual email during tests.
});

test('W16 manual copy fallback keeps the complete message selectable when clipboard is denied', async ({
  page,
}, info) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async () => {
          throw new Error('Clipboard denied');
        },
      },
    }),
  );
  await page.goto('/soporte');
  await prepare(page);
  await page.getByRole('button', { name: 'Copiar mensaje', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('No se pudo copiar automáticamente');
  await expect(page.getByRole('button', { name: 'Seleccionar mensaje' })).toBeVisible();
  await expect(page.locator('#support-preview')).toBeFocused();
  expect(
    await page
      .locator('#support-preview')
      .evaluate(
        (element: HTMLTextAreaElement) =>
          element.selectionStart === 0 && element.selectionEnd === element.value.length,
      ),
  ).toBe(true);
  await page.locator('#support-preview').press('ArrowRight');
  await page.getByRole('button', { name: 'Seleccionar mensaje' }).click();
  expect(
    await page
      .locator('#support-preview')
      .evaluate((element: HTMLTextAreaElement) => element.selectionEnd - element.selectionStart),
  ).toBeGreaterThan(100);
  await page.screenshot({ path: info.outputPath('w16-manual-copy.png'), fullPage: true });
  expect(requests.get(page)).toEqual([]);
});

test('W16 translates form, validation, prepared email and copy alternative while retaining only locale', async ({
  page,
}) => {
  await page.goto('/soporte');
  await fill(page);
  await page.getByRole('button', { name: 'English', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('We are here to help.');
  await expect(page.getByLabel('Reply email', { exact: true })).toHaveValue(
    'respuesta@example.com',
  );
  await page.getByLabel('Reply email', { exact: true }).fill('invalid');
  await page.getByRole('button', { name: 'Prepare email', exact: true }).click();
  await expect(page.locator('#support-email-help')).toContainText('name@example.com');
  await page.getByLabel('Reply email', { exact: true }).fill('respuesta@example.com');
  await page.getByRole('button', { name: 'Prepare email', exact: true }).click();
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(
    'Email prepared. Send it from your email app.',
  );
  await expect(page.locator('#support-preview')).toHaveValue(
    /To: u201821684@upc.edu.pe\nSubject: \[UPC-X\]/,
  );
  await expect(page.locator('#support-preview')).toHaveValue(/Reply email: respuesta@example.com/);
  await expect(page.getByRole('button', { name: 'Copy message', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Español', exact: true }).click();
  await expect(page.locator('#support-preview')).toHaveValue(
    /Correo de respuesta: respuesta@example.com/,
  );
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual(['upcx-locale']);
  expect(await page.evaluate(() => Object.keys(sessionStorage))).toEqual([]);
  expect(
    (await page.context().cookies()).filter((cookie) => /support|soporte/i.test(cookie.name)),
  ).toEqual([]);
  expect(requests.get(page)).toEqual([]);
});

test('W16 drops private form data on navigation/reload and keeps the existing privacy draft link', async ({
  page,
}) => {
  await page.goto('/soporte');
  await prepare(page);
  await page.reload();
  for (const id of ['name', 'email', 'subject', 'description'])
    await expect(page.locator('#support-' + id)).toHaveValue('');
  await fill(page);
  await expect(
    page.getByRole('link', { name: 'Consulta el borrador informativo de privacidad' }),
  ).toHaveAttribute('href', '/terminos#privacidad');
  await expect(
    page.getByRole('link', { name: 'Consulta el borrador informativo de privacidad' }),
  ).toHaveAttribute('target', '_blank');
  await page.getByRole('link', { name: 'Volver a Ayuda', exact: true }).click();
  await page.locator('footer').getByRole('link', { name: 'Contactar soporte' }).click();
  await expect(page.locator('#support-description')).toHaveValue('');
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([]);
  expect(await page.evaluate(() => Object.keys(sessionStorage))).toEqual([]);
  expect(requests.get(page)).toEqual([]);
});

test('W16 an authenticated student receives a support receipt instead of preparing email', async ({
  page,
}) => {
  const student = { id: 'support-student', name: 'Persona Ficticia', email: 'persona@upc.edu.pe' };
  await page.route('**/api/auth/me', (route) => route.fulfill({ json: student }));
  await page.route('**/api/students/support-student?*', (route) =>
    route.fulfill({ json: { ...student, rating: 0, review_count: 0, reviews: [] } }),
  );
  await page.route('**/api/me/summary', (route) =>
    route.fulfill({
      json: { unread_notifications: 0, unread_conversations: 0, unread_messages: 0 },
    }),
  );
  await page.route('**/api/support', (route) =>
    route.fulfill({ json: { id: 'ticket-1', subject: 'Consulta sintética', status: 'open' } }),
  );
  await page.goto('/perfil');
  await page.locator('footer').getByRole('link', { name: 'Contactar soporte' }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'Enviar una consulta' })).toBeVisible();
  await expect(page.locator('#support-email')).toHaveCount(0);
  await page.getByLabel('Asunto', { exact: true }).fill('Consulta sintética');
  await page.getByLabel('Mensaje', { exact: true }).fill('Detalle de una cuenta de demostración');
  await page.getByRole('button', { name: 'Enviar consulta', exact: true }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'Consulta recibida' })).toBeVisible();
  await expect(page.getByText('ticket-1', { exact: false })).toBeVisible();
});

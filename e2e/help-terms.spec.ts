import { expect, test, type Page } from '@playwright/test';

const apiRequests = new WeakMap<Page, string[]>();
const browserErrors = new WeakMap<Page, string[]>();
test.beforeEach(async ({ page }) => {
  const requests: string[] = [],
    errors: string[] = [];
  apiRequests.set(page, requests);
  browserErrors.set(page, errors);
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.startsWith('/api/')) requests.push(request.url());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (/Vue warn|intlify/.test(message.text())) errors.push(message.text());
  });
  // Public content must work even when every backend endpoint is unavailable.
  await page.route('**/api/**', (route) => route.abort());
});
test.afterEach(async ({ page }) => {
  expect(browserErrors.get(page)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
});

test('W15 public help follows UG08 to W17 and back without session or API requests', async ({
  page,
}, info) => {
  await page.goto('/ayuda');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('¿En qué podemos ayudarte?');
  await expect(page.locator('.help-faq details')).toHaveCount(10);
  await expect(page.locator('.help-faq details[open]')).toHaveCount(2);
  await expect(page.locator('.preview-persona')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Cerrar sesión', exact: true })).toHaveCount(0);
  await expect(
    page.getByRole('navigation', { name: 'Información pública de UPC-X' }),
  ).toBeVisible();
  await page.screenshot({ path: info.outputPath('w15-public.png'), fullPage: true });
  await page.locator('.help-support').getByRole('link', { name: 'Términos y privacidad' }).click();
  await expect(page).toHaveURL(/\/terminos$/);
  await expect(
    page.getByRole('heading', { name: 'Borrador informativo pendiente de aprobación' }),
  ).toBeVisible();
  await page.screenshot({ path: info.outputPath('w17-public.png'), fullPage: true });
  await page.getByRole('link', { name: 'Ir al centro de ayuda' }).click();
  await expect(page).toHaveURL(/\/ayuda$/);
  expect(apiRequests.get(page)).toEqual([]);
});

test('W15 FAQ keyboard toggles explain identity, publication, search, reviews and private evidence', async ({
  page,
}) => {
  await page.goto('/ayuda');
  const payment = page.locator('.help-faq details').nth(0);
  await payment.locator('summary').focus();
  await payment.locator('summary').press('Enter');
  await expect(payment).not.toHaveAttribute('open');
  await payment.locator('summary').press('Space');
  await expect(payment).toHaveAttribute('open');
  await expect(payment.locator('p')).toContainText('no procesa, verifica ni garantiza pagos');
  for (const index of [2, 3, 4, 5, 6, 7]) {
    const details = page.locator('.help-faq details').nth(index);
    await details.locator('summary').focus();
    await details.locator('summary').press('Enter');
    await expect(details).toHaveAttribute('open');
    await expect(details.locator('p')).toBeVisible();
  }
  await expect(page.locator('.help-faq details').nth(2)).toContainText('@upc.edu.pe');
  await expect(page.locator('.help-faq details').nth(3)).toContainText(
    'ambos participantes confirmen',
  );
  await expect(page.locator('.help-faq details').nth(7)).toContainText('5 MB y 20 megapíxeles');
  await expect(page.locator('.help-faq details').nth(7)).toContainText(
    'Adjuntar una imagen no confirma un pago',
  );
  expect(apiRequests.get(page)).toEqual([]);
});

test('W17 public anchors move keyboard focus, persist on reload and retain privacy controls', async ({
  page,
}) => {
  await page.goto('/terminos');
  const contents = page.getByRole('navigation', { name: 'Contenido del resumen' });
  for (const [name, id] of [
    ['Un espacio para estudiantes UPC', 'comunidad'],
    ['Pagos y encuentros', 'pagos'],
    ['Privacidad y datos compartidos', 'privacidad'],
    ['Consulta y soporte', 'consulta'],
  ]) {
    const link = contents.getByRole('link', { name, exact: true });
    await link.focus();
    await link.press('Enter');
    await expect(page).toHaveURL(new RegExp('/terminos#' + id + '$'));
    await expect(page.locator('#' + id)).toBeFocused();
  }
  await page.goto('/terminos#privacidad');
  await page.reload();
  await expect(page.locator('#privacidad')).toBeFocused();
  await expect(page.locator('#privacidad')).toContainText(
    'fotografías de avisos tienen un endpoint público',
  );
  await expect(page.locator('#privacidad')).toContainText(
    'No se establecen aquí plazos de conservación',
  );
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
  await expect(page.locator('form')).toHaveCount(0);
  await page.locator('#consulta').getByRole('link', { name: 'Contactar soporte' }).click();
  await expect(page).toHaveURL(/\/soporte$/);
  await expect(page.getByRole('heading', { name: 'Estamos para ayudarte.' })).toBeVisible();
  expect(apiRequests.get(page)?.every((url) => new URL(url).pathname === '/api/auth/me')).toBe(
    true,
  );
});

test('W15/W17 English language persists and translates FAQs, draft and reference without a backend', async ({
  page,
}, info) => {
  await page.goto('/ayuda');
  await page.getByRole('button', { name: 'English', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('How can we help you?');
  await expect(page.locator('.help-faq summary').first()).toHaveText(
    'Does UPC-X process payments?',
  );
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('.help-support')).toContainText('does not send requests');
  await page.locator('.help-support').getByRole('link', { name: 'Terms and privacy' }).click();
  await expect(
    page.getByRole('heading', { name: 'Informational draft awaiting approval' }),
  ).toBeVisible();
  const reference = page.getByRole('link', {
    name: 'Read the reference document on the landing page',
  });
  await expect(reference).toHaveAttribute(
    'href',
    'https://upc-x.github.io/Landing-Page/terminos.html?lang=en',
  );
  await expect(reference).toHaveAttribute('rel', 'noopener noreferrer');
  await page.screenshot({ path: info.outputPath('w17-english.png'), fullPage: true });
  await page.getByRole('button', { name: 'Español', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Borrador informativo pendiente de aprobación' }),
  ).toBeVisible();
  expect(apiRequests.get(page)).toEqual([]);
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual(['upcx-locale']);
});

test('W15 support uses the documented external email without a fake W16 form or request receipt', async ({
  page,
}) => {
  await page.goto('/ayuda#soporte');
  await expect(page.locator('#soporte')).toBeFocused();
  await expect(page.getByRole('link', { name: 'Abrir correo', exact: true })).toHaveAttribute(
    'href',
    'mailto:u201821684@upc.edu.pe',
  );
  await expect(
    page.getByRole('link', { name: 'u201821684@upc.edu.pe', exact: true }),
  ).toHaveAttribute('href', 'mailto:u201821684@upc.edu.pe');
  await expect(page.locator('#email-help')).toContainText(
    'no envía solicitudes, genera referencias ni confirma recepción',
  );
  await expect(page.locator('form, input, textarea')).toHaveCount(0);
  expect(apiRequests.get(page)).toEqual([]);
});

test('W15 footer links from authenticated AppShell retain the student and existing private navigation', async ({
  page,
}) => {
  const student = { id: 'help-student', name: 'Camila Ayuda', email: 'camila@upc.edu.pe' };
  await page.route('**/api/auth/me', (route) => route.fulfill({ json: student }));
  await page.route('**/api/students/help-student?*', (route) =>
    route.fulfill({ json: { ...student, rating: 0, review_count: 0, reviews: [] } }),
  );
  await page.route('**/api/conversations?*', (route) => route.fulfill({ json: [] }));
  await page.goto('/perfil');
  await expect(page.locator('.closeout-reputation h2')).toContainText(student.name);
  const requestsBefore = apiRequests.get(page)!.length;
  await page.locator('footer').getByRole('link', { name: 'Ayuda', exact: true }).click();
  await expect(page.locator('.preview-persona')).toContainText(student.name);
  await expect(page.getByRole('link', { name: 'Chats', exact: true })).toBeVisible();
  await page.locator('footer').getByRole('link', { name: 'Términos y privacidad' }).click();
  await expect(page.locator('.preview-persona')).toContainText(student.name);
  expect(apiRequests.get(page)!.length).toBe(requestsBefore);
  await page.getByRole('link', { name: 'Chats', exact: true }).click();
  await expect(page).toHaveURL(/\/chats$/);
});

test('W15/W17 remain public while marketplace routes keep the existing session guard', async ({
  page,
}) => {
  await page.route('**/api/auth/me', (route) =>
    route.fulfill({ status: 401, json: { message: 'No session' } }),
  );
  await page.goto('/terminos');
  expect(apiRequests.get(page)).toEqual([]);
  await page.getByRole('link', { name: 'Marketplace', exact: true }).click();
  await expect(page).toHaveURL(/\/acceso\/iniciar-sesion$/);
  await page.goto('/ayuda');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('¿En qué podemos ayudarte?');
  await page.goto('/perfil');
  await expect(page).toHaveURL(/\/acceso\/iniciar-sesion$/);
  await page.goto('/terminos#pagos');
  await expect(page.locator('#pagos')).toBeFocused();
});

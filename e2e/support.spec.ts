import { expect, test, type Page } from './fixtures';
import { mockCommunication } from './helpers/communication';

test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (route) => route.abort());
  await mockCommunication(page);
  await page.route('**/api/auth/me', (route) =>
    route.fulfill({ status: 401, json: { message: 'No session' } }),
  );
});
async function fill(page: Page) {
  await page.getByLabel('Correo de respuesta', { exact: true }).fill('guest@example.com');
  await page.getByLabel('Asunto', { exact: true }).fill('Consulta ficticia');
  await page.getByLabel('Mensaje', { exact: true }).fill('Contexto sin datos reales.');
}
test('guest support validates, sends without cookies and acknowledges only its receipt', async ({
  page,
}) => {
  let payload: unknown;
  await page.route('**/api/support/guest', (route) => {
    payload = route.request().postDataJSON();
    expect(route.request().headers().cookie).toBeUndefined();
    return route.fulfill({ status: 201, json: { id: 'guest-receipt', status: 'open' } });
  });
  await page.goto('/soporte');
  await page.getByRole('button', { name: 'Enviar consulta', exact: true }).click();
  await expect(page.locator('#support-ticket-email')).toBeFocused();
  await fill(page);
  await page.getByRole('button', { name: 'Enviar consulta', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Consulta recibida' })).toBeVisible();
  await expect(page.locator('.support-prepared')).toContainText('guest-receipt');
  expect(payload).toEqual({
    email: 'guest@example.com',
    subject: 'Consulta ficticia',
    body: 'Contexto sin datos reales.',
  });
  await expect(page.getByRole('heading', { name: 'Mis solicitudes' })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
test('offline submission keeps the form, never acknowledges receipt and retries', async ({
  page,
}) => {
  let fail = true;
  await page.route('**/api/support/guest', (route) =>
    fail
      ? route.abort()
      : route.fulfill({ status: 201, json: { id: 'retry-receipt', status: 'open' } }),
  );
  await page.goto('/soporte');
  await fill(page);
  await page.getByRole('button', { name: 'Enviar consulta', exact: true }).click();
  await expect(page.locator('#support-ticket-status')).toContainText('No se pudo registrar');
  await expect(page.getByLabel('Mensaje', { exact: true })).toHaveValue(
    'Contexto sin datos reales.',
  );
  await expect(page.getByRole('heading', { name: 'Consulta recibida' })).toHaveCount(0);
  fail = false;
  await page.getByRole('button', { name: 'Enviar consulta', exact: true }).click();
  await expect(page.locator('.support-prepared')).toContainText('retry-receipt');
});
test('rate limit shows a wait and request reference without losing the form', async ({ page }) => {
  await page.route('**/api/support/guest', (route) =>
    route.fulfill({
      status: 429,
      headers: { 'Retry-After': '60', 'X-Request-Id': 'test-reference' },
      json: { message: 'Wait', code: 'request.rate_limited' },
    }),
  );
  await page.goto('/soporte');
  await fill(page);
  await page.getByRole('button', { name: 'Enviar consulta', exact: true }).click();
  await expect(page.locator('#support-ticket-status')).toContainText('test-reference');
  await expect(page.getByRole('button', { name: 'Enviar consulta', exact: true })).toBeDisabled();
  await expect(page.getByLabel('Asunto', { exact: true })).toHaveValue('Consulta ficticia');
});
test('restores the session on direct entry and reload, lists only private paginated history', async ({
  page,
}) => {
  const student = { id: 'owner', name: 'Estudiante ficticio', email: 'owner@upc.edu.pe' };
  await page.route('**/api/auth/me', (route) => route.fulfill({ json: student }));
  const tickets = Array.from({ length: 21 }, (_, id) => ({
    id: `ticket-${id}`,
    subject: `Consulta ${id}`,
    body: 'Contexto ficticio',
    status: id === 20 ? 'closed' : 'open',
    created_at: '2026-10-25T12:00:00Z',
  }));
  await page.route('**/api/me/support?*', (route) => {
    const offset = Number(new URL(route.request().url()).searchParams.get('offset'));
    return route.fulfill({
      headers: { 'X-Total-Count': '21' },
      json: tickets.slice(offset, offset + 20),
    });
  });
  await page.route('**/api/support', (route) =>
    route.fulfill({ status: 201, json: { id: 'own-receipt', status: 'open' } }),
  );
  await page.goto('/soporte');
  await expect(page.locator('.preview-persona')).toContainText(student.name);
  await expect(page.locator('.support-ticket-history')).toHaveCount(20);
  await page.getByRole('button', { name: 'Ver más solicitudes' }).click();
  await expect(page.locator('.support-ticket-history')).toHaveCount(21);
  await expect(page.locator('.support-ticket-history').last()).toContainText('cerrada');
  await page.reload();
  await expect(page.locator('.preview-persona')).toContainText(student.name);
  await expect(page.getByLabel('Correo de respuesta', { exact: true })).toHaveCount(0);
  await page.getByLabel('Asunto', { exact: true }).fill('Mi consulta');
  await page.getByLabel('Mensaje', { exact: true }).fill('Contexto');
  await page.getByRole('button', { name: 'Enviar consulta', exact: true }).click();
  await expect(page.locator('.support-prepared')).toContainText('own-receipt');
});
test('a failed session check offers retry before exposing a guest form', async ({ page }) => {
  await page.route('**/api/auth/me', (route) =>
    route.fulfill({ status: 500, json: { message: 'Unavailable' } }),
  );
  await page.goto('/soporte');
  await expect(page.getByRole('alert')).toContainText('No se pudo comprobar la sesión');
  await expect(page.getByRole('button', { name: 'Enviar consulta', exact: true })).toHaveCount(0);
  await page.route('**/api/auth/me', (route) =>
    route.fulfill({ status: 401, json: { message: 'No session' } }),
  );
  await page.getByRole('button', { name: 'Reintentar', exact: true }).click();
  await expect(page.getByLabel('Correo de respuesta', { exact: true })).toBeVisible();
});
test('support and browser title follow the selected language', async ({ page }) => {
  await page.goto('/soporte');
  await page.getByRole('button', { name: 'English', exact: true }).click();
  await expect(page).toHaveTitle('Support · UPC-X');
  await expect(page.getByRole('button', { name: 'Send question', exact: true })).toBeVisible();
});

import { expect, test } from '@playwright/test';
import { mockCommunication } from './helpers/communication';
const student = { id: 'student', name: 'Student', email: 'student@upc.edu.pe' };
test('protected startup restores the HttpOnly session before loading catalog', async ({ page }) => {
  let meCalls = 0;
  await mockCommunication(page);
  await page.route('**/api/auth/me', async (route) => {
    meCalls++;
    await new Promise((done) => setTimeout(done, 300));
    await route.fulfill({ json: student });
  });
  await page.route('**/api/listings?*', (route) => route.fulfill({ json: [] }));
  await page.route('**/api/me/favorites?*', (route) => route.fulfill({ json: [] }));
  await page.goto('/inicio');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Encuentra tu próxima oportunidad.',
  );
  expect(meCalls).toBe(1);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Encuentra tu próxima oportunidad.',
  );
  expect(meCalls).toBe(2);
});

test('empty catalog distinguishes no inventory from filters and clears a seller restriction', async ({
  page,
}) => {
  await mockCommunication(page);
  await page.route('**/api/auth/me', (route) => route.fulfill({ json: student }));
  await page.route('**/api/listings?*', (route) => route.fulfill({ json: [] }));
  await page.goto('/inicio');
  const empty = page.locator('.preview-empty');
  await expect(empty.getByRole('link', { name: 'Publicar aviso', exact: true })).toHaveAttribute(
    'href',
    '/publicar',
  );
  await page.getByRole('searchbox', { name: 'Buscar avisos' }).fill('sin coincidencias');
  await page.getByRole('button', { name: 'Buscar', exact: true }).click();
  await empty.getByRole('button', { name: 'Limpiar filtros' }).click();
  await expect(page.getByRole('searchbox', { name: 'Buscar avisos' })).toHaveValue('');
  await expect(empty.getByRole('link', { name: 'Publicar aviso', exact: true })).toBeVisible();
  await page.goto('/inicio?seller_id=missing');
  await empty.getByRole('button', { name: 'Limpiar filtros' }).click();
  await expect(page).toHaveURL(/\/inicio$/);
  await expect(empty.getByRole('link', { name: 'Publicar aviso', exact: true })).toBeVisible();
});
test('401 during startup and during a protected API call redirects to login', async ({ page }) => {
  await page.route('**/api/auth/me', (route) =>
    route.fulfill({ status: 401, json: { message: 'Expired' } }),
  );
  await page.goto('/guardados');
  await expect(page).toHaveURL(/\/acceso\/iniciar-sesion$/);
  await page.route('**/api/auth/me', (route) => route.fulfill({ json: student }));
  await page.route('**/api/listings?*', (route) =>
    route.fulfill({ status: 401, json: { message: 'Expired' } }),
  );
  await page.route('**/api/me/favorites?*', (route) => route.fulfill({ json: [] }));
  await page.goto('/inicio');
  await expect(page).toHaveURL(/\/acceso\/iniciar-sesion$/);
  await expect(page.getByRole('button', { name: 'Iniciar sesión', exact: true })).toBeVisible();
});
test('network failure while restoring session is retryable and does not pretend the user signed out', async ({
  page,
}) => {
  await page.route('**/api/auth/me', (route) =>
    route.fulfill({ status: 503, json: { message: 'Offline' } }),
  );
  await page.goto('/perfil');
  await expect(page).toHaveURL(/\/sesion\/reintentar/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('No se pudo comprobar');
  await page.route('**/api/auth/me', (route) => route.fulfill({ json: student }));
  await mockCommunication(page);
  await page.route('**/api/students/student?*', (route) =>
    route.fulfill({ json: { ...student, rating: 0, review_count: 0, reviews: [] } }),
  );
  await page.getByRole('button', { name: 'Volver a intentar', exact: true }).click();
  await expect(page).toHaveURL(/\/perfil$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tu espacio en UPC-X.');
});

import { expect, test } from '@playwright/test';

test('unknown addresses show a public not-found page with no session or API requests', async ({
  page,
}) => {
  const api: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/api/')) api.push(request.url());
  });
  await page.goto('/ruta-que-no-existe');
  await expect(page).toHaveTitle('Página no encontrada · UPC-X');
  await expect(page.getByRole('heading', { level: 1, name: 'Página no encontrada' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Ir al inicio', exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Ir a ayuda', exact: true }).click();
  await expect(page).toHaveURL(/\/ayuda$/);
  expect(api).toEqual([]);
});

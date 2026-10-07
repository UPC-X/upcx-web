import { expect, test } from '@playwright/test';

test('edited numeric inputs validate ranges and filter without console errors', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/preview/catalogo');
  const mobile = testInfo.project.name === 'mobile';
  if (mobile) await page.getByRole('button', { name: 'Filtros', exact: true }).click();
  const form = mobile ? page.getByRole('dialog') : page.locator('.preview-desktop-filters');
  await form.getByLabel('Desde S/', { exact: true }).fill('90');
  await form.getByLabel('Hasta S/', { exact: true }).fill('20');
  await form.getByRole('button', { name: 'Aplicar filtros', exact: true }).click();
  await expect(form.getByRole('alert')).toContainText('Ingresa precios válidos');
  await expect(form.getByLabel('Desde S/', { exact: true })).toBeFocused();
  await form.getByLabel('Desde S/', { exact: true }).fill('40');
  await form.getByLabel('Hasta S/', { exact: true }).fill('70');
  await form.getByRole('button', { name: 'Aplicar filtros', exact: true }).click();
  if (mobile) {
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Filtros', exact: true })).toBeFocused();
  }
  await expect(page.getByRole('article')).toHaveCount(1);
  await expect(page.getByRole('article').first()).toHaveAttribute(
    'data-listing-id',
    'mock-calculator',
  );
  expect(errors).toEqual([]);
});

test('development catalog needs no session, fetches no API and filters sample data', async ({
  page,
}, testInfo) => {
  const apiRequests: string[] = [];
  const errors: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.startsWith('/api/')) apiRequests.push(request.url());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/acceso/registro');
  const originalRobots = await page.evaluate(
    () => document.querySelector('meta[name="robots"]')?.getAttribute('content') ?? null,
  );
  await page.goto('/preview/catalogo');
  await expect(page.getByText('PREVIEW DE DESARROLLO', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Encuentra tu próxima oportunidad.',
  );
  await expect(page.getByRole('article')).toHaveCount(3);
  await expect(
    page.getByRole('button', { name: 'Guardar Calculadora científica (solo preview)' }),
  ).toHaveAttribute('aria-pressed', 'false');
  await page.getByRole('button', { name: 'Guardar Calculadora científica (solo preview)' }).click();
  await expect(
    page.getByRole('button', { name: 'Quitar Calculadora científica de guardados (solo preview)' }),
  ).toHaveAttribute('aria-pressed', 'true');
  await page.getByLabel('Buscar avisos', { exact: true }).fill('libro');
  await page.getByRole('button', { name: 'Buscar', exact: true }).click();
  await expect(page.getByRole('article')).toHaveCount(1);
  await expect(
    page.getByRole('heading', { name: 'Libro de cálculo · Vol. I', exact: true }),
  ).toBeVisible();
  await page.getByLabel('Buscar avisos', { exact: true }).fill('inexistente');
  await page.getByRole('button', { name: 'Buscar', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'No encontramos coincidencias' })).toBeVisible();
  await page.getByRole('button', { name: 'Limpiar filtros', exact: true }).last().click();
  await expect(page.getByRole('article')).toHaveCount(3);
  expect(apiRequests).toEqual([]);
  expect(errors).toEqual([]);
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('W-03-preview.png'), fullPage: true });
  await page.getByRole('link', { name: 'Volver al acceso' }).click();
  await expect(page).toHaveURL(/\/acceso\/registro$/);
  expect(
    await page.evaluate(
      () => document.querySelector('meta[name="robots"]')?.getAttribute('content') ?? null,
    ),
  ).toBe(originalRobots);
});

test('development catalog applies price sorting and responsive campus filters', async ({
  page,
}, testInfo) => {
  await page.goto('/preview/catalogo');
  await page.getByLabel('Ordenar por', { exact: true }).selectOption('priceLow');
  await page.getByRole('button', { name: 'Aplicar orden', exact: true }).click();
  await expect(page.getByRole('article').first()).toHaveAttribute('data-listing-id', 'mock-book');
  if (testInfo.project.name === 'mobile') {
    await page.getByRole('button', { name: 'Filtros', exact: true }).click();
    await page.getByRole('dialog').getByLabel('Campus', { exact: true }).selectOption('San Miguel');
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Aplicar filtros', exact: true })
      .click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  } else {
    await page.getByLabel('Campus', { exact: true }).selectOption('San Miguel');
    await page.getByRole('button', { name: 'Aplicar filtros', exact: true }).click();
  }
  await expect(page.getByRole('article')).toHaveCount(1);
  await expect(page.getByRole('article').first()).toHaveAttribute(
    'data-listing-id',
    'mock-headphones',
  );
});

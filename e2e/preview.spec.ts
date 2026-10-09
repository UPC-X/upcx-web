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
    page.getByRole('button', { name: 'Quitar Calculadora científica de guardados (solo preview)' }),
  ).toHaveAttribute('aria-pressed', 'true');
  await page
    .getByRole('button', { name: 'Quitar Calculadora científica de guardados (solo preview)' })
    .click();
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

test('saved listings remove, undo, empty state and navigation use memory only', async ({
  page,
}, testInfo) => {
  const apiRequests: string[] = [];
  const errors: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.startsWith('/api/')) apiRequests.push(request.url());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/preview/guardados');
  await expect(page.getByRole('article')).toHaveCount(2);
  await page
    .getByRole('button', { name: 'Quitar Calculadora científica de guardados (solo preview)' })
    .click();
  await expect(page.getByRole('article')).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Deshacer', exact: true })).toBeFocused();
  await page.getByRole('button', { name: 'Deshacer', exact: true }).click();
  await expect(page.getByRole('article')).toHaveCount(2);
  await page.getByRole('link', { name: 'Calculadora científica', exact: true }).click();
  await expect(page).toHaveURL(/\/preview\/detalle\/mock-calculator$/);
  await page.getByRole('button', { name: 'Quitar de guardados', exact: true }).click();
  await page.getByRole('link', { name: 'Guardados', exact: true }).click();
  await expect(page.getByRole('article')).toHaveCount(1);
  await page
    .getByRole('button', { name: 'Quitar Libro de cálculo · Vol. I de guardados (solo preview)' })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Tu próxima oportunidad puede estar aquí' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Deshacer', exact: true }).click();
  await expect(page.getByRole('article')).toHaveCount(1);
  await page.screenshot({ path: testInfo.outputPath('W-04-preview.png'), fullPage: true });
  await page.getByRole('link', { name: 'Inicio', exact: true }).click();
  await expect(page.locator('[data-listing-id="mock-calculator"] button')).toHaveAttribute(
    'aria-pressed',
    'false',
  );
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(apiRequests).toEqual([]);
  expect(errors).toEqual([]);
});

test('listing gallery, public reputation, mock contact and English work without an API', async ({
  page,
}, testInfo) => {
  const apiRequests: string[] = [];
  const errors: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.startsWith('/api/')) apiRequests.push(request.url());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/preview/detalle');
  await expect(
    page.getByRole('heading', { name: 'Calculadora científica', exact: true }),
  ).toBeVisible();
  await expect(page.getByText('Camila Rojas', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Ver foto 2 de Calculadora científica' }).click();
  await expect(
    page.getByRole('button', { name: 'Ver foto 2 de Calculadora científica' }),
  ).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Contactar a Camila', exact: true }).click();
  await expect(page.getByRole('dialog')).toContainText('No se creó una conversación');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Contactar a Camila', exact: true })).toBeFocused();
  await page.getByRole('button', { name: 'Ver perfil', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Conoce a Camila.' })).toBeVisible();
  await page.getByRole('button', { name: 'Cambiar idioma' }).click();
  await expect(page.getByRole('heading', { name: 'Meet Camila.' })).toBeVisible();
  await page.getByRole('button', { name: 'Back to listing', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Scientific calculator', exact: true }),
  ).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('W-05-preview.png'), fullPage: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual(['upcx-locale']);
  expect(apiRequests).toEqual([]);
  expect(errors).toEqual([]);
});

test('reserved and withdrawn detail states do not allow contact', async ({ page }) => {
  await page.goto('/preview/detalle/mock-book');
  await expect(page.getByText('Ya tiene una coordinación', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'No disponible para contactar' })).toBeDisabled();
  await page.goto('/preview/detalle/retirado');
  await expect(
    page.getByRole('heading', { name: 'Este aviso ya no está disponible' }),
  ).toBeVisible();
  await expect(page.locator('#preview-contact')).toHaveCount(0);
  await page.getByRole('link', { name: 'Explorar avisos', exact: true }).click();
  await expect(page).toHaveURL(/\/preview\/catalogo$/);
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

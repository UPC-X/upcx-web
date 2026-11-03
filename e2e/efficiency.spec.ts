import { expect, test } from './fixtures';
import { mockCommunication } from './helpers/communication';

test('English is requested on demand and a failed language download keeps Spanish readable', async ({
  page,
}) => {
  let englishRequests = 0;
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route(/\/(?:assets\/en-[^/]+\.js|src\/i18n\/locales\/en\.ts)(?:\?.*)?$/, (route) => {
    englishRequests++;
    return route.abort();
  });
  await page.goto('/acceso/iniciar-sesion');
  await expect(page.getByRole('button', { name: 'Iniciar sesión', exact: true })).toBeVisible();
  expect(englishRequests).toBe(0);
  await page.getByRole('button', { name: 'Cambiar idioma a inglés' }).click();
  await expect.poll(() => englishRequests).toBeGreaterThan(0);
  await expect(page.getByRole('button', { name: 'Iniciar sesión', exact: true })).toBeVisible();
  await expect.poll(() => page.evaluate(() => localStorage.getItem('upcx-locale'))).toBeNull();
  expect(errors).toEqual([]);
});

test('a language choice survives reloading while its chunk is still downloading', async ({
  page,
}) => {
  const english = /\/(?:assets\/en-[^/]+\.js|src\/i18n\/locales\/en\.ts)(?:\?.*)?$/;
  await page.route(english, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    await route.continue();
  });
  await page.goto('/acceso/iniciar-sesion');
  await page.getByRole('button', { name: 'Cambiar idioma a inglés' }).click();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('upcx-locale'))).toBe('en_US');
});

function jpegSize(bytes: Buffer) {
  for (let offset = 2; offset < bytes.length - 9;) {
    if (bytes[offset++] !== 0xff) throw new Error('Malformed JPEG segment');
    const marker = bytes[offset++]!;
    const length = bytes.readUInt16BE(offset);
    if ([0xc0, 0xc1, 0xc2].includes(marker))
      return {
        width: bytes.readUInt16BE(offset + 5),
        height: bytes.readUInt16BE(offset + 3),
      };
    offset += length;
  }
  throw new Error('JPEG dimensions missing');
}

test('photos upload as two small JPEG variants while the student reviews the draft', async ({
  page,
}) => {
  await mockCommunication(page);
  await page.route('**/api/auth/me', (route) =>
    route.fulfill({
      json: {
        id: 'synthetic-student',
        name: 'Synthetic Student',
        email: 'synthetic@upc.edu.pe',
      },
    }),
  );
  const uploads: { full: Buffer; thumb: Buffer }[] = [];
  await page.route('**/api/images', async (route) => {
    const form = await new Request('http://synthetic.invalid', {
      method: 'POST',
      body: route.request().postDataBuffer()!,
      headers: { 'Content-Type': route.request().headers()['content-type']! },
    }).formData();
    const full = form.get('file') as File;
    const thumb = form.get('thumb') as File;
    expect(full.type).toBe('image/jpeg');
    expect(thumb.type).toBe('image/jpeg');
    uploads.push({
      full: Buffer.from(await full.arrayBuffer()),
      thumb: Buffer.from(await thumb.arrayBuffer()),
    });
    await route.fulfill({ json: { id: 'synthetic-image', url: '/api/images/synthetic-image' } });
  });
  let publications = 0;
  await page.route('**/api/listings', (route) => {
    publications++;
    return route.fulfill({ status: 500 });
  });
  await page.goto('/publicar');
  await page.getByLabel('Título', { exact: true }).fill('Foto sintética');
  await page.getByLabel('Categoría', { exact: true }).selectOption({ label: 'Libros' });
  await page.getByLabel('Precio en soles', { exact: true }).fill('10');
  await page.getByLabel('Condición', { exact: true }).selectOption({ label: 'Usado' });
  await page.getByLabel('Campus de entrega', { exact: true }).selectOption({ label: 'Villa' });
  await page
    .getByLabel('Descripción', { exact: true })
    .fill('Prueba local con una imagen creada en canvas.');
  await page.getByRole('button', { name: 'Continuar', exact: true }).click();
  const source = Buffer.from(
    await page.evaluate(() => {
      const canvas = document.createElement('canvas');
      canvas.width = 3000;
      canvas.height = 2000;
      const context = canvas.getContext('2d')!;
      context.fillStyle = '#a6192e';
      context.fillRect(0, 0, 3000, 2000);
      return canvas.toDataURL('image/png').split(',')[1]!;
    }),
    'base64',
  );
  await page
    .locator('input[type=file]')
    .setInputFiles({ name: 'synthetic.png', mimeType: 'image/png', buffer: source });
  await expect.poll(() => uploads.length).toBe(1);
  expect(jpegSize(uploads[0]!.full)).toEqual({ width: 1600, height: 1067 });
  expect(jpegSize(uploads[0]!.thumb)).toEqual({ width: 480, height: 320 });
  expect(uploads[0]!.thumb.length).toBeLessThan(30_000);
  expect(publications).toBe(0);
  await expect(page.locator('.seller-photo img')).toHaveAttribute('src', /^blob:/);
  await page.getByRole('button', { name: 'Previsualizar', exact: true }).click();
  await expect(page).toHaveURL(/\/publicar\/previsualizacion$/);
  expect(uploads).toHaveLength(1);
});

test('a dialog that must stay open survives Escape however many times it is pressed', async ({
  page,
}) => {
  await mockCommunication(page);
  await page.route('**/api/auth/me', (route) =>
    route.fulfill({
      json: {
        id: 'synthetic-student',
        name: 'Synthetic Student',
        email: 'synthetic@upc.edu.pe',
        terms_accepted: false,
      },
    }),
  );
  let answer!: () => void;
  const answered = new Promise<void>((resolve) => {
    answer = resolve;
  });
  await page.route('**/api/me/terms', async (route) => {
    await answered;
    await route.fulfill({ status: 204 });
  });
  // A session that has not accepted the current terms opens with them on screen.
  await page.goto('/publicar');
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Acepto los términos', exact: true }).click();
  for (let presses = 0; presses < 4; presses++) {
    await page.keyboard.press('Escape');
    await page.waitForTimeout(50);
    await expect(dialog).toBeVisible();
    // Reopening it again must also keep it modal, not leave a plain box over the page.
    expect(await dialog.evaluate((element) => element.matches(':modal'))).toBe(true);
  }
  answer();
  await expect(dialog).toBeHidden();
});

test('the small button keeps its size because controls outrank the reset', async ({ page }) => {
  await page.goto('/acceso/iniciar-sesion');
  await expect(page.getByRole('button', { name: 'Iniciar sesión', exact: true })).toBeVisible();
  const style = await page.evaluate(() => {
    const button = document.createElement('button');
    button.className = 'p-button p-button-sm';
    document.body.append(button);
    const { fontSize, fontWeight } = getComputedStyle(button);
    button.remove();
    return { fontSize, fontWeight };
  });
  expect(style).toEqual({ fontSize: '14px', fontWeight: '500' });
});

test('a tab left behind by a deploy loads the new version of the page it asked for', async ({
  page,
}) => {
  let refused = 0;
  await page.route(
    /\/(?:assets\/TermsView-[^/]+\.js|src\/views\/TermsView\.vue)(?:\?.*)?$/,
    (route) => (refused++ ? route.continue() : route.abort()),
  );
  await page.goto('/ayuda');
  await page.locator('a[href="/terminos"]').first().click();
  await expect(page).toHaveURL(/\/terminos$/);
  await expect(page.locator('#page-title')).toBeVisible();
  expect(refused).toBeGreaterThan(1);
  expect(await page.evaluate(() => sessionStorage.getItem('upcx-reloaded-for'))).toBeNull();
});

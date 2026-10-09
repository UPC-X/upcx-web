import { expect, test } from '@playwright/test';
const deal = {
  id: 'deal',
  conversation_id: 'chat',
  price: 18,
  campus: 'Villa',
  meeting_point: 'Biblioteca',
  meeting_at: '2099-01-01T10:00:00Z',
  buyer_accepted: true,
  seller_accepted: true,
  buyer_confirmed: false,
  seller_confirmed: false,
  status: 'agreed',
};
const detail = {
  id: 'chat',
  listing_id: 'listing',
  buyer_id: 'buyer',
  seller_id: 'seller',
  buyer_name: 'Bruno',
  seller_name: 'Ana',
  title: 'Libro',
  price: 20,
  campus: 'Villa',
  listing_status: 'reserved',
  messages: [],
  reviews: [],
  deal,
  created_at: '2026-10-08T12:00:00Z',
  last_activity_at: '2026-10-08T12:00:00Z',
};
const review = {
  id: 'review',
  deal_id: 'deal',
  reviewer_id: 'buyer',
  rating: 5,
  comment: 'Excelente experiencia.',
  created_at: detail.created_at,
};
const complete = {
  ...detail,
  listing_status: 'sold',
  deal: { ...deal, status: 'completed', buyer_confirmed: true, seller_confirmed: true },
};
test.beforeEach(async ({ page }) => {
  await page.route('**/api/conversations?*', (route) => route.fulfill({ json: [detail] }));
  await page.route('**/api/auth/me', (route) =>
    route.fulfill({ json: { id: 'buyer', name: 'Bruno', email: 'b@upc.edu.pe' } }),
  );
  await page.route('**/api/conversations/chat', (route) => route.fulfill({ json: detail }));
  await page.route('**/api/listings/listing', (route) =>
    route.fulfill({ status: 404, json: { message: 'Not found' } }),
  );
  await page.route('**/api/students/seller?*', (route) =>
    route.fulfill({
      json: {
        id: 'seller',
        name: 'Ana',
        rating: 5,
        review_count: 1,
        reviews: [{ ...review, reviewer_name: 'Bruno' }],
      },
    }),
  );
});
test('W13 confirm dialog, duplicate guard, one-party pending, polling and review persistence', async ({
  page,
}) => {
  let current: object = detail,
    confirms = 0,
    reviews = 0;
  await page.route('**/api/conversations/chat', (route) => route.fulfill({ json: current }));
  await page.route('**/api/conversations/chat/deal/confirm', async (route) => {
    confirms++;
    expect(route.request().headers()['x-upcx-client']).toBe('web');
    expect(route.request().postData()).toBeNull();
    await new Promise((done) => setTimeout(done, 300));
    current = { ...detail, deal: { ...deal, buyer_confirmed: true } };
    await route.fulfill({ json: current });
  });
  await page.route('**/api/conversations/chat/reviews', async (route) => {
    reviews++;
    expect(route.request().postDataJSON()).toEqual({ rating: 5, comment: review.comment });
    await new Promise((done) => setTimeout(done, 300));
    current = { ...complete, reviews: [review] };
    await route.fulfill({ json: current });
  });
  await page.goto('/conversaciones/chat');
  await page.getByRole('link', { name: 'Gestionar entrega', exact: true }).click();
  await page.getByRole('button', { name: 'Confirmar entrega', exact: true }).click();
  expect(confirms).toBe(0);
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Seguir revisando', exact: true })
    .click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(confirms).toBe(0);
  await page.getByRole('button', { name: 'Confirmar entrega', exact: true }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Confirmar entrega', exact: true })
    .click();
  await expect(
    page.getByRole('dialog').getByRole('button', { name: 'Confirmar entrega', exact: true }),
  ).toBeDisabled();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByText('Esperando la confirmación de Ana.', { exact: true })).toBeVisible();
  expect(confirms).toBe(1);
  await expect(page.getByRole('button', { name: 'Confirmar entrega', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Enviar reseña', exact: true })).toHaveCount(0);
  await page.reload();
  await expect(page.getByText('Esperando la confirmación de Ana.', { exact: true })).toBeVisible();
  current = complete;
  await expect(page.getByText('Entrega confirmada por ambos', { exact: true })).toBeVisible({
    timeout: 12000,
  });
  await page.getByRole('button', { name: 'Enviar reseña', exact: true }).click();
  await expect(page.getByText('Selecciona entre 1 y 5 estrellas.', { exact: true })).toBeVisible();
  await expect(
    page.getByText('Escribe un comentario de entre 1 y 1000 caracteres.', { exact: true }),
  ).toBeVisible();
  expect(reviews).toBe(0);
  await page.getByRole('radio', { name: '5 estrellas', exact: true }).check();
  await page.getByLabel('Comentario', { exact: true }).fill(' ' + review.comment + ' ');
  await page.getByRole('button', { name: 'Enviar reseña', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Enviar reseña', exact: true })).toBeDisabled();
  await expect(page.getByText('Tu reseña fue enviada', { exact: true })).toBeVisible();
  expect(reviews).toBe(1);
  await page.reload();
  await expect(
    page.getByText('Ya publicaste tu reseña para esta entrega.', { exact: true }),
  ).toBeVisible();
  await expect(page.locator('.closeout-panel > .closeout-review')).toContainText(review.comment);
  await expect(page.getByRole('button', { name: 'Enviar reseña', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'English', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Your experience helps the community.',
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
for (const state of ['proposed', 'cancelled'])
  test('W13 inactive ' + state, async ({ page }) => {
    await page.route('**/api/conversations/chat', (route) =>
      route.fulfill({
        json: { ...detail, listing_status: 'available', deal: { ...deal, status: state } },
      }),
    );
    await page.goto('/conversaciones/chat/cierre');
    await expect(
      page.getByText(
        state === 'proposed'
          ? 'Primero ambos deben aceptar el encuentro.'
          : 'Este acuerdo se canceló. El chat y las evidencias existentes se conservan; no permite confirmar entregas ni publicar reseñas.',
        { exact: true },
      ),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Confirmar entrega', exact: true })).toHaveCount(
      0,
    );
    await expect(page.getByRole('button', { name: 'Enviar reseña', exact: true })).toHaveCount(0);
  });
test('W13 review failure retains draft; duplicate conflict refreshes and disables form', async ({
  page,
}) => {
  let current: object = complete,
    posts = 0;
  await page.route('**/api/conversations/chat', (route) => route.fulfill({ json: current }));
  await page.route('**/api/conversations/chat/reviews', (route) => {
    posts++;
    if (posts === 1) return route.fulfill({ status: 400, json: { message: 'Invalid' } });
    current = { ...complete, reviews: [review] };
    return route.fulfill({ status: 409, json: { message: 'Duplicate' } });
  });
  await page.goto('/conversaciones/chat/cierre');
  await page.getByRole('radio', { name: '4 estrellas', exact: true }).check();
  await page.getByLabel('Comentario', { exact: true }).fill('Buen trato.');
  await page.getByRole('button', { name: 'Enviar reseña', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Revisa los datos');
  await expect(page.getByLabel('Comentario', { exact: true })).toHaveValue('Buen trato.');
  await expect(page.getByText('Tu reseña fue enviada', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Enviar reseña', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('El estado cambió');
  await expect(
    page.getByText('Ya publicaste tu reseña para esta entrega.', { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Enviar reseña', exact: true })).toHaveCount(0);
});
for (const status of [400, 401, 403, 404, 409])
  test('W13 confirmation error ' + status, async ({ page }) => {
    let current: object = detail;
    await page.route('**/api/conversations/chat', (route) => route.fulfill({ json: current }));
    await page.route('**/api/conversations/chat/deal/confirm', (route) => {
      if (status === 409) current = { ...detail, deal: { ...deal, status: 'cancelled' } };
      return route.fulfill({ status, json: { message: 'Rejected' } });
    });
    await page.goto('/conversaciones/chat/cierre');
    await page.getByRole('button', { name: 'Confirmar entrega', exact: true }).click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Confirmar entrega', exact: true })
      .click();
    if (status === 401) await expect(page).toHaveURL(new RegExp('acceso/iniciar-sesion'));
    else {
      await expect(page.getByRole('alert').first()).toContainText(
        {
          400: 'Revisa los datos',
          403: 'No tienes acceso',
          404: 'No se encontró',
          409: 'El estado cambió',
        }[status]!,
      );
      await expect(page.getByText('Entrega confirmada por ambos', { exact: true })).toHaveCount(0);
    }
  });
test('W13 profile reputation uses real totals and pagination, not review-array length', async ({
  page,
}) => {
  await page.route('**/api/students/buyer?*', (route) => {
    const offset = Number(new URL(route.request().url()).searchParams.get('offset'));
    return route.fulfill({
      json: {
        id: 'buyer',
        name: 'Bruno',
        rating: 4.75,
        review_count: 21,
        reviews: Array.from({ length: offset === 0 ? 20 : 1 }, (_, i) => ({
          ...review,
          id: String(offset + i),
          reviewer_name: 'Ana',
        })),
      },
    });
  });
  await page.goto('/perfil');
  await expect(page.locator('.closeout-rating-summary')).toContainText('21 reseñas');
  await expect(page.locator('.closeout-reputation .closeout-review')).toHaveCount(20);
  await page.getByRole('button', { name: 'Ver más reseñas', exact: true }).click();
  await expect(page.locator('.closeout-reputation .closeout-review')).toHaveCount(21);
  await expect(page.getByRole('button', { name: 'Ver más reseñas', exact: true })).toHaveCount(0);
});

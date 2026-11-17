import { mockCommunication } from './helpers/communication';
import { expect, test } from './fixtures';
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
  revision: 1,
  created_at: '2026-10-08T12:00:00Z',
  updated_at: '2026-10-08T12:00:00Z',
  holds_reservation: true,
  events: [],
  reviews: [] as object[],
};
const conversation = {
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
  continuous: false,
  messages: [],
  created_at: '2026-10-08T12:00:00Z',
  last_activity_at: '2026-10-08T12:00:00Z',
};
/** The detail as the API sends it, with current as the latest deal and earlier ones after it. */
const withDeal = (current: typeof deal, extra: object = {}, earlier: object[] = []) => ({
  ...conversation,
  deal: current,
  deal_history: [current, ...earlier],
  reviews: current.reviews,
  ...extra,
});
const detail = withDeal(deal);
const review = {
  id: 'review',
  deal_id: 'deal',
  reviewer_id: 'buyer',
  rating: 5,
  comment: 'Excelente experiencia.',
  created_at: conversation.created_at,
};
const delivered = { ...deal, status: 'completed', buyer_confirmed: true, seller_confirmed: true };
const complete = withDeal(delivered, { listing_status: 'sold' });
const reviewed = withDeal({ ...delivered, reviews: [review] }, { listing_status: 'sold' });
test.beforeEach(async ({ page }) => {
  await mockCommunication(page);
  await page.route('**/api/conversations?*', (route) => route.fulfill({ json: [detail] }));
  await page.route('**/api/auth/me', (route) =>
    route.fulfill({ json: { id: 'buyer', name: 'Bruno', email: 'b@upc.edu.pe' } }),
  );
  await page.route(/\/api\/conversations\/chat(?:\?.*)?$/, (route) =>
    route.fulfill({ json: detail }),
  );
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
  await page.route(/\/api\/conversations\/chat(?:\?.*)?$/, (route) =>
    route.fulfill({ json: current }),
  );
  await page.route('**/api/conversations/chat/deal/confirm', async (route) => {
    confirms++;
    expect(route.request().headers()['x-upcx-client']).toBe('web');
    expect(route.request().postDataJSON()).toEqual({ dealId: 'deal' });
    await new Promise((done) => setTimeout(done, 300));
    current = withDeal({ ...deal, buyer_confirmed: true });
    await route.fulfill({ json: current });
  });
  await page.route('**/api/conversations/chat/reviews', async (route) => {
    reviews++;
    expect(route.request().postDataJSON()).toEqual({
      dealId: 'deal',
      rating: 5,
      comment: review.comment,
    });
    await new Promise((done) => setTimeout(done, 300));
    current = reviewed;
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
  await expect(page.getByText('Opcional, hasta 1000 caracteres.', { exact: true })).toBeVisible();
  await expect(
    page.getByText('El comentario puede tener hasta 1000 caracteres.', { exact: true }),
  ).toHaveCount(0);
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
const inactive = {
  proposed: 'Primero ambos deben aceptar el trato.',
  cancelled:
    'Este acuerdo se canceló. El chat se conserva; no permite confirmar entregas ni publicar reseñas.',
  no_show:
    'Este acuerdo se cerró por inasistencia. El chat se conserva; no permite confirmar entregas ni publicar reseñas.',
};
for (const [state, text] of Object.entries(inactive))
  test('W13 inactive ' + state, async ({ page }) => {
    await page.route(/\/api\/conversations\/chat(?:\?.*)?$/, (route) =>
      route.fulfill({
        json: withDeal(
          { ...deal, status: state, holds_reservation: false },
          { listing_status: 'available' },
        ),
      }),
    );
    await page.goto('/conversaciones/chat/cierre');
    await expect(page.getByText(text, { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Confirmar entrega', exact: true })).toHaveCount(
      0,
    );
    await expect(page.getByRole('button', { name: 'Enviar reseña', exact: true })).toHaveCount(0);
  });
test('W13 a continuous offer closes a purchase without reserving the listing', async ({ page }) => {
  await page.route(/\/api\/conversations\/chat(?:\?.*)?$/, (route) =>
    route.fulfill({
      json: withDeal(
        { ...deal, holds_reservation: false },
        { listing_status: 'available', continuous: true },
      ),
    }),
  );
  await page.goto('/conversaciones/chat/cierre');
  await expect(page.getByRole('button', { name: 'Confirmar entrega', exact: true })).toBeVisible();
});
test('W13 review failure retains draft; duplicate conflict refreshes and disables form', async ({
  page,
}) => {
  let current: object = complete,
    posts = 0;
  await page.route(/\/api\/conversations\/chat(?:\?.*)?$/, (route) =>
    route.fulfill({ json: current }),
  );
  await page.route('**/api/conversations/chat/reviews', (route) => {
    posts++;
    if (posts === 1) return route.fulfill({ status: 400, json: { message: 'Invalid' } });
    current = reviewed;
    return route.fulfill({
      status: 409,
      json: { message: 'Duplicate', code: 'review.duplicate' },
    });
  });
  await page.goto('/conversaciones/chat/cierre');
  await page.getByRole('radio', { name: '4 estrellas', exact: true }).check();
  await page.getByLabel('Comentario', { exact: true }).fill('Buen trato.');
  await page.getByRole('button', { name: 'Enviar reseña', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Revisa los datos');
  await expect(page.getByLabel('Comentario', { exact: true })).toHaveValue('Buen trato.');
  await expect(page.getByText('Tu reseña fue enviada', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Enviar reseña', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText(
    'Ya habías publicado una reseña para esta entrega; no se registró otra.',
  );
  await expect(
    page.getByText('Ya publicaste tu reseña para esta entrega.', { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Enviar reseña', exact: true })).toHaveCount(0);
});
test('W13 reviews an earlier purchase of a continuous offer while a new one is coordinated', async ({
  page,
}) => {
  const old = { ...delivered, id: 'old', meeting_at: '2026-10-01T15:00:00Z' };
  const next = { ...deal, id: 'next', status: 'proposed', holds_reservation: false };
  const offer = { listing_status: 'available', continuous: true };
  let current: object = withDeal(next, offer, [old]),
    body: unknown;
  await page.route(/\/api\/conversations\/chat(?:\?.*)?$/, (route) =>
    route.fulfill({ json: current }),
  );
  await page.route('**/api/conversations/chat/reviews', async (route) => {
    body = route.request().postDataJSON();
    const stars = { ...review, id: 'stars', deal_id: 'old', rating: 4, comment: null };
    current = withDeal(next, offer, [{ ...old, reviews: [stars] }]);
    await route.fulfill({ json: current });
  });
  await page.goto('/conversaciones/chat/cierre?acuerdo=old');
  await expect(page.getByText(/Estás viendo el acuerdo del/)).toBeVisible();
  await expect(page.getByText('Entrega confirmada por ambos', { exact: true })).toBeVisible();
  await page.getByRole('radio', { name: '4 estrellas', exact: true }).check();
  await page.getByRole('button', { name: 'Enviar reseña', exact: true }).click();
  await expect(page.getByText('Tu reseña fue enviada', { exact: true })).toBeVisible();
  expect(body).toEqual({ dealId: 'old', rating: 4 });
  await expect(page.locator('.closeout-panel > .closeout-review')).toHaveCount(1);
  await expect(page.locator('.closeout-panel > .closeout-review .closeout-comment')).toHaveCount(0);
  await page.getByRole('link', { name: 'Ver el acuerdo actual', exact: true }).click();
  await expect(page).toHaveURL(/\/conversaciones\/chat\/cierre$/);
  await expect(
    page.getByText('Primero ambos deben aceptar el trato.', { exact: true }),
  ).toBeVisible();
});
test('W13 dates an earlier purchase without a meeting time by its agreement', async ({ page }) => {
  // A deal closed on the price alone has no meeting: the day both accepted it names it.
  const old = {
    ...delivered,
    id: 'old',
    meeting_point: null,
    meeting_at: null,
    agreed_at: '2026-10-02T15:00:00Z',
  };
  const next = { ...deal, id: 'next', status: 'proposed', holds_reservation: false };
  const offer = { listing_status: 'available', continuous: true };
  await page.route(/\/api\/conversations\/chat(?:\?.*)?$/, (route) =>
    route.fulfill({ json: withDeal(next, offer, [old]) }),
  );
  await page.goto('/conversaciones/chat/cierre?acuerdo=old');
  await expect(page.getByText(/Estás viendo el acuerdo del 2 de octubre de 2026/)).toBeVisible();
});
for (const status of [400, 401, 403, 404, 409])
  test('W13 confirmation error ' + status, async ({ page }) => {
    let current: object = detail;
    await page.route(/\/api\/conversations\/chat(?:\?.*)?$/, (route) =>
      route.fulfill({ json: current }),
    );
    await page.route('**/api/conversations/chat/deal/confirm', (route) => {
      if (status === 409) current = withDeal({ ...deal, status: 'cancelled' });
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
          comment: i % 2 ? null : review.comment,
        })),
      },
    });
  });
  await page.goto('/perfil');
  await expect(page.locator('.closeout-rating-summary')).toContainText('21 reseñas');
  await expect(page.locator('.closeout-reputation .closeout-review')).toHaveCount(20);
  await expect(page.locator('.closeout-reputation .closeout-comment')).toHaveCount(10);
  await page.getByRole('button', { name: 'Ver más reseñas', exact: true }).click();
  await expect(page.locator('.closeout-reputation .closeout-review')).toHaveCount(21);
  await expect(page.getByRole('button', { name: 'Ver más reseñas', exact: true })).toHaveCount(0);
});

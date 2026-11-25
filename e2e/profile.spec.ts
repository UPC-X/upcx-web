import { mockCommunication } from './helpers/communication';
import { expect, test } from './fixtures';

async function openAccountMenu(page: import('@playwright/test').Page) {
  await expect(page.locator('.profile-sidebar')).toBeVisible();
  const summary = page.locator('.profile-sidebar summary');
  if (
    (await summary.isVisible()) &&
    (await page.locator('.profile-sidebar details').getAttribute('open')) === null
  )
    await summary.click();
}

const student = { id: 'owner', name: 'Camila Prueba', email: 'camila@upc.edu.pe' };
const states = ['available', 'reserved', 'sold', 'withdrawn'];
const listings = Array.from({ length: 21 }, (_, i) => ({
  id: 'listing-' + i,
  seller_id: 'owner',
  seller_name: student.name,
  title: 'Aviso ' + i,
  description: 'Datos ficticios',
  price: 20,
  campus: 'Villa',
  category: 'Libros',
  condition: 'Usado',
  image_id: 'image',
  status: states[i % 4],
  created_at: '2026-10-08T12:00:00Z',
  reserved_deal_id: null,
}));
const reviews = Array.from({ length: 21 }, (_, i) => ({
  id: 'review-' + i,
  reviewer_name: 'Estudiante ' + i,
  rating: 5,
  comment: 'Reseña ficticia ' + i,
  created_at: '2026-10-08T12:00:00Z',
}));
function pagination(url: string, rows: unknown[]) {
  const query = new URL(url).searchParams;
  const offset = Number(query.get('offset') ?? 0),
    limit = Number(query.get('limit') ?? 100);
  return rows.slice(offset, offset + limit);
}
test.beforeEach(async ({ page }) => {
  await mockCommunication(page);
  await page.route('**/api/auth/me', (route) => route.fulfill({ json: student }));
  await page.route('**/api/students/owner?*', (route) =>
    route.fulfill({
      json: {
        ...student,
        rating: 4.75,
        review_count: 21,
        reviews: pagination(route.request().url(), reviews),
      },
    }),
  );
  await page.route('**/api/me/listings?*', (route) => {
    const status = new URL(route.request().url()).searchParams.get('status');
    const rows = listings.filter((row) => !status || row.status === status);
    return route.fulfill({
      json: pagination(route.request().url(), rows),
      headers: { 'X-Total-Count': String(rows.length) },
    });
  });
  await page.route('**/api/me/favorites?*', (route) =>
    route.fulfill({ json: pagination(route.request().url(), listings.slice(0, 3)) }),
  );
  await page.route('**/api/images/*', (route) =>
    route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" fill="#ecebe8"/></svg>',
    }),
  );
  await page.route('**/api/conversations?*', (route) => route.fulfill({ json: [] }));
});
test('W14 identity, account form, local language persistence and no mutations before saving', async ({
  page,
}) => {
  const mutations: string[] = [];
  page.on('request', (request) => {
    if (['PUT', 'PATCH', 'POST'].includes(request.method())) mutations.push(request.url());
  });
  await page.goto('/perfil');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tu espacio en UPC-X.');
  await expect(page.locator('.profile-identity')).toContainText(student.name);
  await expect(page.locator('.profile-identity')).toContainText(student.email);
  await expect(page.locator('.profile-verified')).toHaveText('Correo UPC verificado');
  await expect(page.getByText('Entregas completadas', { exact: true })).toHaveCount(0);
  await openAccountMenu(page);
  await page
    .getByRole('navigation', { name: 'Opciones de mi cuenta' })
    .getByRole('link', { name: 'Datos y preferencias', exact: true })
    .click();
  await expect(page.getByLabel('Nombre', { exact: true })).toHaveValue(student.name);
  await expect(page.getByLabel('Teléfono para cobros', { exact: true })).toHaveValue('');
  await expect(
    page.getByText('Tu correo institucional no se puede cambiar.', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Mejorar UPC-X con tu uso', exact: true }),
  ).toBeVisible();
  await page.getByLabel('Idioma en este navegador', { exact: true }).selectOption('en_US');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your space in UPC-X.');
  await expect(
    page.getByText(
      'This preference is stored in this browser. It is not synced with your account.',
      { exact: true },
    ),
  ).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Language in this browser', { exact: true })).toHaveValue('en_US');
  expect(mutations).toEqual([]);
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual(['upcx-locale']);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
test('W14 account form validates locally and saves only the real profile contract', async ({
  page,
}) => {
  const bodies: unknown[] = [];
  let rejectSave = false;
  await page.route('**/api/me/profile', (route) => {
    bodies.push(route.request().postDataJSON());
    if (rejectSave) return route.fulfill({ status: 500, json: { message: 'Error' } });
    return route.fulfill({
      json: {
        ...student,
        campus: 'Villa',
        career: 'Ingeniería de Sistemas',
        cycle: '6',
        language: 'es',
        payment_phone: '987654321',
      },
    });
  });
  await page.goto('/perfil?section=preferencias');
  await page.getByLabel('Teléfono para cobros', { exact: true }).fill('abc');
  await page.getByRole('button', { name: 'Guardar cambios', exact: true }).click();
  await expect(
    page.getByText('Usa exactamente 9 dígitos, sin espacios ni prefijos.', { exact: true }),
  ).toBeVisible();
  expect(bodies).toEqual([]);
  await page.getByLabel('Teléfono para cobros', { exact: true }).fill('987654321');
  await page.getByLabel('Campus', { exact: true }).selectOption('Villa');
  await page.getByLabel('Carrera', { exact: true }).fill('Ingeniería de Sistemas');
  await page.getByLabel('Ciclo', { exact: true }).fill('6');
  await page.getByRole('button', { name: 'Guardar cambios', exact: true }).click();
  await expect(page.getByText('Cambios guardados.', { exact: true })).toBeVisible();
  expect(bodies).toEqual([
    {
      name: student.name,
      campus: 'Villa',
      career: 'Ingeniería de Sistemas',
      cycle: '6',
      language: 'es',
      paymentPhone: '987654321',
    },
  ]);
  rejectSave = true;
  await page.getByRole('button', { name: 'Guardar cambios', exact: true }).click();
  await expect(
    page.getByText('No se pudieron guardar los cambios. Vuelve a intentarlo.', { exact: true }),
  ).toBeVisible();
});
test('W14 history separates completed purchases and sales and pages each role', async ({
  page,
}) => {
  const deals = (role: string) =>
    Array.from({ length: 21 }, (_, i) => ({
      deal_id: role + '-' + i,
      conversation_id: 'conversation-' + role + '-' + i,
      listing_id: 'listing-' + i,
      title: role + ' ' + i,
      price: 20,
      campus: 'Villa',
      meeting_at: '2026-10-08T12:00:00Z',
      counterpart_name: 'Contraparte',
      reviewed: role === 'buying' && i === 0,
    }));
  await page.route('**/api/me/history?*', (route) => {
    const role = new URL(route.request().url()).searchParams.get('role') ?? 'buying';
    return route.fulfill({ json: pagination(route.request().url(), deals(role)) });
  });
  await page.goto('/perfil?section=historial');
  await expect(page.getByRole('button', { name: 'Compras', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.locator('.profile-conversations li')).toHaveCount(20);
  await expect(page.getByText('Reseña enviada', { exact: true })).toBeVisible();
  // Each completed deal opens its own closeout, even when the chat has later deals.
  await expect(page.locator('.profile-conversations a').first()).toHaveAttribute(
    'href',
    '/conversaciones/conversation-buying-0/cierre?acuerdo=buying-0',
  );
  await page.getByRole('button', { name: 'Ver más', exact: true }).click();
  await expect(page.locator('.profile-conversations li')).toHaveCount(21);
  await page.getByRole('button', { name: 'Ventas', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Ventas', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.locator('.profile-conversations li')).toHaveCount(20);
  await expect(page.getByText('Reseña enviada', { exact: true })).toHaveCount(0);
});
test('W14 reputation shows completed sales and the rating distribution', async ({ page }) => {
  await page.route('**/api/students/owner?*', (route) =>
    route.fulfill({
      json: {
        ...student,
        rating: 4,
        review_count: 4,
        sales_count: 3,
        no_show_declarations: 1,
        rating_breakdown: { '1': 0, '2': 0, '3': 1, '4': 1, '5': 2 },
        completed_deals_count: 12,
        reviews: [],
      },
    }),
  );
  await page.goto('/perfil?section=reputacion');
  await expect(page.getByText('Ventas completadas: 3', { exact: true })).toBeVisible();
  await expect(
    page.getByText('Intercambios completados (compras y ventas): 12', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText('Opiniones positivas (4 o 5 estrellas): 75 %', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText('Inasistencias declaradas por sus contrapartes: 1', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Distribución de calificaciones', exact: true }),
  ).toBeVisible();
  await expect(page.locator('.closeout-breakdown li')).toHaveCount(5);
});
test('W14 own listing filters apply to all server rows and reset pagination', async ({ page }) => {
  const queries: URLSearchParams[] = [];
  await page.route('**/api/me/listings?*', (route) => {
    const query = new URL(route.request().url()).searchParams;
    queries.push(query);
    const rows = listings.filter(
      (row) => !query.get('status') || row.status === query.get('status'),
    );
    return route.fulfill({
      json: pagination(route.request().url(), rows),
      headers: { 'X-Total-Count': String(rows.length) },
    });
  });
  await page.goto('/perfil?section=publicaciones');
  await expect(page.locator('.profile-list .preview-card')).toHaveCount(20);
  for (const [label, status, count] of [
    ['Disponible', 'available', 6],
    ['Reservado', 'reserved', 5],
    ['Vendido', 'sold', 5],
    ['Retirado', 'withdrawn', 5],
  ] as const) {
    await page
      .getByRole('group', { name: 'Estado de mis publicaciones' })
      .getByRole('button', { name: label, exact: true })
      .click();
    await expect(page.locator('.profile-list .preview-card')).toHaveCount(count);
    expect(queries.at(-1)?.get('status')).toBe(status);
    expect(queries.at(-1)?.get('offset')).toBe('0');
    await expect(page.getByRole('button', { name: 'Ver más', exact: true })).toHaveCount(0);
  }
  await page.getByRole('button', { name: 'Todos', exact: true }).click();
  await expect(page.locator('.profile-list .preview-card')).toHaveCount(20);
  await page.getByRole('button', { name: 'Ver más', exact: true }).click();
  await expect(page.locator('.profile-list .preview-card')).toHaveCount(21);
  await expect(page.getByRole('link', { name: 'Aviso 20', exact: true })).toHaveAttribute(
    'href',
    '/mis-avisos/listing-20',
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('W14 next-page failure preserves rows and retries the failed offset', async ({ page }) => {
  let attempts = 0;
  await page.route('**/api/me/listings?*', (route) => {
    const offset = Number(new URL(route.request().url()).searchParams.get('offset'));
    if (offset === 20 && ++attempts === 1)
      return route.fulfill({ status: 500, json: { message: 'Offline' } });
    return route.fulfill({ json: pagination(route.request().url(), listings) });
  });
  await page.goto('/perfil?section=publicaciones');
  await page.getByRole('button', { name: 'Ver más', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('No se pudieron cargar');
  await expect(page.locator('.profile-list .preview-card')).toHaveCount(20);
  await page.getByRole('button', { name: 'Reintentar', exact: true }).click();
  await expect(page.locator('.profile-list .preview-card')).toHaveCount(21);
});
test('W14 favorites load from own endpoint and link to existing saved detail', async ({ page }) => {
  await page.goto('/perfil?section=guardados');
  await expect(page.locator('.profile-list .preview-card')).toHaveCount(3);
  await expect(page.getByRole('link', { name: 'Aviso 0', exact: true })).toHaveAttribute(
    'href',
    '/avisos/listing-0',
  );
  await expect(page.getByRole('link', { name: 'Abrir Guardados', exact: true })).toHaveAttribute(
    'href',
    '/guardados',
  );
});
test('W14 conversations paginate without inventing completed transaction states or totals', async ({
  page,
}) => {
  const rows = Array.from({ length: 21 }, (_, i) => ({
    id: 'chat-' + i,
    listing_id: 'listing-' + i,
    buyer_id: i % 2 ? 'buyer' : 'owner',
    buyer_name: i % 2 ? 'Bruno' : student.name,
    seller_name: i % 2 ? student.name : 'Ana',
    title: 'Conversación ' + i,
    created_at: '2026-10-08T12:00:00Z',
    last_activity_at: '2026-10-08T12:00:00Z',
  }));
  await page.route('**/api/conversations?*', (route) =>
    route.fulfill({ json: pagination(route.request().url(), rows) }),
  );
  await page.goto('/perfil?section=conversaciones');
  await expect(page.locator('.profile-conversations li')).toHaveCount(20);
  await expect(page.locator('.profile-conversations li').first()).toContainText('Ana');
  await expect(page.locator('.profile-conversations li').nth(1)).toContainText('Bruno');
  await expect(page.getByText(/No es un historial completo/)).toBeVisible();
  await page.getByRole('button', { name: 'Ver más', exact: true }).click();
  await expect(page.locator('.profile-conversations li')).toHaveCount(21);
  await expect(page.locator('.profile-conversations li').last().getByRole('link')).toHaveAttribute(
    'href',
    '/conversaciones/chat-20',
  );
});
test('W14 reputation reuses global rating and count with paginated reviews', async ({ page }) => {
  await page.goto('/perfil?section=reputacion');
  await expect(page.locator('.closeout-rating-summary')).toHaveText('4.75 de 5 · 21 reseñas');
  await expect(page.locator('.closeout-review')).toHaveCount(20);
  await page.getByRole('button', { name: 'Ver más reseñas', exact: true }).click();
  await expect(page.locator('.closeout-review')).toHaveCount(21);
  await expect(page.locator('.closeout-rating-summary')).toHaveText('4.75 de 5 · 21 reseñas');
});
for (const [section, pattern, empty] of [
  ['publicaciones', '**/api/me/listings?*', 'Todavía no tienes publicaciones.'],
  ['guardados', '**/api/me/favorites?*', 'Todavía no tienes avisos guardados.'],
  ['conversaciones', '**/api/conversations?*', 'Todavía no tienes conversaciones.'],
])
  test('W14 empty ' + section, async ({ page }) => {
    await page.route(pattern!, (route) => route.fulfill({ json: [] }));
    await page.goto('/perfil?section=' + section);
    await expect(page.getByText(empty!, { exact: true })).toBeVisible();
  });
test('W14 no ratings uses the shared empty reputation state', async ({ page }) => {
  await page.route('**/api/students/owner?*', (route) =>
    route.fulfill({ json: { ...student, rating: 0, review_count: 0, reviews: [] } }),
  );
  await page.goto('/perfil?section=reputacion');
  await expect(page.getByText('Todavía no ha recibido reseñas.', { exact: true })).toBeVisible();
  await expect(
    page.getByText('Opiniones positivas: aún no hay reseñas.', { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Ver más reseñas', exact: true })).toHaveCount(0);
});
for (const status of [401, 403])
  test('W14 private collection error ' + status, async ({ page }) => {
    await page.route('**/api/me/listings?*', (route) =>
      route.fulfill({ status, json: { message: 'Rejected' } }),
    );
    await page.goto('/perfil?section=publicaciones');
    if (status === 401) await expect(page).toHaveURL(/acceso\/iniciar-sesion/);
    else await expect(page.getByRole('alert')).toContainText('No tienes permiso');
    await expect(page.locator('.profile-list .preview-card')).toHaveCount(0);
  });
test('W14 logout cancel, server failure, duplicate guard, success and protected back navigation', async ({
  page,
}) => {
  let loggedIn = true,
    posts = 0;
  await page.route('**/api/auth/me', (route) =>
    route.fulfill(loggedIn ? { json: student } : { status: 401, json: { message: 'Expired' } }),
  );
  await page.route('**/api/auth/logout', async (route) => {
    posts++;
    expect(route.request().headers()['x-upcx-client']).toBe('web');
    if (posts === 1) return route.fulfill({ status: 503, json: { message: 'Offline' } });
    await new Promise((done) => setTimeout(done, 300));
    loggedIn = false;
    await route.fulfill({ json: { message: 'Signed out' } });
  });
  await page.goto('/perfil');
  const nav = page.getByRole('navigation', { name: 'Opciones de mi cuenta' });
  await openAccountMenu(page);
  await nav.getByRole('link', { name: 'Datos y preferencias', exact: true }).click();
  await openAccountMenu(page);
  await nav.getByRole('link', { name: 'Mi perfil', exact: true }).click();
  await openAccountMenu(page);
  await nav.getByRole('button', { name: 'Cerrar sesión', exact: true }).click();
  await expect(
    page.getByRole('dialog').getByRole('button', { name: 'Cerrar', exact: true }),
  ).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Volver', exact: true }).click();
  expect(posts).toBe(0);
  await expect(page.locator('.profile-identity')).toContainText(student.email);
  await nav.getByRole('button', { name: 'Cerrar sesión', exact: true }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Sí, cerrar sesión', exact: true })
    .click();
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText('No se pudo cerrar');
  await expect(page.locator('.profile-identity')).toContainText(student.email);
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Sí, cerrar sesión', exact: true })
    .click();
  await expect(
    page.getByRole('dialog').getByRole('button', { name: 'Sí, cerrar sesión', exact: true }),
  ).toBeDisabled();
  await expect(page).toHaveURL(/acceso\/iniciar-sesion/);
  expect(posts).toBe(2);
  await expect(page.getByText(student.email, { exact: true })).toHaveCount(0);
  await page.goBack();
  await expect(page).toHaveURL(/acceso\/iniciar-sesion/);
});
test('W14 the owner of a continuous offer cannot mark it sold, unlike a single item', async ({
  page,
}) => {
  await page.route('**/api/listings/*', (route) => {
    const id = new URL(route.request().url()).pathname.split('/').at(-1)!;
    const offer = {
      title: 'Tutoría ficticia',
      type: 'tutoring',
      category: 'Otros',
      condition: null,
      continuous: true,
    };
    return route.fulfill({
      json: { ...listings[0], id, status: 'available', ...(id === 'offer' ? offer : {}) },
    });
  });
  await page.goto('/mis-avisos/offer');
  await expect(page.getByRole('button', { name: 'Pausar', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Retirar aviso', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Marcar como vendido', exact: true })).toHaveCount(
    0,
  );
  await page.goto('/mis-avisos/listing-0');
  await expect(
    page.getByRole('button', { name: 'Marcar como vendido', exact: true }),
  ).toBeVisible();
});

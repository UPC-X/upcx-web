import { mockCommunication } from './helpers/communication';
import { expect, test } from './fixtures';
const summary = {
  id: 'chat',
  listing_id: 'listing',
  buyer_id: 'buyer',
  seller_name: 'Ana',
  buyer_name: 'Bruno',
  title: 'Libro',
  created_at: '2026-10-08T10:00:00Z',
  last_activity_at: '2026-10-08T10:00:00Z',
};
const base = {
  ...summary,
  seller_id: 'seller',
  campus: 'Villa',
  price: 20,
  listing_status: 'available',
  continuous: false,
  messages: [],
  deal: null,
  deal_history: [],
};
const step = (id: string, type: string, actor: string, reason: string | null = null) => ({
  id,
  deal_id: 'deal',
  actor_id: actor,
  type,
  reason,
  created_at: '2026-10-08T10:00:00Z',
});
const agreement = {
  id: 'deal',
  conversation_id: 'chat',
  price: 18,
  campus: 'Villa',
  meeting_point: 'Biblioteca',
  meeting_at: '2099-12-01T15:30:00Z',
  buyer_accepted: false,
  seller_accepted: true,
  buyer_confirmed: false,
  seller_confirmed: false,
  status: 'proposed',
  revision: 2,
  created_at: '2026-10-08T10:00:00Z',
  updated_at: '2026-10-08T10:00:00Z',
  holds_reservation: false,
  events: [step('e1', 'proposed', 'seller')],
  reviews: [],
};
/** The detail as the API sends it: deals newest first, the first one as the current deal. */
const withDeals = (deals: object[], extra: object = {}) => ({
  ...base,
  deal: deals[0] ?? null,
  deal_history: deals,
  ...extra,
});
test.beforeEach(async ({ page }) => {
  await mockCommunication(page);
  await page.route('**/api/auth/me', (route) =>
    route.fulfill({ json: { id: 'buyer', name: 'Bruno', email: 'b@upc.edu.pe' } }),
  );
  await page.route('**/api/conversations?*', (route) => route.fulfill({ json: [summary] }));
  await page.route('**/api/listings/listing', (route) =>
    route.fulfill({ status: 404, json: { message: 'Not found' } }),
  );
});

test('W11 chooses campus suggestions from meta and translates safety guidance', async ({
  page,
}) => {
  await page.route(/\/api\/conversations\/chat(?:\?.*)?$/, (route) =>
    route.fulfill({ json: base }),
  );
  await page.route('**/api/meta', (route) =>
    route.fulfill({
      json: {
        suggested_meeting_points: { Villa: ['Entrada principal'] },
        suggested_meeting_point_options: {
          Villa: [
            {
              value: 'Entrada principal',
              label:
                route.request().headers()['accept-language'] === 'en-US'
                  ? 'Main entrance'
                  : 'Entrada principal',
            },
          ],
        },
      },
    }),
  );
  await page.goto('/conversaciones/chat/acuerdo');
  // Place and time are optional; fixing them starts from the first suggestion of the campus.
  await expect(page.getByLabel('Punto de encuentro', { exact: true })).toHaveCount(0);
  await page.getByLabel('Fijar lugar y hora').check();
  await page
    .getByLabel('Punto sugerido por campus', { exact: true })
    .selectOption('Entrada principal');
  await expect(page.getByLabel('Punto de encuentro', { exact: true })).toHaveValue(
    'Entrada principal',
  );
  await expect(page.locator('.deal-card .preview-safety')).toContainText('Evita zonas aisladas');
  await page.getByRole('button', { name: 'English', exact: true }).click();
  await expect(
    page
      .getByLabel('Suggested point by campus', { exact: true })
      .getByRole('option', { name: 'Main entrance', exact: true }),
  ).toHaveCount(1);
  await expect(page.locator('.deal-card .preview-safety')).toContainText('Avoid isolated areas');
  await expect(page.getByLabel('Meeting point', { exact: true })).toHaveValue('Entrada principal');
});
test('W11 validates the proposal, accepts a free item, keeps the draft on 400 and shows the open deal after a 409', async ({
  page,
}) => {
  let detail: object = base,
    posts = 0;
  await page.route(/\/api\/conversations\/chat(?:\?.*)?$/, (route) =>
    route.fulfill({ json: detail }),
  );
  await page.route('**/api/conversations/chat/deal', async (route) => {
    posts++;
    const body = route.request().postDataJSON();
    expect(Object.keys(body).sort()).toEqual(['campus', 'meetingAt', 'meetingPoint', 'price']);
    expect(body.price).toBe(0);
    expect(route.request().headers()['x-upcx-client']).toBe('web');
    if (posts === 1) await route.fulfill({ status: 400, json: { message: 'Invalid' } });
    else {
      detail = withDeals([agreement]);
      await route.fulfill({
        status: 409,
        json: { message: 'Existing agreement', code: 'deal.exists' },
      });
    }
  });
  await page.goto('/conversaciones/chat/acuerdo');
  await page.getByLabel('Precio acordado en soles', { exact: true }).fill('-1');
  await page.getByLabel('Campus', { exact: true }).selectOption('Monterrico');
  await page.getByLabel('Fijar lugar y hora').check();
  await page.getByLabel('Punto de encuentro', { exact: true }).fill('');
  await page.getByLabel('Fecha', { exact: true }).fill('2000-01-01');
  await page.getByLabel('Hora', { exact: true }).fill('10:00');
  await page.getByRole('button', { name: 'Enviar propuesta', exact: true }).click();
  await expect(
    page.getByText('Ingresa un precio entre S/ 0.00 y S/ 99,999,999.99 con hasta dos decimales.', {
      exact: true,
    }),
  ).toBeVisible();
  await expect(page.getByText('Elige una fecha y hora futuras.', { exact: true })).toBeVisible();
  await expect(
    page.getByText('El campus debe coincidir con el aviso: Villa.', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText('Escribe un punto de encuentro de entre 1 y 200 caracteres.', { exact: true }),
  ).toBeVisible();
  expect(posts).toBe(0);
  await page.getByLabel('Precio acordado en soles', { exact: true }).fill('0');
  await page.getByLabel('Campus', { exact: true }).selectOption('Villa');
  await page.getByLabel('Punto de encuentro', { exact: true }).fill('Biblioteca');
  await page.getByLabel('Fecha', { exact: true }).fill('2099-12-01');
  await page.getByRole('button', { name: 'Enviar propuesta', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('revisa los datos');
  await expect(page.getByLabel('Punto de encuentro', { exact: true })).toHaveValue('Biblioteca');
  await page.getByRole('button', { name: 'Enviar propuesta', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText(
    'Esta conversación ya tiene un acuerdo abierto. Revisa el estado actualizado.',
  );
  await expect(page.getByText('Pendiente de tu respuesta', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Enviar propuesta', exact: true })).toHaveCount(0);
  expect(posts).toBe(2);
});
test('W11 accepts the shown revision once, cancels with a reason and proposes again in the same chat', async ({
  page,
}) => {
  const accepted = [...agreement.events, step('e2', 'accepted', 'buyer')];
  let detail: object = withDeals([agreement]),
    accepts = 0;
  const bodies: unknown[] = [];
  await page.route(/\/api\/conversations\/chat(?:\?.*)?$/, (route) =>
    route.fulfill({ json: detail }),
  );
  await page.route('**/api/conversations/chat/deal/accept', async (route) => {
    accepts++;
    bodies.push(route.request().postDataJSON());
    await new Promise((done) => setTimeout(done, 400));
    detail = withDeals(
      [
        {
          ...agreement,
          buyer_accepted: true,
          status: 'agreed',
          holds_reservation: true,
          events: accepted,
        },
      ],
      { listing_status: 'reserved' },
    );
    await route.fulfill({ json: detail });
  });
  const cancelled = {
    ...agreement,
    buyer_accepted: true,
    status: 'cancelled',
    events: [...accepted, step('e3', 'cancelled', 'buyer', 'No podré ir')],
  };
  await page.route('**/api/conversations/chat/deal/cancel', async (route) => {
    bodies.push(route.request().postDataJSON());
    detail = withDeals([cancelled]);
    await route.fulfill({ json: detail });
  });
  await page.route('**/api/conversations/chat/deal', async (route) => {
    const body = route.request().postDataJSON();
    bodies.push(body);
    const next = {
      ...agreement,
      id: 'next',
      buyer_accepted: true,
      seller_accepted: false,
      meeting_point: body.meetingPoint,
      meeting_at: body.meetingAt,
      revision: 1,
      events: [{ ...step('e4', 'proposed', 'buyer'), deal_id: 'next' }],
    };
    detail = withDeals([next, cancelled]);
    await route.fulfill({ json: detail });
  });
  await page.goto('/conversaciones/chat/acuerdo');
  const panel = page.getByRole('region', { name: 'COORDINACIÓN' });
  await expect(panel.getByText('Pendiente de tu respuesta', { exact: true })).toBeVisible();
  await expect(panel.getByText('Propuesto por Ana', { exact: true })).toBeVisible();
  const accept = panel.getByRole('button', { name: 'Aceptar propuesta', exact: true });
  await accept.click();
  await expect(accept).toBeDisabled();
  await expect(panel.getByText('Aceptado por ambos', { exact: true })).toBeVisible();
  expect(accepts).toBe(1);
  await page.reload();
  await expect(panel.getByText('El aviso está reservado.', { exact: true })).toBeVisible();
  await expect(panel.getByText('Aceptado por ti', { exact: true })).toBeVisible();
  const dialog = page.getByRole('dialog');
  await panel.getByRole('button', { name: 'Cancelar acuerdo', exact: true }).click();
  await dialog.getByRole('button', { name: 'Conservar acuerdo', exact: true }).click();
  await expect(panel.getByText('Aceptado por ambos', { exact: true })).toBeVisible();
  await expect(dialog).toHaveCount(0);
  await panel.getByRole('button', { name: 'Cancelar acuerdo', exact: true }).click();
  await dialog.getByLabel('Motivo (opcional)', { exact: true }).fill('No podré ir');
  await dialog.getByRole('button', { name: 'Cancelar acuerdo', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(panel.getByText('Acuerdo cancelado', { exact: true })).toBeVisible();
  await expect(panel.getByRole('heading', { name: 'Propón otro trato' })).toBeVisible();
  await expect(panel.getByRole('status')).toContainText('Cancelado por ti');
  await expect(panel.getByRole('status')).toContainText('No podré ir');
  await expect(panel.getByText(/Quedan 2 intentos/)).toBeVisible();
  const history = page.getByRole('region', { name: 'Acuerdos anteriores' });
  await expect(history.getByText('Cancelado', { exact: true })).toBeVisible();
  await expect(history.getByText('Cancelado por ti', { exact: true })).toBeVisible();
  // The next proposal starts from the terms of the cancelled one.
  await expect(panel.getByLabel('Precio acordado en soles', { exact: true })).toHaveValue('18');
  await panel.getByLabel('Fijar lugar y hora').check();
  await expect(panel.getByLabel('Punto de encuentro', { exact: true })).toHaveValue('Biblioteca');
  await panel.getByLabel('Punto de encuentro', { exact: true }).fill('Cafetería');
  await panel.getByLabel('Fecha', { exact: true }).fill('2099-12-02');
  await panel.getByLabel('Hora', { exact: true }).fill('11:00');
  await panel.getByRole('button', { name: 'Enviar propuesta', exact: true }).click();
  await expect(
    panel.getByText('Esperando la aceptación de la otra persona.', { exact: true }),
  ).toBeVisible();
  await expect(history.getByRole('article')).toHaveCount(1);
  expect(bodies).toEqual([
    { dealId: 'deal', revision: 2 },
    { dealId: 'deal', reason: 'No podré ir' },
    { price: 18, campus: 'Villa', meetingPoint: 'Cafetería', meetingAt: expect.any(String) },
  ]);
  await page.getByRole('button', { name: 'English', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Meet on campus.');
  await expect(
    page
      .getByRole('region', { name: 'Previous agreements' })
      .getByText('Cancelled', { exact: true }),
  ).toBeVisible();
});
test('W13 reports a no-show only after the waiting time of an unconfirmed agreed meeting', async ({
  page,
}) => {
  const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
  const agreed = {
    ...agreement,
    buyer_accepted: true,
    status: 'agreed',
    events: [...agreement.events, step('e2', 'accepted', 'buyer')],
  };
  const continuous = { continuous: true };
  let detail: object = withDeals([{ ...agreed, meeting_at: minutesAgo(5) }], continuous),
    reports = 0;
  await page.route(/\/api\/conversations\/chat(?:\?.*)?$/, (route) =>
    route.fulfill({ json: detail }),
  );
  await page.route('**/api/conversations/chat/deal/no-show', async (route) => {
    reports++;
    expect(route.request().postDataJSON()).toEqual({ dealId: 'deal' });
    detail = withDeals(
      [
        {
          ...agreed,
          status: 'no_show',
          events: [...agreed.events, step('e3', 'no_show_reported', 'buyer')],
        },
      ],
      continuous,
    );
    await route.fulfill({ json: detail });
  });
  await page.goto('/conversaciones/chat/acuerdo');
  const panel = page.getByRole('region', { name: 'COORDINACIÓN' });
  await expect(
    panel.getByText('Oferta continua: este acuerdo no reserva el aviso.', { exact: true }),
  ).toBeVisible();
  await expect(panel.getByText(/podrás declarar la inasistencia desde el/)).toBeVisible();
  await expect(
    panel.getByRole('button', { name: 'Declarar inasistencia', exact: true }),
  ).toHaveCount(0);
  detail = withDeals([{ ...agreed, meeting_at: minutesAgo(20) }], continuous);
  await page.reload();
  await panel.getByRole('button', { name: 'Declarar inasistencia', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Declaras que Ana no llegó al encuentro.');
  await dialog.getByRole('button', { name: 'Declarar inasistencia', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(panel.getByText('Inasistencia declarada', { exact: true })).toBeVisible();
  await expect(panel.getByRole('status')).toHaveText('Inasistencia declarada por ti');
  await expect(panel.getByRole('heading', { name: 'Propón otro trato' })).toBeVisible();
  await expect(
    page.getByRole('region', { name: 'Acuerdos anteriores' }).getByText('No se concretó', {
      exact: true,
    }),
  ).toBeVisible();
  expect(reports).toBe(1);
});
test('W11 refuses terms the screen did not show and reschedules the named deal', async ({
  page,
}) => {
  let detail: object = withDeals([agreement]);
  const bodies: unknown[] = [];
  await page.route(/\/api\/conversations\/chat(?:\?.*)?$/, (route) =>
    route.fulfill({ json: detail }),
  );
  await page.route('**/api/conversations/chat/deal/accept', async (route) => {
    bodies.push(route.request().postDataJSON());
    detail = withDeals([
      {
        ...agreement,
        revision: 3,
        meeting_point: 'Cafetería',
        events: [...agreement.events, step('e2', 'revised', 'seller')],
      },
    ]);
    await route.fulfill({ status: 409, json: { message: 'Changed', code: 'deal.terms_changed' } });
  });
  await page.route('**/api/conversations/chat/deal', async (route) => {
    expect(route.request().method()).toBe('PUT');
    const body = route.request().postDataJSON();
    bodies.push(body);
    detail = withDeals([
      {
        ...agreement,
        revision: 4,
        meeting_point: body.meetingPoint,
        buyer_accepted: true,
        seller_accepted: false,
        events: [
          ...agreement.events,
          step('e2', 'revised', 'seller'),
          step('e3', 'revised', 'buyer'),
        ],
      },
    ]);
    await route.fulfill({ json: detail });
  });
  await page.goto('/conversaciones/chat/acuerdo');
  const panel = page.getByRole('region', { name: 'COORDINACIÓN' });
  await panel.getByRole('button', { name: 'Aceptar propuesta', exact: true }).click();
  await expect(panel.getByRole('alert')).toHaveText(
    'Las condiciones cambiaron. Revisa la nueva propuesta antes de aceptarla.',
  );
  await expect(panel.getByText('Cafetería', { exact: true })).toBeVisible();
  await expect(panel.getByText('Reprogramado por Ana', { exact: true })).toBeVisible();
  await panel.getByRole('button', { name: 'Reprogramar', exact: true }).click();
  await expect(panel.getByRole('heading', { name: 'Cambia el lugar o el horario' })).toBeVisible();
  await expect(panel.getByLabel('Punto de encuentro', { exact: true })).toHaveValue('Cafetería');
  await panel.getByLabel('Punto de encuentro', { exact: true }).fill('Biblioteca central');
  await panel.getByRole('button', { name: 'Guardar cambios', exact: true }).click();
  await expect(panel.getByText('Biblioteca central', { exact: true })).toBeVisible();
  await expect(panel.getByText('Reprogramado por ti', { exact: true })).toBeVisible();
  expect(bodies).toEqual([
    { dealId: 'deal', revision: 2 },
    {
      dealId: 'deal',
      price: 18,
      campus: 'Villa',
      meetingPoint: 'Biblioteca central',
      meetingAt: expect.any(String),
    },
  ]);
});
test('W11 stops proposals after three deals fell through and keeps them in the history', async ({
  page,
}) => {
  const closed = (id: string, type: 'cancelled' | 'no_show_reported') => ({
    ...agreement,
    id,
    status: type === 'cancelled' ? 'cancelled' : 'no_show',
    events: [{ ...step(id + '-closed', type, 'seller'), deal_id: id }],
  });
  await page.route(/\/api\/conversations\/chat(?:\?.*)?$/, (route) =>
    route.fulfill({
      json: withDeals([
        closed('c', 'cancelled'),
        closed('b', 'no_show_reported'),
        closed('a', 'cancelled'),
      ]),
    }),
  );
  await page.goto('/conversaciones/chat/acuerdo');
  const panel = page.getByRole('region', { name: 'COORDINACIÓN' });
  await expect(
    panel.getByText(
      'Esta conversación alcanzó el límite de tratos que no se concretaron y ya no admite propuestas.',
      { exact: true },
    ),
  ).toBeVisible();
  await expect(panel.getByRole('status')).toHaveText('Cancelado por Ana');
  await expect(panel.getByRole('button', { name: 'Enviar propuesta', exact: true })).toHaveCount(0);
  const history = page.getByRole('region', { name: 'Acuerdos anteriores' });
  await expect(history.getByRole('article')).toHaveCount(3);
  await expect(history.getByText('No se concretó', { exact: true })).toBeVisible();
  // Receipts now travel as chat photos: the history has no evidence page to open.
  await expect(history.getByRole('link', { name: 'Ver evidencias', exact: true })).toHaveCount(0);
});

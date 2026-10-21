import { expect, test } from '@playwright/test';
import { mockCommunication } from './helpers/communication';

const buyer = { id: 'buyer', name: 'Comprador ficticio', email: 'buyer@upc.edu.pe' };
const listing = {
  id: 'listing',
  seller_id: 'seller',
  seller_name: 'Vendedor ficticio',
  title: 'Libro sintético',
  description: 'Descripción de prueba',
  price: 10,
  campus: 'Villa',
  category: 'Libros',
  condition: 'Usado',
  type: 'product',
  continuous: false,
  image_id: 'image',
  status: 'available',
  created_at: '2026-10-21T12:00:00Z',
  reserved_deal_id: null,
  is_favorite: false,
};

test('a student reports someone else listing and the owner sees the review flag', async ({
  page,
}) => {
  await mockCommunication(page);
  await page.route('**/api/auth/me', (route) => route.fulfill({ json: buyer }));
  await page.route('**/api/listings/listing', (route) => route.fulfill({ json: listing }));
  await page.route('**/api/students/seller?*', (route) =>
    route.fulfill({
      json: { id: 'seller', name: 'Vendedor ficticio', rating: 0, review_count: 0, reviews: [] },
    }),
  );
  await page.route('**/api/images/*', (route) => route.fulfill({ status: 204 }));
  await page.route('**/api/listings/listing/reports', (route) =>
    route.fulfill({ json: { id: 'report-1', status: 'open' } }),
  );
  await page.goto('/avisos/listing');
  await page.getByRole('button', { name: 'Reportar aviso', exact: true }).click();
  await page.getByLabel('Motivo', { exact: true }).selectOption('misleading');
  await page.getByLabel('Detalle (opcional)', { exact: true }).fill('Descripción inconsistente');
  await page.getByRole('button', { name: 'Enviar reporte', exact: true }).click();
  await expect(page.getByText('report-1', { exact: false })).toBeVisible();

  await page.route('**/api/auth/me', (route) =>
    route.fulfill({
      json: { id: 'seller', name: 'Vendedor ficticio', email: 'seller@upc.edu.pe' },
    }),
  );
  await page.route('**/api/listings/listing', (route) =>
    route.fulfill({ json: { ...listing, under_review: true } }),
  );
  await page.goto('/mis-avisos/listing');
  await expect(
    page.getByText('Este aviso está en revisión. Sigue visible y disponible.'),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Reportar aviso', exact: true })).toHaveCount(0);
});

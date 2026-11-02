import { randomUUID } from 'node:crypto';
import { expect, type Page } from '@playwright/test';
import { TERMS_VERSION } from '../../src/features/auth/terms';
const mailpitBase = (process.env.MAILPIT_URL ?? 'http://localhost:8025').replace(/\/$/, '');
export const webOrigin = process.env.UPCX_PACKAGED_WEB_ORIGIN || 'http://127.0.0.1:4200';
export async function loginLocalAccount(page: Page, name: string) {
  const email = 'web-e2e-' + randomUUID() + '@upc.edu.pe',
    password = 'Local-test-' + randomUUID();
  const headers = { 'X-UPCX-Client': 'web', Origin: webOrigin };
  const response = await page.request.post('/api/auth/register', {
    headers,
    data: { name, email, password, termsVersion: TERMS_VERSION },
  });
  expect(response.ok()).toBe(true);
  const { challengeId } = await response.json();
  let code = '';
  for (let attempt = 0; attempt < 20; attempt++) {
    const inbox = await page.request.get(mailpitBase + '/api/v1/messages');
    const mail = await inbox.json();
    const message = mail.messages.find((item: { To: { Address: string }[] }) =>
      item.To.some((recipient) => recipient.Address === email),
    );
    code = message?.Snippet.match(/\b[0-9]{6}\b/)?.[0] ?? '';
    if (code) break;
    await new Promise((done) => setTimeout(done, 250));
  }
  expect(code).toMatch(/^[0-9]{6}$/);
  const verification = await page.request.post('/api/auth/verify', {
    headers,
    data: { challengeId, code },
  });
  expect(verification.ok()).toBe(true);
  await page.goto('/acceso/iniciar-sesion');
  await page.getByLabel('Correo institucional', { exact: true }).fill(email);
  await page.getByLabel('Contraseña', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click();
  await expect(page).toHaveURL(/\/inicio$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Encuentra tu próxima oportunidad.',
  );
}

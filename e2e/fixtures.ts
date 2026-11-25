import { test as base, expect } from '@playwright/test';
/** Mocked screens probe a synthetic liveness endpoint; opt-in live tests use the real local API. */
export const test = base.extend({
  page: async ({ page }, use, testInfo) => {
    if (process.env.UPCX_LIVE_API !== '1') {
      await page.route('**/actuator/health/liveness', (route) =>
        route.fulfill({ json: { status: 'UP' } }),
      );
    }
    // A mocked session is unknown to the API: asking it about measurement would answer 401 and sign the
    // screen out, also when the whole suite runs against the packaged app. Without consent nothing is
    // measured; a test can register its own route, which takes precedence.
    if (!testInfo.file.endsWith('-live.spec.ts')) {
      await page.route('**/api/me/analytics**', (route) =>
        route.request().method() === 'POST'
          ? route.fulfill({ json: { accepted: 0 } })
          : route.fulfill({
              json: {
                consent: false,
                version: '2026-11',
                current_version: '2026-11',
                experiments: {},
              },
            }),
      );
    }
    await use(page);
  },
});
export { expect };

export type { Page } from '@playwright/test';

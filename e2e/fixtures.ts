import { test as base, expect } from '@playwright/test';
/** Mocked screens probe a synthetic liveness endpoint; opt-in live tests use the real local API. */
export const test = base.extend({
  page: async ({ page }, use) => {
    if (process.env.UPCX_LIVE_API !== '1') {
      await page.route('**/actuator/health/liveness', (route) =>
        route.fulfill({ json: { status: 'UP' } }),
      );
    }
    await use(page);
  },
});
export { expect };

export type { Page } from '@playwright/test';

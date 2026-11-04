import { defineConfig } from '@playwright/test';

const packagedOrigin = process.env.UPCX_PACKAGED_WEB_ORIGIN;
const productionPreview = process.env.UPCX_E2E_PRODUCTION === '1';
const previewOrigin = productionPreview ? 'http://127.0.0.1:4201' : 'http://127.0.0.1:4200';
if (packagedOrigin && !/^http:\/\/127\.0\.0\.1:\d+$/.test(packagedOrigin)) {
  throw new Error('Packaged E2E tests require an explicit local HTTP origin.');
}

export default defineConfig({
  testDir: './e2e',
  // Development preview routes must remain absent from the deployable bundle.
  testIgnore: packagedOrigin || productionPreview ? '**/preview.spec.ts' : undefined,
  timeout: 30_000,
  workers: process.env.CI ? 1 : undefined,
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL: packagedOrigin || previewOrigin,
    headless: true,
    channel: process.env.E2E_BROWSER_CHANNEL || undefined,
    screenshot: 'only-on-failure',
  },
  webServer: packagedOrigin
    ? undefined
    : {
        command: productionPreview ? 'npm run preview -- --port 4201' : 'npm run dev',
        url: previewOrigin,
        reuseExistingServer: !process.env.CI,
      },
  reporter: 'list',
  projects: [
    { name: 'desktop', use: { viewport: { width: 1440, height: 1000 } } },
    {
      name: 'mobile',
      use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
    },
  ],
});

import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './e2e',
  timeout: 120000,
  workers: 1,
  use: {
    baseURL: process.env['WEB_URL'] || 'http://127.0.0.1:4200',
    headless: true,
    launchOptions: { executablePath: process.env['CHROME_PATH'] || undefined },
    screenshot: 'only-on-failure',
  },
  reporter: 'list',
});

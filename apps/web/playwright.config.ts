import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  testMatch: '*.e2e.ts',
  timeout: 90_000, // the test waits for real checks to fail and recover
  use: { baseURL: 'http://localhost:5174', trace: 'retain-on-failure' },
  // Uses the running app, or starts it.
  webServer: {
    command: 'npm run dev --prefix ../..',
    url: 'http://localhost:5174/api/health',
    reuseExistingServer: true,
    timeout: 180_000,
  },
});

import { existsSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

if (existsSync('../../.env')) process.loadEnvFile('../../.env');

export default defineConfig({
  test: {
    include: ['src/**/*.spec.ts'],
    globalSetup: 'test/global-setup.ts',
    // Tests use their own database, so they never touch your data.
    env: { DATABASE_URL: process.env.TEST_DATABASE_URL ?? '', WEB_ORIGIN: 'http://localhost:5174' },
  },
});

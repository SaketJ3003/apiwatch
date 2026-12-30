import { existsSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

if (existsSync('../../.env')) process.loadEnvFile('../../.env');

export default defineConfig({
  test: {
    include: ['src/**/*.spec.ts'],
    // Password hashing is slow on purpose, and slower still on a busy computer.
    testTimeout: 30_000,
    hookTimeout: 60_000,
    globalSetup: 'test/global-setup.ts',
    // Tests use their own database and Redis number, so they never touch your data.
    env: {
      DATABASE_URL: process.env.TEST_DATABASE_URL ?? '',
      REDIS_URL: process.env.REDIS_URL?.replace(/\/0$/, '/1') ?? '',
      WEB_ORIGIN: 'http://localhost:5174',
      ALLOWED_PRIVATE_HOSTS: '',
      SMTP_URL: 'smtp://localhost:1',
      MAIL_FROM: 'alerts@example.com',
    },
  },
});

import { execSync } from 'node:child_process';

// Creates the test database if needed and brings its tables up to date.
export default function setup(): void {
  execSync('npx prisma migrate deploy', { stdio: 'pipe', env: { ...process.env, DATABASE_URL: process.env.TEST_DATABASE_URL } });
}

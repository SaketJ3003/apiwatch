import { execSync } from 'node:child_process';
import { Queue } from 'bullmq';

// Creates the test database if needed, brings its tables up to date and empties the test queue.
export default async function setup(): Promise<void> {
  execSync('npx prisma migrate deploy', { stdio: 'pipe', env: { ...process.env, DATABASE_URL: process.env.TEST_DATABASE_URL } });

  const queue = new Queue('checks', { connection: { url: process.env.REDIS_URL?.replace(/\/0$/, '/1') } });
  await queue.obliterate({ force: true });
  await queue.close();
}

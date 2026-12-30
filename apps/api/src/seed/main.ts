import { randomBytes } from 'node:crypto';
import { NestFactory } from '@nestjs/core';
import { Module } from '@nestjs/common';
import { AiModule } from '../ai/ai.module.js';
import { hashPassword } from '../auth/password.js';
import { config } from '../config.js';
import { DatabaseModule } from '../database/database.module.js';
import { PrismaService } from '../database/prisma.service.js';
import { CheckSchedule } from '../queue/check-schedule.js';
import { QueueModule } from '../queue/queue.module.js';
import { StatsModule } from '../stats/stats.module.js';
import { StatsService } from '../stats/stats.service.js';
import { addAiExample } from './ai-example.js';
import { incidentStart, SAMPLE_DAYS, sampleIncidents, sampleMonitors, sampleResults } from './sample-data.js';

// Creates the shared demo account with 7 days of sample data.
// Running it again replaces the demo account and leaves every other account alone.

@Module({ imports: [DatabaseModule, QueueModule, StatsModule, AiModule] })
class SeedModule {}

const DAY = 24 * 60 * 60_000;
const minutesAfter = (date: Date, minutes: number) => new Date(date.getTime() + minutes * 60_000);

if (!config.DEMO_API_URL) throw new Error('Set DEMO_API_URL first');
const app = await NestFactory.createApplicationContext(SeedModule, { logger: ['error'] });
const prisma = app.get(PrismaService);
const schedule = app.get(CheckSchedule);
const now = Date.now();

// On a server we run this at every start, so there it must keep the demo account it already has.
// The status page is created last, so finding it means that an earlier run finished.
if (process.argv.includes('--if-missing') && (await prisma.statusPage.count({ where: { user: { isDemo: true } } })) > 0) {
  await addAiExample(app);
  await app.close();
  process.exit();
}

const oldMonitors = await prisma.monitor.findMany({ where: { user: { isDemo: true } } });
for (const monitor of oldMonitors) await schedule.remove(monitor.id);
await prisma.user.deleteMany({ where: { isDemo: true } });

const user = await prisma.user.create({
  data: {
    name: 'Riya',
    email: config.DEMO_EMAIL,
    isDemo: true,
    passwordHash: await hashPassword(randomBytes(32).toString('hex')), // nobody knows it: the demo has its own button
  },
});

for (const sample of sampleMonitors) {
  const monitor = await prisma.monitor.create({
    data: {
      userId: user.id,
      name: sample.name,
      url: config.DEMO_API_URL + sample.path,
      intervalSeconds: sample.isControlled ? 5 : 60,
      timeoutMs: 3000,
      limitMs: sample.usualMs * 4,
      isPublic: true,
      state: 'HEALTHY',
      normalMs: sample.usualMs,
    },
  });
  // PostgreSQL unpacks the rows from one piece of JSON. With createMany, 10,000 rows need too much memory for a small server.
  await prisma.$executeRaw`
    INSERT INTO check_results (id, monitor_id, scheduled_for, checked_at, ok, status_code, response_ms, error_type)
    SELECT gen_random_uuid(), ${monitor.id}::uuid, "checkedAt", "checkedAt", ok, "statusCode", "responseMs", "errorType"::"CheckError"
    FROM jsonb_to_recordset(${JSON.stringify(sampleResults(monitor.id, sample, now))}::jsonb)
      AS row ("checkedAt" timestamptz, ok boolean, "statusCode" int, "responseMs" int, "errorType" text)`;

  for (const { type, daysAgo, minutes } of sampleIncidents.filter((item) => item.monitor === sample.name)) {
    const startedAt = incidentStart(now, daysAgo);
    const isDown = type === 'DOWN';
    const confirmedAt = minutesAfter(startedAt, isDown ? 2 : 25);
    const resolvedAt = minutesAfter(startedAt, isDown ? minutes + 1 : minutes + 5);
    await prisma.incident.create({
      data: {
        monitorId: monitor.id,
        type,
        startedAt,
        resolvedAt,
        normalMs: sample.usualMs,
        peakMs: isDown ? null : sample.usualMs * 3,
        events: {
          create: [
            { kind: 'STARTED', message: isDown ? 'Checks began to fail: no reply in time' : 'Response times began rising', happenedAt: startedAt },
            { kind: 'CONFIRMED', message: isDown ? 'Down after 3 failed checks in a row' : 'Slowdown confirmed over 10 checks', happenedAt: confirmedAt },
            { kind: 'RECOVERED', message: isDown ? 'The API is replying again' : 'Response times are close to normal again', happenedAt: resolvedAt },
          ],
        },
      },
    });
  }
  await schedule.update(monitor);
}

await app.get(StatsService).saveHourlyStats(new Date(now - (SAMPLE_DAYS + 1) * DAY));
await prisma.statusPage.create({ data: { userId: user.id, slug: 'demo', title: "Riya's shop" } });
console.log(`Demo account ready: ${sampleMonitors.length} monitors with ${SAMPLE_DAYS} days of sample data`);
await addAiExample(app);
await app.close();

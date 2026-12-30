import { randomUUID } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { INestApplicationContext } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { AlertQueue } from '../alerts/alert-queue.js';
import { config } from '../config.js';
import { DatabaseModule } from '../database/database.module.js';
import { PrismaService } from '../database/prisma.service.js';
import { IncidentRecorder } from '../incidents/incident-recorder.js';
import { CheckSchedule } from '../queue/check-schedule.js';
import { QueueModule } from '../queue/queue.module.js';
import { CheckRunner } from './check-runner.js';
import { CheckWorker, readJobId } from './check-worker.js';

// This file starts real workers and repairs schedules, so it needs a queue that no other test file uses.
vi.hoisted(() => {
  process.env.REDIS_URL = process.env.REDIS_URL?.replace(/\/1$/, '/2');
});

describe('scheduled checks', () => {
  let app: INestApplicationContext;
  let server: Server;
  let url: string;
  let onRequest: () => Promise<unknown> = async () => {};

  beforeAll(async () => {
    server = createServer(async (_, response) => {
      await onRequest();
      response.end('ok');
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const host = `127.0.0.1:${(server.address() as AddressInfo).port}`;
    url = `http://${host}/`;
    config.ALLOWED_PRIVATE_HOSTS.push(host);

    app = await Test.createTestingModule({ imports: [DatabaseModule, QueueModule], providers: [CheckRunner, IncidentRecorder, AlertQueue] }).compile();
    await app.get(CheckSchedule).queue.obliterate({ force: true });
  });
  afterAll(async () => {
    await app.close();
    server.close();
  });

  const prisma = () => app.get(PrismaService);
  const results = (monitorId: string) => prisma().checkResult.findMany({ where: { monitorId } });
  async function addMonitor(data: { intervalSeconds?: number; isPaused?: boolean } = {}) {
    const user = await prisma().user.create({ data: { email: `${randomUUID()}@example.com`, name: 'Riya', passwordHash: '' } });
    return prisma().monitor.create({ data: { userId: user.id, name: 'Payments API', url, ...data } });
  }

  it('saves one result when the same job runs twice', async () => {
    const monitor = await addMonitor();
    const scheduledFor = new Date();
    await Promise.all([1, 2].map(() => app.get(CheckRunner).run(monitor.id, scheduledFor)));
    const saved = await results(monitor.id);
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ ok: true, statusCode: 200, scheduledFor });
  });

  it('saves nothing for a monitor that is paused, even in the middle of a check', async () => {
    const monitor = await addMonitor();
    onRequest = () => prisma().monitor.update({ where: { id: monitor.id }, data: { isPaused: true } });
    await app.get(CheckRunner).run(monitor.id, new Date());
    onRequest = async () => {};
    await app.get(CheckRunner).run(monitor.id, new Date());
    expect(await results(monitor.id)).toHaveLength(0);
  });

  it('repairs schedules that are missing, wrong or left over', async () => {
    const schedule = app.get(CheckSchedule);
    const [missing, wrong, paused] = [await addMonitor(), await addMonitor(), await addMonitor({ isPaused: true })];
    const deletedId = randomUUID();
    await schedule.update({ ...wrong, intervalSeconds: 900 });
    await schedule.update({ ...paused, isPaused: false });
    await schedule.update({ id: deletedId, intervalSeconds: 60, isPaused: false });

    const loadMonitors = async () => [missing, wrong, paused];
    await schedule.repair(loadMonitors);

    const every = async (id: string) => (await schedule.queue.getJobScheduler(id))?.every;
    expect(await every(missing.id)).toBe(60_000);
    expect(await every(wrong.id)).toBe(60_000);
    expect(await every(paused.id)).toBeUndefined();
    expect(await every(deletedId)).toBeUndefined();
    expect(await schedule.repair(loadMonitors)).toBe(0);
  });

  it('keeps checking after the worker restarts, with no duplicates', async () => {
    const monitor = await addMonitor({ intervalSeconds: 1 });
    // This worker sees only our monitor, so it does not call the addresses that other tests made up.
    const oneMonitor = { monitor: { findMany: async () => [monitor] } } as unknown as PrismaService;
    const startWorker = async () => {
      const worker = new CheckWorker(oneMonitor, app.get(CheckSchedule), app.get(CheckRunner));
      await worker.onApplicationBootstrap();
      return worker;
    };
    const waitForResults = (count: number) =>
      vi.waitFor(async () => expect((await results(monitor.id)).length).toBeGreaterThanOrEqual(count), 20_000);

    const first = await startWorker();
    await waitForResults(2);
    await first.onModuleDestroy();
    const before = (await results(monitor.id)).length;

    const second = await startWorker();
    await waitForResults(before + 2);
    await second.onModuleDestroy();
    await app.get(CheckSchedule).remove(monitor.id);

    const times = (await results(monitor.id)).map((result) => result.scheduledFor.getTime()).sort((a, b) => a - b);
    const gaps = times.slice(1).map((time, i) => time - (times[i] ?? 0));
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(900);
  });

  it('reads the monitor and time from the job name', () => {
    expect(readJobId('repeat:abc-123:1700000000000')).toEqual({ monitorId: 'abc-123', scheduledFor: new Date(1700000000000) });
  });
});

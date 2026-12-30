import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { addHistory, addMonitor, times } from '../../test/data.js';
import { logInNewUser, startTestApp } from '../../test/test-app.js';
import { PrismaService } from '../database/prisma.service.js';
import { IncidentRecorder } from '../incidents/incident-recorder.js';
import { AlertWorker } from './alert-worker.js';
import { writeEmail } from './email.js';

// A pretend mail server, so tests can count emails and make sending fail.
const sendMail = vi.hoisted(() => vi.fn());
vi.mock('nodemailer', () => ({ createTransport: () => ({ sendMail, close: () => {} }) }));

describe('alerts', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let worker: AlertWorker;
  beforeAll(async () => {
    app = await startTestApp();
    prisma = app.get(PrismaService);
    worker = new AlertWorker(prisma);
  });
  afterAll(() => app.close());

  async function goDown(userId?: string) {
    const monitor = await addMonitor(prisma, { userId });
    await addHistory(prisma, monitor, [...times(5, 200), 'x', 'x', 'x']);
    const [alertId = ''] = await prisma.$transaction((tx) => new IncidentRecorder().update(tx, monitor.id));
    return { monitor, alertId };
  }
  const read = (id: string) => prisma.alert.findUniqueOrThrow({ where: { id } });

  it('creates one alert when an API goes down, however many checks fail', async () => {
    const { monitor, alertId } = await goDown();
    await addHistory(prisma, monitor, ['x'], Date.now() + 60_000);
    expect(await prisma.$transaction((tx) => new IncidentRecorder().update(tx, monitor.id))).toEqual([]);
    expect(await read(alertId)).toMatchObject({ type: 'DOWN', status: 'PENDING', attempts: 0 });
  });

  it('sends an alert once, even if the job runs again', async () => {
    const { alertId } = await goDown();
    sendMail.mockReset().mockResolvedValue({});
    await worker.send(alertId, false);
    await worker.send(alertId, false);
    expect(sendMail).toHaveBeenCalledTimes(1);
    expect(sendMail.mock.calls[0]?.[0]).toMatchObject({ subject: 'Payments API is down' });
    expect(await read(alertId)).toMatchObject({ status: 'SENT', attempts: 1, sentAt: expect.any(Date) });
  });

  it('stays pending after a failed try and is marked failed after the last one', async () => {
    const { alertId } = await goDown();
    sendMail.mockReset().mockRejectedValue(new Error('mail server is down'));
    await expect(worker.send(alertId, false)).rejects.toThrow();
    expect(await read(alertId)).toMatchObject({ status: 'PENDING', attempts: 1 });
    await expect(worker.send(alertId, true)).rejects.toThrow();
    expect(await read(alertId)).toMatchObject({ status: 'FAILED', attempts: 2 });
  });

  it('ignores an alert whose monitor was deleted', async () => {
    await expect(worker.send(randomUUID(), false)).resolves.toBeUndefined();
  });

  it("shows only the user's own alerts", async () => {
    const riya = await logInNewUser(app);
    const other = await logInNewUser(app);
    const { alertId } = await goDown(riya.user.id);
    expect((await riya.send('get', '/alerts')).body).toMatchObject([{ id: alertId, incident: { monitor: { name: 'Payments API' } } }]);
    expect((await other.send('get', '/alerts')).body).toEqual([]);
  });

  it('writes clear emails', () => {
    const incident = {
      type: 'SLOW' as const,
      startedAt: new Date('2026-01-01T12:22:00Z'),
      resolvedAt: new Date('2026-01-01T12:50:00Z'),
      normalMs: 200,
      peakMs: 520,
    };
    const write = (type: 'SLOW' | 'RECOVERED') => writeEmail({ type, monitorName: 'Payments API', link: 'https://x.test/1', incident });
    expect(write('SLOW').text).toContain('up to 520 ms. It usually takes 200 ms.\nIt began at 2026-01-01 12:22 UTC.');
    expect(write('RECOVERED')).toMatchObject({ subject: 'Payments API has recovered', text: expect.stringContaining('slow for about 28 min') });
  });
});

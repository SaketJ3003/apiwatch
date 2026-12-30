import type { INestApplication } from '@nestjs/common';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addHistory, addMonitor, times } from '../../test/data.js';
import { logInNewUser, startTestApp } from '../../test/test-app.js';
import { PrismaService } from '../database/prisma.service.js';
import { CheckSchedule } from '../queue/check-schedule.js';
import { MAX_MONITORS } from './monitors.service.js';

// A plain IP address, so the tests don't need a DNS lookup.
const payments = { name: 'Payments API', url: 'https://93.184.215.14/payments' };

describe('monitors', () => {
  let app: INestApplication;
  beforeAll(async () => {
    app = await startTestApp();
  });
  afterAll(() => app.close());

  it('adds, edits and deletes a monitor', async () => {
    const { send } = await logInNewUser(app);
    const created = await send('post', '/monitors').send(payments);
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ ...payments, method: 'GET', expectedStatus: 200, intervalSeconds: 60, state: 'PENDING' });
    expect(created.body).not.toHaveProperty('userId');

    const path = `/monitors/${created.body.id}`;
    const edited = await send('patch', path).send({ name: 'Billing API' });
    expect(edited.body).toMatchObject({ name: 'Billing API', url: payments.url });

    expect((await send('delete', path)).status).toBe(204);
    expect((await send('get', path)).status).toBe(404);
  });

  it("hides one user's monitors from another user", async () => {
    const riya = await logInNewUser(app);
    const other = await logInNewUser(app);
    const { id } = (await riya.send('post', '/monitors').send(payments)).body;

    expect((await other.send('get', '/monitors')).body).toEqual([]);
    expect((await other.send('get', `/monitors/${id}`)).status).toBe(404);
    expect((await other.send('patch', `/monitors/${id}`).send({ name: 'Mine now' })).status).toBe(404);
    expect((await other.send('delete', `/monitors/${id}`)).status).toBe(404);
    expect((await other.send('post', `/monitors/${id}/pause`)).status).toBe(404);
    expect((await other.send('post', `/monitors/${id}/resume`)).status).toBe(404);

    expect((await riya.send('get', `/monitors/${id}`)).body.name).toBe(payments.name);
  });

  it("ignores another user's id sent in the body", async () => {
    const riya = await logInNewUser(app);
    const other = await logInNewUser(app);
    await other.send('post', '/monitors').send({ ...payments, userId: riya.user.id });
    expect((await riya.send('get', '/monitors')).body).toEqual([]);
  });

  it.each([
    ['an address that is not http', { url: 'ftp://example.com' }],
    ['a script address', { url: 'javascript:alert(1)' }],
    ['a password in the address', { url: 'https://me:secret@example.com' }],
    ['checks more often than every 60 seconds', { intervalSeconds: 5 }],
    ['an empty name', { name: '  ' }],
  ])('refuses %s', async (_, change) => {
    const { send } = await logInNewUser(app);
    const response = await send('post', '/monitors').send({ ...payments, ...change });
    expect(response.status).toBe(400);
    expect(response.body.code).toBe('INVALID_INPUT');
  });

  it('refuses a private address when adding, editing and testing', async () => {
    const { send } = await logInNewUser(app);
    const url = 'http://169.254.169.254/latest/meta-data';
    expect((await send('post', '/monitors').send({ ...payments, url })).body.code).toBe('BLOCKED_URL');

    const { id } = (await send('post', '/monitors').send(payments)).body;
    expect((await send('patch', `/monitors/${id}`).send({ url })).body.code).toBe('BLOCKED_URL');

    const test = await send('post', '/monitors/test').send({ url });
    expect(test.body).toMatchObject({ ok: false, errorType: 'BLOCKED_URL' });
  });

  it('keeps the schedule in step with the monitor', async () => {
    const { send } = await logInNewUser(app);
    const every = async (id: string) => (await app.get(CheckSchedule).queue.getJobScheduler(id))?.every;
    const { id } = (await send('post', '/monitors').send(payments)).body;
    expect(await every(id)).toBe(60_000);

    await send('patch', `/monitors/${id}`).send({ intervalSeconds: 300 });
    expect(await every(id)).toBe(300_000);

    expect((await send('post', `/monitors/${id}/pause`)).body.state).toBe('PAUSED');
    expect(await every(id)).toBeUndefined();

    expect((await send('post', `/monitors/${id}/resume`)).body.state).toBe('PENDING');
    expect(await every(id)).toBe(300_000);

    await send('delete', `/monitors/${id}`);
    expect(await every(id)).toBeUndefined();
  });

  it('sums up each monitor for the dashboard', async () => {
    const { user, send } = await logInNewUser(app);
    const prisma = app.get(PrismaService);
    const down = await addMonitor(prisma, { userId: user.id, name: 'Orders API' });
    await addHistory(prisma, down, [...times(6, 200), 'x', 'x']);
    const startedAt = new Date(Date.now() - 2 * 60_000 - 1000);
    await prisma.incident.create({ data: { monitorId: down.id, type: 'DOWN', startedAt } });

    const slow = await addMonitor(prisma, { userId: user.id });
    await prisma.monitor.update({ where: { id: slow.id }, data: { state: 'SLOW', limitMs: 800 } });
    await addHistory(prisma, slow, Array.from({ length: 20 }, (_, i) => 300 + i * 10));

    await addMonitor(prisma, { userId: user.id, name: 'New API' });

    const { body } = await send('get', '/monitors');
    expect(body).toMatchObject([
      { latestMs: 200, uptime24h: 75, failed24h: 2, failedChecks: 2, lastError: 'TIMEOUT', forecastMinutes: null },
      { latestMs: 490, uptime24h: 100, downSince: null, failedChecks: 0, forecastMinutes: 31 },
      { latestMs: null, uptime24h: null, lastCheckAt: null, trend: [] },
    ]);
    expect(new Date(body[0].downSince)).toEqual(startedAt);
    expect(body[0].trend.at(-1)).toBeNull();
  });

  it(`allows ${MAX_MONITORS} monitors, even when many requests arrive at once`, async () => {
    const { send } = await logInNewUser(app);
    const requests = Array.from({ length: MAX_MONITORS + 3 }, () => send('post', '/monitors').send(payments));
    const statuses = (await Promise.all(requests)).map((response) => response.status);
    expect(statuses.filter((status) => status === 201)).toHaveLength(MAX_MONITORS);
    expect(statuses.filter((status) => status === 409)).toHaveLength(3);
  });

  it('lets the demo account look but not change anything', async () => {
    const { send } = await logInNewUser(app, { isDemo: true });
    expect((await send('get', '/monitors')).status).toBe(200);
    expect((await send('post', '/monitors').send(payments)).body.code).toBe('DEMO_READ_ONLY');
  });
});

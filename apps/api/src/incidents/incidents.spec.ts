import type { INestApplication } from '@nestjs/common';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addHistory, addMonitor } from '../../test/data.js';
import { logInNewUser, startTestApp } from '../../test/test-app.js';
import { PrismaService } from '../database/prisma.service.js';

describe('incident pages', () => {
  let app: INestApplication;
  beforeAll(async () => {
    app = await startTestApp();
  });
  afterAll(() => app.close());

  async function setUp() {
    const prisma = app.get(PrismaService);
    const riya = await logInNewUser(app);
    const monitor = await addMonitor(prisma, { userId: riya.user.id });
    await addHistory(prisma, monitor, [200, 200, 'x', 'x', 'x']);
    const add = (type: 'DOWN' | 'SLOW', resolvedAt: Date | null) =>
      prisma.incident.create({ data: { monitorId: monitor.id, type, startedAt: new Date(Date.now() - 3 * 60_000), resolvedAt } });
    return { riya, monitor, down: await add('DOWN', null), slow: await add('SLOW', new Date()) };
  }

  it('lists and filters incidents', async () => {
    const { riya, down, slow } = await setUp();
    const ids = async (query: string) =>
      (await riya.send('get', `/incidents${query}`)).body.map((incident: { id: string }) => incident.id);
    expect((await ids('')).sort()).toEqual([down.id, slow.id].sort());
    expect(await ids('?status=open')).toEqual([down.id]);
    expect(await ids('?status=resolved&type=SLOW')).toEqual([slow.id]);
    expect((await riya.send('get', '/incidents?status=nonsense')).status).toBe(400);
  });

  it('shows details, the other incident, a chart and notes', async () => {
    const { riya, down, slow } = await setUp();
    expect((await riya.send('post', `/incidents/${down.id}/events`).send({ message: ' Rolled back ' })).status).toBe(201);
    const { body } = await riya.send('get', `/incidents/${down.id}`);
    expect(body).toMatchObject({ monitor: { name: 'Payments API' }, latestMs: 200, related: [{ id: slow.id, type: 'SLOW' }] });
    expect(body.events[0]).toMatchObject({ kind: 'NOTE', message: 'Rolled back' });
    expect(body.points.reduce((sum: number, point: { failed: number }) => sum + point.failed, 0)).toBe(3);
  });

  it("hides another user's incidents, results and uptime", async () => {
    const { monitor, down } = await setUp();
    const other = await logInNewUser(app);
    expect((await other.send('get', '/incidents')).body).toEqual([]);
    expect((await other.send('get', `/incidents?monitorId=${monitor.id}`)).body).toEqual([]);
    expect((await other.send('get', `/incidents/${down.id}`)).status).toBe(404);
    expect((await other.send('post', `/incidents/${down.id}/events`).send({ message: 'hi' })).status).toBe(404);
    expect((await other.send('get', `/monitors/${monitor.id}/results`)).status).toBe(404);
    expect((await other.send('get', `/monitors/${monitor.id}/uptime`)).status).toBe(404);
  });
});

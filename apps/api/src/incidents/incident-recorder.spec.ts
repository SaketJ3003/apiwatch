import { afterAll, describe, expect, it } from 'vitest';
import { addHistory, addMonitor, times } from '../../test/data.js';
import { PrismaService } from '../database/prisma.service.js';
import type { Monitor } from '../generated/prisma/client.js';
import { closeForPause, IncidentRecorder } from './incident-recorder.js';

describe('incidents', () => {
  const prisma = new PrismaService();
  const recorder = new IncidentRecorder();
  afterAll(() => prisma.$disconnect());

  // Each test plays out a story. `now` moves forward one minute with every check.
  async function story(history: (number | 'x')[]) {
    const monitor = await addMonitor(prisma);
    let now = Date.now() - 60 * 60_000;
    await addHistory(prisma, monitor, history, now);
    const check = async (...results: (number | 'x')[]) => {
      for (const result of results) {
        now += 60_000;
        await addHistory(prisma, monitor, [result], now);
        await prisma.$transaction((tx) => recorder.update(tx, monitor.id));
      }
    };
    return { monitor, check };
  }
  const read = async ({ id }: Monitor) => {
    const monitor = await prisma.monitor.findUniqueOrThrow({ where: { id } });
    const incidents = await prisma.incident.findMany({
      where: { monitorId: id },
      include: { events: { orderBy: { happenedAt: 'asc' } } },
      orderBy: { createdAt: 'asc' },
    });
    return { state: monitor.state, normalMs: monitor.normalMs, incidents };
  };
  const kinds = (incident?: { events: { kind: string }[] }) => incident?.events.map((event) => event.kind);

  it('opens one down incident, from the first failure, and closes it', async () => {
    const { monitor, check } = await story(times(5, 200));
    await check('x', 'x', 'x', 'x');
    const during = await read(monitor);
    expect(during.state).toBe('DOWN');
    expect(during.incidents).toHaveLength(1);
    expect(kinds(during.incidents[0])).toEqual(['STARTED', 'CONFIRMED']);
    const [started, confirmed] = during.incidents[0]?.events ?? [];
    expect(Number(confirmed?.happenedAt) - Number(started?.happenedAt)).toBe(2 * 60_000);

    await check(200, 200);
    const after = await read(monitor);
    expect(after.state).toBe('HEALTHY');
    expect(after.incidents[0]?.resolvedAt).not.toBeNull();
  });

  it('opens a slow incident with normal and peak speed, and closes it', async () => {
    const { monitor, check } = await story(times(120, 200));
    await check(...times(6, 600), 900, 700);
    const during = await read(monitor);
    expect(during).toMatchObject({ state: 'SLOW', normalMs: 200 });
    expect(during.incidents).toHaveLength(1);
    expect(during.incidents[0]).toMatchObject({ type: 'SLOW', normalMs: 200, peakMs: 900 });

    await check(...times(6, 210));
    expect((await read(monitor)).incidents[0]?.resolvedAt).not.toBeNull();
    expect((await read(monitor)).state).toBe('HEALTHY');
  });

  it('is still learning with fewer than 100 successful checks', async () => {
    const { monitor, check } = await story(times(50, 200));
    await check(...times(10, 5000));
    expect(await read(monitor)).toMatchObject({ state: 'HEALTHY', normalMs: null, incidents: [] });
  });

  it('does not let a long slowdown become the new normal', async () => {
    const { monitor, check } = await story(times(110, 200));
    await check(...times(30, 600));
    await prisma.incident.findFirstOrThrow({ where: { monitorId: monitor.id, resolvedAt: null } });
    expect((await read(monitor)).normalMs).toBe(200);
  });

  it('keeps the slow incident open when the API goes down, and links them', async () => {
    const { monitor, check } = await story(times(120, 200));
    await check(...times(8, 600), 'x', 'x', 'x');
    const during = await read(monitor);
    expect(during.state).toBe('DOWN');
    expect(during.incidents.map(({ type, resolvedAt }) => [type, resolvedAt])).toEqual([
      ['SLOW', null],
      ['DOWN', null],
    ]);
    expect(kinds(during.incidents[0])).toContain('WENT_DOWN');

    await check(600, 600);
    expect((await read(monitor)).state).toBe('SLOW');
  });

  it('closes open incidents when the monitor is paused', async () => {
    const { monitor, check } = await story(times(5, 200));
    await check('x', 'x', 'x');
    await prisma.$transaction((tx) => closeForPause(tx, monitor.id));
    const [incident] = (await read(monitor)).incidents;
    expect(incident?.resolvedAt).not.toBeNull();
    expect(kinds(incident)).toContain('PAUSED');
  });

  it('cannot hold two open incidents of the same type', async () => {
    const monitor = await addMonitor(prisma);
    const data = { monitorId: monitor.id, type: 'DOWN' as const, startedAt: new Date() };
    await prisma.incident.create({ data });
    await expect(prisma.incident.create({ data })).rejects.toThrow();
  });
});

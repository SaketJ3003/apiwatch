import { afterAll, describe, expect, it } from 'vitest';
import { addHistory, addMonitor, times } from '../../test/data.js';
import { PrismaService } from '../database/prisma.service.js';
import { StatsService } from './stats.service.js';

const HOUR = 60 * 60_000;
const DAY = 24 * HOUR;

describe('stats', () => {
  const prisma = new PrismaService();
  const stats = new StatsService(prisma);
  afterAll(() => prisma.$disconnect());
  const startOfHour = Math.floor(Date.now() / HOUR) * HOUR;

  it('sums up finished hours, and gives the same rows when run twice', async () => {
    const monitor = await addMonitor(prisma);
    await addHistory(prisma, monitor, [...times(57, 200), 'x', 'x', 900], startOfHour);
    await addHistory(prisma, monitor, [300], startOfHour + 2 * 60_000); // this hour is not finished
    await stats.saveHourlyStats(new Date(Date.now() - DAY));
    await stats.saveHourlyStats(new Date(Date.now() - DAY));

    const rows = await prisma.hourlyStat.findMany({ where: { monitorId: monitor.id } });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ hour: new Date(startOfHour - HOUR), totalChecks: 60, okChecks: 58, medianMs: 200 });
  });

  it('works out uptime from raw results and hourly stats without counting twice', async () => {
    const monitor = await addMonitor(prisma);
    await addHistory(prisma, monitor, [...times(58, 200), 'x', 'x'], startOfHour);
    await addHistory(prisma, monitor, [200], startOfHour + 60_000);
    await prisma.hourlyStat.create({
      data: { monitorId: monitor.id, hour: new Date(startOfHour - 40 * DAY), totalChecks: 39, okChecks: 0 },
    });
    const beforeSaving = await stats.uptime(monitor.id);
    await stats.saveHourlyStats(new Date(Date.now() - DAY));

    expect(await stats.uptime(monitor.id)).toEqual(beforeSaving);
    expect(beforeSaving).toEqual({ last24h: 96.72, last7d: 96.72, last30d: 96.72, last90d: 59 });
  });

  it('says that uptime is unknown without checks', async () => {
    const monitor = await addMonitor(prisma);
    expect(await stats.uptime(monitor.id)).toEqual({ last24h: null, last7d: null, last30d: null, last90d: null });
    expect(await stats.chart(monitor.id, '1h')).toEqual([]);
  });

  it('keeps long charts small', async () => {
    const monitor = await addMonitor(prisma);
    await addHistory(prisma, monitor, times(1400, 200));
    const points = await stats.chart(monitor.id, '24h');
    expect(points.length).toBeLessThanOrEqual(121);
    expect(points.reduce((sum, point) => sum + point.total, 0)).toBe(1400);
  });

  it('deletes raw results after 14 days and hourly stats after a year', async () => {
    const monitor = await addMonitor(prisma);
    await addHistory(prisma, monitor, [200], Date.now() - 15 * DAY);
    await addHistory(prisma, monitor, [200], Date.now() - 13 * DAY);
    for (const days of [364, 366]) {
      const hour = new Date(startOfHour - days * DAY);
      await prisma.hourlyStat.create({ data: { monitorId: monitor.id, hour, totalChecks: 1, okChecks: 1 } });
    }
    await stats.deleteOldRows();
    expect(await prisma.checkResult.count({ where: { monitorId: monitor.id } })).toBe(1);
    expect(await prisma.hourlyStat.count({ where: { monitorId: monitor.id } })).toBe(1);
  });
});

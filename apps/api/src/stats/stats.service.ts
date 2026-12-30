import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';
import { uptimePercent } from '../detection/uptime.js';

export type ChartPoint = { time: Date; medianMs: number | null; p95Ms: number | null; total: number; failed: number };

const HOUR = 60 * 60 * 1000;
export const ranges = { '1h': HOUR, '24h': 24 * HOUR, '7d': 7 * 24 * HOUR, '30d': 30 * 24 * HOUR };
export type Range = keyof typeof ranges;

// We keep raw results for 14 days and hourly stats for a year.
const RAW_DAYS = 14;
const HOURLY_DAYS = 365;
const CHART_POINTS = 120;

// Reads and writes the numbers behind the charts and uptime.
@Injectable()
export class StatsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Points for a chart. Up to 7 days come from raw results, and 30 days from hourly stats. */
  chart(monitorId: string, range: Range): Promise<ChartPoint[]> {
    const to = new Date();
    const from = new Date(to.getTime() - ranges[range]);
    if (range !== '30d') return this.chartBetween(monitorId, from, to);
    return this.prisma.$queryRaw<ChartPoint[]>`
      SELECT hour AS time, median_ms AS "medianMs", p95_ms AS "p95Ms", total_checks AS total, total_checks - ok_checks AS failed
      FROM hourly_stats
      WHERE monitor_id = ${monitorId}::uuid AND hour >= ${from}
      ORDER BY hour`;
  }

  /** Splits the time into about 120 equal parts and finds the median of each, so big charts stay fast. */
  chartBetween(monitorId: string, from: Date, to: Date): Promise<ChartPoint[]> {
    const seconds = Math.max(1, Math.ceil((to.getTime() - from.getTime()) / 1000 / CHART_POINTS));
    return this.prisma.$queryRaw<ChartPoint[]>`
      SELECT
        date_bin(make_interval(secs => ${seconds}::int), checked_at, ${from}) AS time,
        round(percentile_cont(0.5) WITHIN GROUP (ORDER BY response_ms) FILTER (WHERE ok))::int AS "medianMs",
        round(percentile_cont(0.95) WITHIN GROUP (ORDER BY response_ms) FILTER (WHERE ok))::int AS "p95Ms",
        count(*)::int AS total,
        count(*) FILTER (WHERE NOT ok)::int AS failed
      FROM check_results
      WHERE monitor_id = ${monitorId}::uuid AND checked_at >= ${from} AND checked_at <= ${to}
      GROUP BY 1
      ORDER BY 1`;
  }

  async uptime(monitorId: string) {
    const [row] = await this.prisma.$queryRaw<Record<string, number>[]>`
      WITH raw AS (
        SELECT checked_at, ok FROM check_results
        WHERE monitor_id = ${monitorId}::uuid AND checked_at > now() - interval '7 days'
      ), hourly AS (
        SELECT hour, total_checks, ok_checks FROM hourly_stats
        WHERE monitor_id = ${monitorId}::uuid AND hour > now() - interval '90 days'
        UNION ALL
        -- Checks since the last saved hour are not in hourly_stats yet.
        SELECT checked_at, 1, ok::int FROM raw
        WHERE checked_at >= coalesce(
          (SELECT max(hour) + interval '1 hour' FROM hourly_stats WHERE monitor_id = ${monitorId}::uuid), '-infinity')
      )
      SELECT
        (SELECT count(*) FROM raw WHERE checked_at > now() - interval '1 day')::int AS "total1",
        (SELECT count(*) FROM raw WHERE ok AND checked_at > now() - interval '1 day')::int AS "ok1",
        (SELECT count(*) FROM raw)::int AS "total7",
        (SELECT count(*) FROM raw WHERE ok)::int AS "ok7",
        (SELECT coalesce(sum(total_checks), 0) FROM hourly WHERE hour > now() - interval '30 days')::int AS "total30",
        (SELECT coalesce(sum(ok_checks), 0) FROM hourly WHERE hour > now() - interval '30 days')::int AS "ok30",
        (SELECT coalesce(sum(total_checks), 0) FROM hourly)::int AS "total90",
        (SELECT coalesce(sum(ok_checks), 0) FROM hourly)::int AS "ok90"`;
    const percent = (days: number) => uptimePercent(row?.[`ok${days}`] ?? 0, row?.[`total${days}`] ?? 0);
    return { last24h: percent(1), last7d: percent(7), last30d: percent(30), last90d: percent(90) };
  }

  /** Sums up every finished hour since the given time. Running it twice gives the same rows. */
  async saveHourlyStats(since: Date): Promise<number> {
    // Hours start at :00 in UTC. Without 'UTC', a time zone like India's would move them to :30.
    return this.prisma.$executeRaw`
      INSERT INTO hourly_stats (id, monitor_id, hour, total_checks, ok_checks, median_ms, p95_ms)
      SELECT
        gen_random_uuid(),
        monitor_id,
        date_trunc('hour', checked_at, 'UTC'),
        count(*),
        count(*) FILTER (WHERE ok),
        round(percentile_cont(0.5) WITHIN GROUP (ORDER BY response_ms) FILTER (WHERE ok)),
        round(percentile_cont(0.95) WITHIN GROUP (ORDER BY response_ms) FILTER (WHERE ok))
      FROM check_results
      WHERE checked_at >= date_trunc('hour', ${since}::timestamptz, 'UTC')
        AND checked_at < date_trunc('hour', now(), 'UTC')
      GROUP BY 2, 3
      ON CONFLICT (monitor_id, hour) DO UPDATE SET
        total_checks = excluded.total_checks,
        ok_checks = excluded.ok_checks,
        median_ms = excluded.median_ms,
        p95_ms = excluded.p95_ms`;
  }

  async deleteOldRows(): Promise<void> {
    const daysAgo = (days: number) => new Date(Date.now() - days * 24 * HOUR);
    await this.prisma.checkResult.deleteMany({ where: { checkedAt: { lt: daysAgo(RAW_DAYS) } } });
    await this.prisma.hourlyStat.deleteMany({ where: { hour: { lt: daysAgo(HOURLY_DAYS) } } });
    await this.prisma.session.deleteMany({ where: { expiresAt: { lt: new Date() } } });
  }
}

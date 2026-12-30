import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';
import { forecastMinutes } from '../detection/forecast.js';
import { rules } from '../detection/rules.js';
import { uptimePercent } from '../detection/uptime.js';
import type { CheckError, Monitor } from '../generated/prisma/client.js';

type Row = {
  id: string;
  checkedAt: Date | null;
  errorType: CheckError | null;
  latestMs: number | null;
  total: number;
  ok: number;
  downSince: Date | null;
  failedChecks: number;
  trend: (number | null)[] | null;
};

// Adds what the dashboard shows for each monitor: latest speed, uptime, trend and forecast.
@Injectable()
export class MonitorSummary {
  constructor(private readonly prisma: PrismaService) {}

  async addTo(monitors: Monitor[]) {
    const rows = await this.load(monitors.map((monitor) => monitor.id));
    const rowById = new Map(rows.map((row) => [row.id, row]));

    return Promise.all(
      monitors.map(async (monitor) => {
        const row = rowById.get(monitor.id);
        const isSlow = monitor.state === 'SLOW' && !monitor.isPaused;
        return {
          ...monitor,
          userId: undefined, // left out of the JSON
          state: monitor.isPaused ? 'PAUSED' : monitor.state,
          lastCheckAt: row?.checkedAt ?? null,
          lastError: row?.errorType ?? null,
          latestMs: row?.latestMs ?? null,
          uptime24h: uptimePercent(row?.ok ?? 0, row?.total ?? 0),
          failed24h: (row?.total ?? 0) - (row?.ok ?? 0),
          downSince: row?.downSince ?? null,
          failedChecks: row?.failedChecks ?? 0,
          trend: row?.trend ?? [],
          forecastMinutes: isSlow ? await this.forecast(monitor) : null,
        };
      }),
    );
  }

  /** One query for all monitors. Each LATERAL part runs once for every monitor. */
  private load(ids: string[]): Promise<Row[]> {
    return this.prisma.$queryRaw<Row[]>`
      SELECT
        monitor.id,
        latest.checked_at AS "checkedAt",
        latest.error_type AS "errorType",
        success.response_ms AS "latestMs",
        day.total,
        day.ok,
        down.started_at AS "downSince",
        failed.count AS "failedChecks",
        trend.points AS trend
      FROM monitors AS monitor
      LEFT JOIN LATERAL (
        SELECT checked_at, error_type FROM check_results
        WHERE monitor_id = monitor.id ORDER BY checked_at DESC LIMIT 1
      ) AS latest ON true
      LEFT JOIN LATERAL (
        SELECT response_ms FROM check_results
        WHERE monitor_id = monitor.id AND ok ORDER BY checked_at DESC LIMIT 1
      ) AS success ON true
      LEFT JOIN incidents AS down
        ON down.monitor_id = monitor.id AND down.type = 'DOWN' AND down.resolved_at IS NULL
      CROSS JOIN LATERAL (
        SELECT count(*)::int AS total, count(*) FILTER (WHERE ok)::int AS ok FROM check_results
        WHERE monitor_id = monitor.id AND checked_at > now() - interval '24 hours'
      ) AS day
      CROSS JOIN LATERAL (
        SELECT count(*)::int AS count FROM check_results
        WHERE monitor_id = monitor.id AND NOT ok AND checked_at >= down.started_at
      ) AS failed
      CROSS JOIN LATERAL (
        -- The small line in the list: the past hour in steps of 2 minutes.
        SELECT array_agg(median ORDER BY step) AS points FROM (
          SELECT
            date_bin('2 minutes', checked_at, now()) AS step,
            round(percentile_cont(0.5) WITHIN GROUP (ORDER BY response_ms) FILTER (WHERE ok))::int AS median
          FROM check_results
          WHERE monitor_id = monitor.id AND checked_at > now() - interval '1 hour'
          GROUP BY 1
        ) AS steps
      ) AS trend
      WHERE monitor.id = ANY(${ids}::uuid[])`;
  }

  private async forecast(monitor: Monitor): Promise<number | null> {
    const checks = await this.prisma.checkResult.findMany({
      where: { monitorId: monitor.id, ok: true },
      orderBy: { checkedAt: 'desc' },
      take: rules.forecast.checks,
    });
    return forecastMinutes(checks, monitor.limitMs);
  }
}

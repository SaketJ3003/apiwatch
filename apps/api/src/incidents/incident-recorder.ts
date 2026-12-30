import { Injectable } from '@nestjs/common';
import { type Check, detect, findStart } from '../detection/detect.js';
import { rules } from '../detection/rules.js';
import type { AlertType, CheckError, Incident, IncidentType, Prisma } from '../generated/prisma/client.js';

type Transaction = Prisma.TransactionClient;
type SavedCheck = Check & { errorType: CheckError | null };

// Enough checks to look back to where a slow climb began.
const CHECKS_TO_LOAD = 120;

const failureReasons: Record<CheckError, string> = {
  TIMEOUT: 'no reply in time',
  DNS: 'address not found',
  CONNECTION: 'connection failed',
  TLS: 'certificate problem',
  WRONG_STATUS: 'wrong status code',
  BLOCKED_URL: 'private address',
};

// Turns the decision from detect() into saved incidents, events and monitor state.
@Injectable()
export class IncidentRecorder {
  /**
   * Call it after saving a check, in the same transaction and with the monitor's row locked.
   * Returns the ids of new alerts, to be sent once the transaction is saved.
   */
  async update(tx: Transaction, monitorId: string): Promise<string[]> {
    const checks: SavedCheck[] = await tx.checkResult.findMany({
      where: { monitorId },
      orderBy: { checkedAt: 'desc' },
      take: CHECKS_TO_LOAD,
    });
    const newest = checks[0];
    if (!newest) return [];
    const alertIds: string[] = [];

    const open = await tx.incident.findMany({ where: { monitorId, resolvedAt: null } });
    const openDown = open.find((incident) => incident.type === 'DOWN');
    const openSlow = open.find((incident) => incident.type === 'SLOW');
    const normalMs = await findNormalMs(tx, monitorId);

    const decision = detect({
      checks,
      normalMs,
      isDown: openDown !== undefined,
      slow: openSlow ? { normalMs: openSlow.normalMs ?? 0 } : null,
    });
    const now = newest.checkedAt;

    if (decision.down === 'OPEN') {
      const reason = newest.errorType ? failureReasons[newest.errorType] : 'unknown reason';
      const down = await openIncident(tx, monitorId, 'DOWN', findStart('DOWN', checks, 0), normalMs, null, [
        { kind: 'STARTED', message: `Checks began to fail: ${reason}` },
        { kind: 'CONFIRMED', message: `Down after ${rules.down.failuresToOpen} failed checks in a row`, happenedAt: now },
      ]);
      alertIds.push(await createAlert(tx, down, 'DOWN'));
      if (openSlow) await addEvent(tx, openSlow, 'WENT_DOWN', 'The API went down while it was slow', now);
    }
    if (decision.down === 'CLOSE' && openDown) {
      await closeIncident(tx, openDown, 'RECOVERED', 'The API is replying again', now);
      alertIds.push(await createAlert(tx, openDown, 'RECOVERED'));
    }

    if (decision.slow === 'OPEN' && normalMs !== null) {
      const recentMs = Math.round(decision.recentMs ?? 0);
      const slow = await openIncident(tx, monitorId, 'SLOW', findStart('SLOW', checks, normalMs), normalMs, newest.responseMs, [
        { kind: 'STARTED', message: 'Response times began rising' },
        {
          kind: 'CONFIRMED',
          message: `Slowdown confirmed over ${rules.slow.recentChecks} checks: ${recentMs} ms, usually ${normalMs} ms`,
          happenedAt: now,
        },
      ]);
      alertIds.push(await createAlert(tx, slow, 'SLOW'));
    }
    if (decision.slow === 'CLOSE' && openSlow) {
      await closeIncident(tx, openSlow, 'RECOVERED', 'Response times are close to normal again', now);
      alertIds.push(await createAlert(tx, openSlow, 'RECOVERED'));
    } else if (openSlow && (newest.responseMs ?? 0) > (openSlow.peakMs ?? 0) && newest.ok) {
      await tx.incident.update({ where: { id: openSlow.id }, data: { peakMs: newest.responseMs } });
    }

    await tx.monitor.update({ where: { id: monitorId }, data: { state: decision.state, normalMs } });
    return alertIds;
  }
}

/** A paused API is not being checked, so we can't say that it is still down or slow. */
export async function closeForPause(tx: Transaction, monitorId: string): Promise<void> {
  const open = await tx.incident.findMany({ where: { monitorId, resolvedAt: null } });
  for (const incident of open) {
    await closeIncident(tx, incident, 'PAUSED', 'Closed because the monitor was paused', new Date());
  }
}

type NewEvent = Omit<Prisma.IncidentEventCreateManyIncidentInput, 'happenedAt'> & { happenedAt?: Date };

async function openIncident(
  tx: Transaction,
  monitorId: string,
  type: IncidentType,
  startedAt: Date,
  normalMs: number | null,
  peakMs: number | null,
  events: NewEvent[],
): Promise<Incident> {
  return tx.incident.create({
    data: {
      monitorId,
      type,
      startedAt,
      normalMs,
      peakMs,
      events: { createMany: { data: events.map((event) => ({ happenedAt: startedAt, ...event })) } },
    },
  });
}

async function closeIncident(
  tx: Transaction,
  incident: Incident,
  kind: 'RECOVERED' | 'PAUSED',
  message: string,
  now: Date,
): Promise<void> {
  await tx.incident.update({ where: { id: incident.id }, data: { resolvedAt: now } });
  await addEvent(tx, incident, kind, message, now);
}

/** Saves the email we owe the owner. The database allows one of each type for an incident. */
async function createAlert(tx: Transaction, incident: Incident, type: AlertType): Promise<string> {
  const { user } = await tx.monitor.findUniqueOrThrow({
    where: { id: incident.monitorId },
    select: { user: { select: { email: true } } },
  });
  const alert = await tx.alert.create({ data: { incidentId: incident.id, type, recipient: user.email } });
  return alert.id;
}

async function addEvent(
  tx: Transaction,
  incident: Incident,
  kind: NewEvent['kind'],
  message: string,
  happenedAt: Date,
): Promise<void> {
  await tx.incidentEvent.create({ data: { incidentId: incident.id, kind, message, happenedAt } });
}

/**
 * The median of successful checks from the past week, leaving out checks made during any incident,
 * so that a long slowdown can't become the new normal. Null when there are too few checks.
 */
async function findNormalMs(tx: Transaction, monitorId: string): Promise<number | null> {
  const [row] = await tx.$queryRaw<{ count: number; median: number | null }[]>`
    SELECT count(*)::int AS count, percentile_cont(0.5) WITHIN GROUP (ORDER BY response_ms) AS median
    FROM check_results AS result
    WHERE monitor_id = ${monitorId}::uuid
      AND ok
      AND checked_at > now() - make_interval(days => ${rules.normal.days}::int)
      AND NOT EXISTS (
        SELECT 1 FROM incidents
        WHERE incidents.monitor_id = result.monitor_id
          AND result.checked_at >= incidents.started_at
          AND result.checked_at <= coalesce(incidents.resolved_at, 'infinity')
      )`;
  if (!row || row.median === null || row.count < rules.normal.minimumChecks) return null;
  return Math.round(row.median);
}

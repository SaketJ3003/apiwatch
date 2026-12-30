import { Injectable } from '@nestjs/common';
import { config } from '../config.js';
import { PrismaService } from '../database/prisma.service.js';
import { IncidentRecorder } from '../incidents/incident-recorder.js';
import { AlertQueue } from '../alerts/alert-queue.js';
import { runHttpCheck } from './http-check.js';

// Runs one scheduled check from start to finish.
@Injectable()
export class CheckRunner {
  constructor(
    private readonly prisma: PrismaService,
    private readonly incidents: IncidentRecorder,
    private readonly alerts: AlertQueue,
  ) {}

  async run(monitorId: string, scheduledFor: Date): Promise<void> {
    const monitor = await this.prisma.monitor.findUnique({ where: { id: monitorId } });
    if (!monitor || monitor.isPaused) return;

    const checkedAt = new Date();
    const outcome = await runHttpCheck(monitor, config.ALLOWED_PRIVATE_HOSTS);

    const alertIds = await this.prisma.$transaction(async (tx) => {
      // Lock the monitor, so two checks of the same API are saved one after the other.
      // No row means that it was paused or deleted while we waited for the API.
      const active = await tx.$queryRaw<unknown[]>`
        SELECT 1 FROM monitors WHERE id = ${monitorId}::uuid AND NOT is_paused FOR UPDATE`;
      if (active.length === 0) return [];

      // The database allows one result for each scheduled time. A repeated job saves nothing.
      const saved = await tx.checkResult.createMany({
        data: [{ monitorId, scheduledFor, checkedAt, ...outcome }],
        skipDuplicates: true,
      });
      if (saved.count === 0) return [];

      // Same transaction: either the result and its incident changes are all saved, or none are.
      return this.incidents.update(tx, monitorId);
    });
    // Queue the emails only after the transaction is saved, so we never email about something that was undone.
    await this.alerts.add(alertIds);
  }
}

import { Injectable, type OnModuleDestroy } from '@nestjs/common';
import { Queue } from 'bullmq';
import { PrismaService } from '../database/prisma.service.js';
import { connection } from '../queue/check-schedule.js';

export const ALERTS_QUEUE = 'alerts';
export const SEND_ATTEMPTS = 5;

// Emails wait here, so a slow or broken mail server can't hold up the checks.
@Injectable()
export class AlertQueue implements OnModuleDestroy {
  private readonly queue = new Queue(ALERTS_QUEUE, {
    connection,
    defaultJobOptions: {
      attempts: SEND_ATTEMPTS,
      backoff: { type: 'exponential', delay: 10_000 }, // waits 10, 20, 40, then 80 seconds
      removeOnComplete: true,
      removeOnFail: true,
    },
  });

  constructor(private readonly prisma: PrismaService) {}

  /** The alert's id is also the job's id, so adding an alert that is already waiting does nothing. */
  async add(alertIds: string[]): Promise<void> {
    await Promise.all(alertIds.map((id) => this.queue.add('send', {}, { jobId: id })));
  }

  /** Finds alerts that were saved but never queued, for example because we stopped in between. */
  async addMissed(): Promise<void> {
    const missed = await this.prisma.alert.findMany({
      where: { status: 'PENDING', createdAt: { lt: new Date(Date.now() - 60_000) } },
      select: { id: true },
      take: 100,
    });
    await this.add(missed.map((alert) => alert.id));
  }

  async onModuleDestroy(): Promise<void> {
    await this.queue.close();
  }
}

import { Injectable, Logger, type OnApplicationBootstrap, type OnModuleDestroy } from '@nestjs/common';
import { type Job, Worker } from 'bullmq';
import { PrismaService } from '../database/prisma.service.js';
import { CHECKS_QUEUE, CheckSchedule, connection } from '../queue/check-schedule.js';
import { CheckRunner } from './check-runner.js';

const REPAIR_EVERY_MS = 60_000;

// Takes check jobs from the queue and runs them.
@Injectable()
export class CheckWorker implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(CheckWorker.name);
  private worker?: Worker;
  private repairTimer?: NodeJS.Timeout;

  constructor(
    private readonly prisma: PrismaService,
    private readonly schedule: CheckSchedule,
    private readonly runner: CheckRunner,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.repair();
    // A normal timer, not a queue job: if Redis loses its data, its jobs are gone too.
    this.repairTimer = setInterval(() => {
      this.repair().catch((error: Error) => this.logger.error(`Could not repair schedules: ${error.message}`));
    }, REPAIR_EVERY_MS);

    // Checks spend their time waiting for replies, so one worker can run many at once.
    this.worker = new Worker(CHECKS_QUEUE, (job) => this.handle(job), { connection, concurrency: 20 });
    this.worker.on('failed', (job, error) => this.logger.error(`Job ${job?.id} failed: ${error.message}`));
    this.worker.on('error', (error) => this.logger.error(error.message));
    this.logger.log('Ready for checks');
  }

  private async repair(): Promise<void> {
    const repaired = await this.schedule.repair(() => this.prisma.monitor.findMany());
    if (repaired > 0) this.logger.log(`Repaired ${repaired} schedules`);
  }

  private async handle(job: Job): Promise<void> {
    const { monitorId, scheduledFor } = readJobId(job.id ?? '');
    await this.runner.run(monitorId, scheduledFor);
  }

  async onModuleDestroy(): Promise<void> {
    clearInterval(this.repairTimer);
    await this.worker?.close(); // waits for running checks to finish
  }
}

/** BullMQ names a scheduled job "repeat:<scheduler id>:<time in ms>". A retry keeps the same name. */
export function readJobId(jobId: string): { monitorId: string; scheduledFor: Date } {
  const [, monitorId = '', time] = jobId.split(':');
  return { monitorId, scheduledFor: new Date(Number(time)) };
}

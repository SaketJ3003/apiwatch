import { Injectable, Logger, type OnApplicationBootstrap, type OnModuleDestroy } from '@nestjs/common';
import { type Job, Queue, Worker } from 'bullmq';
import { connection } from '../queue/check-schedule.js';
import { StatsService } from './stats.service.js';

const QUEUE = 'maintenance';
const HOUR = 60 * 60 * 1000;

// Regular housekeeping: hourly stats every hour, and deleting old rows every night.
@Injectable()
export class MaintenanceWorker implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(MaintenanceWorker.name);
  private readonly queue = new Queue(QUEUE, { connection });
  private worker?: Worker;

  constructor(private readonly stats: StatsService) {}

  async onApplicationBootstrap(): Promise<void> {
    const options = { opts: { removeOnComplete: true, removeOnFail: 20 } };
    await this.queue.upsertJobScheduler('hourly-stats', { pattern: '1 * * * *' }, options);
    await this.queue.upsertJobScheduler('clean-up', { pattern: '15 3 * * *', tz: 'UTC' }, options);

    this.worker = new Worker(QUEUE, (job) => this.handle(job), { connection });
    this.worker.on('failed', (job, error) => this.logger.error(`Job ${job?.id} failed: ${error.message}`));
    this.worker.on('error', (error) => this.logger.error(error.message));

    // Fill in hours that ended while the worker was off.
    await this.stats.saveHourlyStats(new Date(Date.now() - 14 * 24 * HOUR));
  }

  private async handle(job: Job): Promise<void> {
    if (job.repeatJobKey === 'clean-up') await this.stats.deleteOldRows();
    if (job.repeatJobKey === 'hourly-stats') await this.stats.saveHourlyStats(new Date(Date.now() - 3 * HOUR));
  }

  async onModuleDestroy(): Promise<void> {
    await this.worker?.close();
    await this.queue.close();
  }
}

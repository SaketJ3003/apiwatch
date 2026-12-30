import { Injectable, Logger, type OnApplicationBootstrap, type OnModuleDestroy } from '@nestjs/common';
import { type Job, Queue, Worker } from 'bullmq';
import { AlertQueue } from '../alerts/alert-queue.js';
import { connection } from '../queue/check-schedule.js';
import { StatsService } from './stats.service.js';

const QUEUE = 'maintenance';
const HOUR = 60 * 60 * 1000;

// Regular housekeeping: missed emails every minute, hourly stats every hour, old rows every night.
@Injectable()
export class MaintenanceWorker implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(MaintenanceWorker.name);
  private readonly queue = new Queue(QUEUE, { connection });
  private worker?: Worker;
  private scheduleTimer?: NodeJS.Timeout;

  constructor(
    private readonly stats: StatsService,
    private readonly alerts: AlertQueue,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.schedule();
    // Again now and then, in case Redis lost its data.
    this.scheduleTimer = setInterval(() => {
      this.schedule().catch((error: Error) => this.logger.error(`Could not schedule: ${error.message}`));
    }, HOUR / 4);

    this.worker = new Worker(QUEUE, (job) => this.handle(job), { connection });
    this.worker.on('failed', (job, error) => this.logger.error(`Job ${job?.id} failed: ${error.message}`));
    this.worker.on('error', (error) => this.logger.error(error.message));

    // Fill in hours that ended while the worker was off.
    await this.stats.saveHourlyStats(new Date(Date.now() - 14 * 24 * HOUR));
  }

  private async schedule(): Promise<void> {
    const options = { opts: { removeOnComplete: true, removeOnFail: 20 } };
    await this.queue.upsertJobScheduler('missed-alerts', { pattern: '* * * * *' }, options);
    await this.queue.upsertJobScheduler('hourly-stats', { pattern: '1 * * * *' }, options);
    await this.queue.upsertJobScheduler('clean-up', { pattern: '15 3 * * *', tz: 'UTC' }, options);
  }

  private async handle(job: Job): Promise<void> {
    if (job.repeatJobKey === 'missed-alerts') await this.alerts.addMissed();
    if (job.repeatJobKey === 'clean-up') await this.stats.deleteOldRows();
    if (job.repeatJobKey === 'hourly-stats') await this.stats.saveHourlyStats(new Date(Date.now() - 3 * HOUR));
  }

  async onModuleDestroy(): Promise<void> {
    clearInterval(this.scheduleTimer);
    await this.worker?.close();
    await this.queue.close();
  }
}

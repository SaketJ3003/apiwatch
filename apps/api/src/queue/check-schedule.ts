import { Injectable, type OnModuleDestroy } from '@nestjs/common';
import { Queue } from 'bullmq';
import { config } from '../config.js';

export const CHECKS_QUEUE = 'checks';
export const connection = { url: config.REDIS_URL };

type Schedulable = { id: string; intervalSeconds: number; isPaused: boolean };

// The queue holds one repeating job for each active monitor. The scheduler's id is the monitor's id.
@Injectable()
export class CheckSchedule implements OnModuleDestroy {
  readonly queue = new Queue(CHECKS_QUEUE, {
    connection,
    defaultJobOptions: {
      // These retries are for our own failures, such as the database being down.
      attempts: 3,
      backoff: { type: 'exponential', delay: 1000 },
      removeOnComplete: true,
      removeOnFail: 100,
    },
  });

  /** Makes the queue match the monitor. Call it after every change to a monitor. */
  async update(monitor: Schedulable): Promise<void> {
    if (monitor.isPaused) {
      await this.remove(monitor.id);
    } else {
      await this.queue.upsertJobScheduler(monitor.id, { every: monitor.intervalSeconds * 1000 }, { name: 'check' });
    }
  }

  async remove(monitorId: string): Promise<void> {
    await this.queue.removeJobScheduler(monitorId);
  }

  /**
   * Fixes any difference between the queue and the database. Returns how many schedules it changed.
   * It reads the queue first and the monitors second. The other way round, a monitor added
   * in between would look deleted and lose its schedule.
   */
  async repair(loadMonitors: () => Promise<Schedulable[]>): Promise<number> {
    const schedulers = await this.queue.getJobSchedulers();
    const monitors = await loadMonitors();
    const everyById = new Map(schedulers.map((scheduler) => [scheduler.key, Number(scheduler.every)]));
    let changed = 0;

    for (const monitor of monitors) {
      const wanted = monitor.isPaused ? undefined : monitor.intervalSeconds * 1000;
      if (everyById.get(monitor.id) !== wanted) {
        await this.update(monitor);
        changed++;
      }
      everyById.delete(monitor.id);
    }
    // What is left belongs to monitors that no longer exist.
    for (const id of everyById.keys()) {
      await this.remove(id);
      changed++;
    }
    return changed;
  }

  async onModuleDestroy(): Promise<void> {
    await this.queue.close();
  }
}

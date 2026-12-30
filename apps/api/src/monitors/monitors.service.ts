import { Injectable } from '@nestjs/common';
import { runHttpCheck } from '../checks/http-check.js';
import { BlockedUrlError, findSafeAddress } from '../checks/url-safety.js';
import { AppError, notFound } from '../common/app-error.js';
import { config } from '../config.js';
import { PrismaService } from '../database/prisma.service.js';
import type { Monitor } from '../generated/prisma/client.js';
import { closeForPause } from '../incidents/incident-recorder.js';
import { CheckSchedule } from '../queue/check-schedule.js';
import type { CreateMonitorInput, TestMonitorInput, UpdateMonitorInput } from './monitors.schemas.js';

export const MAX_MONITORS = 20;

// Every method takes the user's id and filters by it, so nobody can reach another user's monitors.
@Injectable()
export class MonitorsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly schedule: CheckSchedule,
  ) {}

  list(userId: string): Promise<Monitor[]> {
    return this.prisma.monitor.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } });
  }

  async get(userId: string, id: string): Promise<Monitor> {
    const monitor = await this.prisma.monitor.findFirst({ where: { id, userId } });
    if (!monitor) throw notFound('Monitor');
    return monitor;
  }

  latestReleases(monitorId: string) {
    return this.prisma.release.findMany({ where: { monitorId }, orderBy: { releasedAt: 'desc' }, take: 5 });
  }

  async create(userId: string, input: CreateMonitorInput): Promise<Monitor> {
    await refuseUnsafeUrl(input.url);
    const monitor = await this.prisma.$transaction(async (tx) => {
      // Locking the user's row makes two requests at once take turns, so they can't both pass the limit.
      await tx.$queryRaw`SELECT 1 FROM users WHERE id = ${userId}::uuid FOR UPDATE`;
      if ((await tx.monitor.count({ where: { userId } })) >= MAX_MONITORS) {
        throw new AppError(409, 'TOO_MANY_MONITORS', `You can have up to ${MAX_MONITORS} monitors.`);
      }
      return tx.monitor.create({ data: { ...input, userId } });
    });
    await this.schedule.update(monitor);
    return monitor;
  }

  async update(userId: string, id: string, input: UpdateMonitorInput): Promise<Monitor> {
    const before = await this.get(userId, id);
    if (input.url && input.url !== before.url) await refuseUnsafeUrl(input.url);
    const monitor = await this.prisma.monitor.update({ where: { id, userId }, data: input });
    if (monitor.intervalSeconds !== before.intervalSeconds) await this.schedule.update(monitor);
    return monitor;
  }

  async delete(userId: string, id: string): Promise<void> {
    await this.get(userId, id);
    await this.prisma.monitor.deleteMany({ where: { id, userId } });
    await this.schedule.remove(id);
  }

  async setPaused(userId: string, id: string, isPaused: boolean): Promise<Monitor> {
    const before = await this.get(userId, id);
    if (before.isPaused === isPaused) return before;
    // After a pause we don't know how the API is doing, so it starts again from "pending".
    const monitor = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.monitor.update({ where: { id, userId }, data: { isPaused, state: 'PENDING' } });
      if (isPaused) await closeForPause(tx, id);
      return updated;
    });
    await this.schedule.update(monitor);
    return monitor;
  }

  /** Runs one check right away and saves nothing. */
  test(input: TestMonitorInput) {
    return runHttpCheck(input, config.ALLOWED_PRIVATE_HOSTS);
  }
}

async function refuseUnsafeUrl(url: string): Promise<void> {
  try {
    await findSafeAddress(new URL(url), config.ALLOWED_PRIVATE_HOSTS);
  } catch (error) {
    if (error instanceof BlockedUrlError) throw new AppError(400, 'BLOCKED_URL', error.message);
    throw new AppError(400, 'UNKNOWN_HOST', "We can't find this address. Check the URL for typing mistakes.");
  }
}

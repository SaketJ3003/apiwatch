import { Injectable } from '@nestjs/common';
import { AppError, notFound } from '../common/app-error.js';
import { PrismaService } from '../database/prisma.service.js';
import type { Monitor } from '../generated/prisma/client.js';
import type { CreateMonitorInput, UpdateMonitorInput } from './monitors.schemas.js';

export const MAX_MONITORS = 20;

// Every method takes the user's id and filters by it, so nobody can reach another user's monitors.
@Injectable()
export class MonitorsService {
  constructor(private readonly prisma: PrismaService) {}

  list(userId: string): Promise<Monitor[]> {
    return this.prisma.monitor.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } });
  }

  async get(userId: string, id: string): Promise<Monitor> {
    const monitor = await this.prisma.monitor.findFirst({ where: { id, userId } });
    if (!monitor) throw notFound('Monitor');
    return monitor;
  }

  create(userId: string, input: CreateMonitorInput): Promise<Monitor> {
    return this.prisma.$transaction(async (tx) => {
      // Locking the user's row makes two requests at once take turns, so they can't both pass the limit.
      await tx.$queryRaw`SELECT 1 FROM users WHERE id = ${userId}::uuid FOR UPDATE`;
      if ((await tx.monitor.count({ where: { userId } })) >= MAX_MONITORS) {
        throw new AppError(409, 'TOO_MANY_MONITORS', `You can have up to ${MAX_MONITORS} monitors.`);
      }
      return tx.monitor.create({ data: { ...input, userId } });
    });
  }

  async update(userId: string, id: string, input: UpdateMonitorInput): Promise<Monitor> {
    await this.get(userId, id);
    return this.prisma.monitor.update({ where: { id, userId }, data: input });
  }

  async delete(userId: string, id: string): Promise<void> {
    await this.get(userId, id);
    await this.prisma.monitor.deleteMany({ where: { id, userId } });
  }
}

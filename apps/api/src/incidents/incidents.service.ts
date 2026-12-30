import { Injectable } from '@nestjs/common';
import { config } from '../config.js';
import { notFound } from '../common/app-error.js';
import { PrismaService } from '../database/prisma.service.js';
import { StatsService } from '../stats/stats.service.js';
import type { ListIncidentsInput } from './incidents.schemas.js';

const HALF_HOUR = 30 * 60 * 1000;
const LIST_SIZE = 100;

// Incidents belong to a monitor, so every query filters by the monitor's owner.
@Injectable()
export class IncidentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly stats: StatsService,
  ) {}

  list(userId: string, { status, type, monitorId }: ListIncidentsInput) {
    return this.prisma.incident.findMany({
      where: {
        monitor: { userId },
        monitorId,
        type,
        resolvedAt: status === 'open' ? null : status === 'resolved' ? { not: null } : undefined,
      },
      include: {
        monitor: { select: { name: true } },
        suggestions: { where: { cause: { not: null } }, orderBy: { createdAt: 'desc' }, take: 1, select: { cause: true } },
      },
      orderBy: { startedAt: 'desc' },
      take: LIST_SIZE,
    });
  }

  async get(userId: string, id: string) {
    const incident = await this.prisma.incident.findFirst({
      where: { id, monitor: { userId } },
      include: {
        monitor: { select: { name: true, state: true, isPaused: true, limitMs: true } },
        events: { orderBy: [{ happenedAt: 'asc' }, { id: 'asc' }] },
        suggestions: { orderBy: { createdAt: 'desc' }, take: 1 },
      },
    });
    if (!incident) throw notFound('Incident');

    const { monitorId, startedAt, resolvedAt } = incident;
    const end = resolvedAt ?? new Date();
    const [related, latest, points] = await Promise.all([
      // The other kind of incident, open at the same time.
      this.prisma.incident.findMany({
        where: {
          monitorId,
          id: { not: id },
          startedAt: { lte: end },
          OR: [{ resolvedAt: null }, { resolvedAt: { gte: startedAt } }],
        },
        select: { id: true, type: true },
      }),
      this.prisma.checkResult.findFirst({
        where: { monitorId, ok: true, checkedAt: { lte: end } },
        orderBy: { checkedAt: 'desc' },
        select: { responseMs: true },
      }),
      // Half an hour of calm before the trouble makes the change easy to see.
      this.stats.chartBetween(monitorId, new Date(startedAt.getTime() - HALF_HOUR), end),
    ]);
    return { ...incident, related, latestMs: latest?.responseMs ?? null, points, isAiAvailable: Boolean(config.GROQ_API_KEY) };
  }

  async addNote(userId: string, id: string, message: string) {
    const incident = await this.prisma.incident.findFirst({ where: { id, monitor: { userId } } });
    if (!incident) throw notFound('Incident');
    return this.prisma.incidentEvent.create({
      data: { incidentId: id, kind: 'NOTE', message, happenedAt: new Date() },
    });
  }
}

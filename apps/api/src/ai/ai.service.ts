import { Inject, Injectable, Logger } from '@nestjs/common';
import { AppError, notFound } from '../common/app-error.js';
import { PrismaService } from '../database/prisma.service.js';
import type { Incident } from '../generated/prisma/client.js';
import { AI_PROVIDER, type AiProvider } from './ai-provider.js';
import type { ReleaseInput, VerdictInput } from './ai.schemas.js';
import { buildEvidence, type Evidence } from './evidence.js';
import { splitLines } from './log-groups.js';
import { redact } from './redact.js';
import { writeReport } from './report.js';
import { suggestCause } from './suggest-cause.js';

const DAY = 24 * 60 * 60_000;
// The free AI plan allows about 100 questions a day for everyone together.
export const DAILY_LIMIT = 20;

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(AI_PROVIDER) private readonly ai: AiProvider | null,
  ) {}

  async addRelease(userId: string, monitorId: string, input: ReleaseInput) {
    const monitor = await this.prisma.monitor.findFirst({ where: { id: monitorId, userId } });
    if (!monitor) throw notFound('Monitor');
    return this.prisma.release.create({ data: { ...input, monitorId } });
  }

  async addLogs(userId: string, incidentId: string, text: string) {
    await this.findIncident(userId, incidentId);
    const redactedText = redact(text);
    const lineCount = splitLines(redactedText).length;
    await this.prisma.logUpload.create({ data: { incidentId, redactedText, lineCount } });
    return { lineCount };
  }

  async analyse(userId: string, incidentId: string) {
    const incident = await this.findIncident(userId, incidentId);
    if (!this.ai) throw new AppError(503, 'AI_OFF', 'AI suggestions are turned off here.');

    const usedToday = await this.prisma.aiSuggestion.count({
      where: { incident: { monitor: { userId } }, createdAt: { gt: new Date(Date.now() - DAY) } },
    });
    if (usedToday >= DAILY_LIMIT) {
      throw new AppError(429, 'AI_LIMIT', `You can ask for ${DAILY_LIMIT} suggestions a day. Try again tomorrow.`);
    }

    const evidence = await this.collectEvidence(userId, incident);
    const suggestion = await suggestCause(this.ai, evidence).catch((error: Error) => {
      this.logger.warn(`No suggestion: ${error.message}`);
      throw new AppError(502, 'AI_FAILED', "The AI didn't give a usable answer. Try again in a few minutes.");
    });
    return this.prisma.aiSuggestion.create({
      data: {
        incidentId,
        cause: suggestion.cause,
        checkFirst: suggestion.checkFirst,
        evidence: evidence.map((item) => ({ ...item, used: suggestion.usedIds.includes(item.id) })),
      },
    });
  }

  async setVerdict(userId: string, suggestionId: string, { verdict }: VerdictInput) {
    const { count } = await this.prisma.aiSuggestion.updateMany({
      where: { id: suggestionId, incident: { monitor: { userId } } },
      data: { verdict },
    });
    if (count === 0) throw notFound('Suggestion');
    return { verdict };
  }

  async report(userId: string, incidentId: string) {
    const incident = await this.prisma.incident.findFirst({
      where: { id: incidentId, monitor: { userId } },
      include: {
        monitor: { select: { name: true } },
        events: { orderBy: [{ happenedAt: 'asc' }, { id: 'asc' }] },
        suggestions: { orderBy: { createdAt: 'desc' }, take: 1 },
      },
    });
    if (!incident) throw notFound('Incident');
    return { text: writeReport(incident) };
  }

  private async findIncident(userId: string, id: string) {
    const incident = await this.prisma.incident.findFirst({
      where: { id, monitor: { userId } },
      include: { monitor: { select: { name: true } } },
    });
    if (!incident) throw notFound('Incident');
    return incident;
  }

  /** Ordinary code finds every fact. The AI only gets the finished list. */
  private async collectEvidence(userId: string, incident: Incident & { monitor: { name: string } }): Promise<Evidence[]> {
    const { id, monitorId, startedAt } = incident;
    const endedAt = incident.resolvedAt ?? new Date();
    const during = { gte: startedAt, lte: endedAt };

    const [failures, releases, upload, total, inTrouble] = await Promise.all([
      this.prisma.checkResult.groupBy({
        by: ['errorType'],
        where: { monitorId, ok: false, checkedAt: during },
        _count: true,
      }),
      this.prisma.release.findMany({
        where: { monitorId, releasedAt: { gte: new Date(startedAt.getTime() - DAY), lte: endedAt } },
        orderBy: { releasedAt: 'desc' },
        take: 5,
      }),
      this.prisma.logUpload.findFirst({ where: { incidentId: id }, orderBy: { createdAt: 'desc' } }),
      this.prisma.monitor.count({ where: { userId, id: { not: monitorId }, isPaused: false } }),
      this.prisma.monitor.findMany({
        where: {
          userId,
          id: { not: monitorId },
          isPaused: false,
          incidents: { some: { startedAt: { lte: endedAt }, OR: [{ resolvedAt: null }, { resolvedAt: { gte: startedAt } }] } },
        },
        select: { name: true },
      }),
    ]);

    return buildEvidence({
      ...incident,
      monitorName: incident.monitor.name,
      failures: failures.flatMap(({ errorType, _count }) => (errorType ? [{ reason: errorType, count: _count }] : [])),
      releases,
      logs: upload?.redactedText ?? null,
      otherMonitors: { total, inTrouble: inTrouble.map(({ name }) => name) },
    });
  }
}

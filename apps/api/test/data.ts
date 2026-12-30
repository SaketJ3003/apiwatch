import { randomUUID } from 'node:crypto';
import type { PrismaService } from '../src/database/prisma.service.js';
import type { Monitor } from '../src/generated/prisma/client.js';

const MINUTE = 60_000;

export async function addMonitor(prisma: PrismaService, data: { userId?: string; name?: string; isPublic?: boolean } = {}) {
  const userId =
    data.userId ??
    (await prisma.user.create({ data: { email: `${randomUUID()}@example.com`, name: 'Riya', passwordHash: '' } })).id;
  return prisma.monitor.create({ data: { name: 'Payments API', url: 'https://93.184.215.14/', ...data, userId } });
}

/** Saves one check a minute, oldest first and ending now. "x" is a failed check. */
export async function addHistory(prisma: PrismaService, monitor: Monitor, times: (number | 'x')[], endsAt = Date.now()) {
  await prisma.checkResult.createMany({
    data: times.map((time, i) => {
      const checkedAt = new Date(endsAt - (times.length - i) * MINUTE);
      return time === 'x'
        ? { monitorId: monitor.id, scheduledFor: checkedAt, checkedAt, ok: false, errorType: 'TIMEOUT' as const }
        : { monitorId: monitor.id, scheduledFor: checkedAt, checkedAt, ok: true, statusCode: 200, responseMs: time };
    }),
  });
}

export const times = (count: number, ms: number) => Array<number>(count).fill(ms);

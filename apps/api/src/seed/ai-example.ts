import type { INestApplicationContext } from '@nestjs/common';
import { AiService } from '../ai/ai.service.js';
import { config } from '../config.js';
import { PrismaService } from '../database/prisma.service.js';

const sampleLogs = [
  ...Array<string>(46).fill('ERROR query timed out after 3000 ms: SELECT * FROM products WHERE name ILIKE $1'),
  ...Array<string>(14).fill('INFO search finished'),
].join('\n');

/**
 * Gives the demo's slow Search API incident a release and some logs, then asks the real AI about it.
 * Does nothing without a key or when the example is already there. The demo works without it.
 */
export async function addAiExample(app: INestApplicationContext): Promise<void> {
  if (!config.GROQ_API_KEY) return;
  const incident = await app.get(PrismaService).incident.findFirst({
    where: { type: 'SLOW', monitor: { name: 'Search API', user: { isDemo: true } }, suggestions: { none: {} } },
    include: { monitor: true, logUploads: true },
  });
  if (!incident) return;
  const { id, monitorId, startedAt, monitor, logUploads } = incident;

  const ai = app.get(AiService);
  if (logUploads.length === 0) {
    const releasedAt = new Date(startedAt.getTime() - 4 * 60_000);
    await ai.addRelease(monitor.userId, monitorId, { version: 'v2.3', releasedAt, note: 'Search inside product names' });
    await ai.addLogs(monitor.userId, id, sampleLogs);
  }
  await ai.analyse(monitor.userId, id).catch((error: Error) => console.warn(`No AI example yet: ${error.message}`));
}

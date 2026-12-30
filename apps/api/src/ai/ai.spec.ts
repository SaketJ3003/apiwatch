import type { INestApplication } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addMonitor } from '../../test/data.js';
import { logInNewUser, startTestApp } from '../../test/test-app.js';
import { PrismaService } from '../database/prisma.service.js';
import type { Question } from './ai-provider.js';
import { DAILY_LIMIT } from './ai.service.js';

const ask = vi.fn<(question: Question) => Promise<string>>();
const answer = { enough_evidence: true, cause: 'The database has no free connections', check_first: 'The connection pool', evidence_ids: ['E1'] };

describe('AI suggestions', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  // A new app for each test, because the app counts AI questions per minute.
  beforeEach(async () => {
    ask.mockReset().mockResolvedValue(JSON.stringify(answer));
    app = await startTestApp({ ask });
    prisma = app.get(PrismaService);
  });
  afterEach(() => app.close());

  async function setUp(options?: { isDemo: boolean }) {
    const client = await logInNewUser(app, options);
    const monitor = await addMonitor(prisma, { userId: client.user.id });
    const startedAt = new Date(Date.now() - 10 * 60_000);
    const incident = await prisma.incident.create({
      data: { monitorId: monitor.id, type: 'SLOW', startedAt, normalMs: 200, peakMs: 600 },
    });
    return { ...client, monitor, incident, startedAt };
  }

  it('collects evidence, removes secrets, and saves the suggestion', async () => {
    const { send, monitor, incident, startedAt } = await setUp();
    const releasedAt = new Date(startedAt.getTime() - 4 * 60_000).toISOString();
    expect((await send('post', `/monitors/${monitor.id}/releases`).send({ version: 'v2.3', releasedAt })).status).toBe(201);
    const text = 'ERROR database timeout password=hunter2 for riya@example.com\nINFO ok';
    expect((await send('post', `/incidents/${incident.id}/logs`).send({ text })).body).toEqual({ lineCount: 2 });

    const saved = await prisma.logUpload.findFirstOrThrow({ where: { incidentId: incident.id } });
    expect(saved.redactedText).toBe('ERROR database timeout password=[secret] for [email]\nINFO ok');

    expect((await send('post', `/incidents/${incident.id}/analyse`)).body).toMatchObject({ cause: answer.cause, verdict: 'NONE' });
    const question = ask.mock.calls[0]?.[0];
    expect(question?.data).toContain('Release v2.3 came out 4 minutes before');
    expect(question?.data).toContain('1 of 2 log lines (50%)');
    expect(question?.data).not.toMatch(/hunter2|riya@/);
    expect(question?.instructions).not.toContain('database timeout'); // logs stay out of the instructions

    const { body } = await send('get', `/incidents/${incident.id}`);
    expect(body.suggestions[0].evidence[0]).toMatchObject({ id: 'E1', used: true });
    expect(body.suggestions[0].evidence[1]).toMatchObject({ id: 'E2', used: false });
  });

  it('keeps the rest working when the AI fails or gives nonsense', async () => {
    const { send, incident } = await setUp();
    ask.mockRejectedValueOnce(new Error('no connection'));
    expect((await send('post', `/incidents/${incident.id}/analyse`)).body.code).toBe('AI_FAILED');
    ask.mockResolvedValue('nonsense');
    expect((await send('post', `/incidents/${incident.id}/analyse`)).status).toBe(502);
    expect((await send('get', `/incidents/${incident.id}`)).body.suggestions).toEqual([]);
  });

  it('uses the verdict in the report', async () => {
    const { send, incident } = await setUp();
    const { id } = (await send('post', `/incidents/${incident.id}/analyse`)).body;
    const report = async () => (await send('post', `/incidents/${incident.id}/report`)).body.text;
    expect(await report()).toContain(`Suggested by AI, not confirmed: ${answer.cause}`);
    await send('patch', `/ai-suggestions/${id}`).send({ verdict: 'RIGHT' });
    expect(await report()).toContain(`## Cause\n\n${answer.cause}`);
    await send('patch', `/ai-suggestions/${id}`).send({ verdict: 'WRONG' });
    expect(await report()).not.toContain(answer.cause);
  });

  it("does not let users reach each other's data", async () => {
    const riya = await setUp();
    const other = await logInNewUser(app);
    const { id } = (await riya.send('post', `/incidents/${riya.incident.id}/analyse`)).body;
    const replies = await Promise.all([
      other.send('post', `/monitors/${riya.monitor.id}/releases`).send({ version: 'v1', releasedAt: new Date().toISOString() }),
      other.send('post', `/incidents/${riya.incident.id}/logs`).send({ text: 'x' }),
      other.send('post', `/incidents/${riya.incident.id}/analyse`),
      other.send('post', `/incidents/${riya.incident.id}/report`),
      other.send('patch', `/ai-suggestions/${id}`).send({ verdict: 'WRONG' }),
    ]);
    expect(replies.map(({ status }) => status)).toEqual([404, 404, 404, 404, 404]);
  });

  it('allows 5 questions a minute', async () => {
    const { send, incident } = await setUp();
    const statuses: number[] = [];
    for (let i = 0; i < 6; i++) statuses.push((await send('post', `/incidents/${incident.id}/analyse`)).status);
    expect(statuses).toEqual([201, 201, 201, 201, 201, 429]);
  });

  it('stops at the daily limit', async () => {
    const { send, incident } = await setUp();
    await prisma.aiSuggestion.createMany({
      data: Array.from({ length: DAILY_LIMIT }, () => ({ incidentId: incident.id, checkFirst: '', evidence: [] })),
    });
    expect((await send('post', `/incidents/${incident.id}/analyse`)).body.code).toBe('AI_LIMIT');
    expect(ask).not.toHaveBeenCalled();
  });

  it('lets the demo account read a report but not use the AI', async () => {
    const { send, incident } = await setUp({ isDemo: true });
    expect((await send('post', `/incidents/${incident.id}/report`)).status).toBe(200);
    expect((await send('post', `/incidents/${incident.id}/analyse`)).status).toBe(403);
  });
});

it('works without an AI key', async () => {
  const app = await startTestApp(null);
  const { user, send } = await logInNewUser(app);
  const prisma = app.get(PrismaService);
  const monitor = await addMonitor(prisma, { userId: user.id });
  const incident = await prisma.incident.create({ data: { monitorId: monitor.id, type: 'DOWN', startedAt: new Date() } });
  expect((await send('post', `/incidents/${incident.id}/analyse`)).body.code).toBe('AI_OFF');
  expect((await send('post', `/incidents/${incident.id}/report`)).status).toBe(200);
  expect((await send('get', `/incidents/${incident.id}`)).status).toBe(200);
  await app.close();
});

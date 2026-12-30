import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addHistory, addMonitor } from '../../test/data.js';
import { logInNewUser, startTestApp } from '../../test/test-app.js';
import { PrismaService } from '../database/prisma.service.js';

describe('status page', () => {
  let app: INestApplication;
  beforeAll(async () => {
    app = await startTestApp();
  });
  afterAll(() => app.close());

  const newSlug = () => `shop-${randomUUID().slice(0, 8)}`;
  const visit = (slug: string) => request(app.getHttpServer()).get(`/api/public/status/${slug}`);

  it('shows visitors only public monitors, without URLs or error details', async () => {
    const { user, send } = await logInNewUser(app);
    const prisma = app.get(PrismaService);
    const shown = await addMonitor(prisma, { userId: user.id, name: 'Payments API', isPublic: true });
    await addMonitor(prisma, { userId: user.id, name: 'Secret API' });
    await addHistory(prisma, shown, [200, 200, 200, 'x']);

    const slug = newSlug();
    expect((await send('put', '/status-page').send({ title: 'My shop', slug })).status).toBe(200);
    // toEqual fails if the reply has any extra field.
    expect((await visit(slug)).body).toEqual({
      title: 'My shop',
      monitors: [{ name: 'Payments API', state: 'PENDING', uptime30d: 75 }],
    });
  });

  it('gives each user their own page', async () => {
    const riya = await logInNewUser(app);
    const other = await logInNewUser(app);
    const slug = newSlug();
    await riya.send('put', '/status-page').send({ title: 'My shop', slug });
    expect((await riya.send('get', '/status-page')).body).toEqual({ title: 'My shop', slug });
    expect((await other.send('get', '/status-page')).body).toEqual({ title: '', slug: '' });

    const taken = await other.send('put', '/status-page').send({ title: 'Mine now', slug });
    expect(taken.status).toBe(409);
    expect(taken.body.code).toBe('ADDRESS_TAKEN');
    expect((await visit(slug)).body.title).toBe('My shop');
  });

  it.each(['no spaces', 'a/b', '-shop', 'ab'])('refuses the address "%s"', async (slug) => {
    const { send } = await logInNewUser(app);
    expect((await send('put', '/status-page').send({ title: 'My shop', slug })).status).toBe(400);
  });

  it('does not let the demo account change its page', async () => {
    const { send } = await logInNewUser(app, { isDemo: true });
    expect((await send('put', '/status-page').send({ title: 'Oops', slug: newSlug() })).status).toBe(403);
  });

  it('returns 404 for a page that does not exist', async () => {
    expect((await visit('nothing-here')).status).toBe(404);
  });
});

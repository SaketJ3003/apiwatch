import type { INestApplication } from '@nestjs/common';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { logInNewUser, startTestApp } from '../../test/test-app.js';
import { MAX_MONITORS } from './monitors.service.js';

const payments = { name: 'Payments API', url: 'https://example.com/payments' };

describe('monitors', () => {
  let app: INestApplication;
  beforeAll(async () => {
    app = await startTestApp();
  });
  afterAll(() => app.close());

  it('adds, edits and deletes a monitor', async () => {
    const { send } = await logInNewUser(app);
    const created = await send('post', '/monitors').send(payments);
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ ...payments, method: 'GET', expectedStatus: 200, intervalSeconds: 60, state: 'PENDING' });
    expect(created.body).not.toHaveProperty('userId');

    const path = `/monitors/${created.body.id}`;
    const edited = await send('patch', path).send({ name: 'Billing API' });
    expect(edited.body).toMatchObject({ name: 'Billing API', url: payments.url });

    expect((await send('delete', path)).status).toBe(204);
    expect((await send('get', path)).status).toBe(404);
  });

  it("hides one user's monitors from another user", async () => {
    const riya = await logInNewUser(app);
    const other = await logInNewUser(app);
    const { id } = (await riya.send('post', '/monitors').send(payments)).body;

    expect((await other.send('get', '/monitors')).body).toEqual([]);
    expect((await other.send('get', `/monitors/${id}`)).status).toBe(404);
    expect((await other.send('patch', `/monitors/${id}`).send({ name: 'Mine now' })).status).toBe(404);
    expect((await other.send('delete', `/monitors/${id}`)).status).toBe(404);

    expect((await riya.send('get', `/monitors/${id}`)).body.name).toBe(payments.name);
  });

  it("ignores another user's id sent in the body", async () => {
    const riya = await logInNewUser(app);
    const other = await logInNewUser(app);
    await other.send('post', '/monitors').send({ ...payments, userId: riya.user.id });
    expect((await riya.send('get', '/monitors')).body).toEqual([]);
  });

  it.each([
    ['an address that is not http', { url: 'ftp://example.com' }],
    ['a script address', { url: 'javascript:alert(1)' }],
    ['a password in the address', { url: 'https://me:secret@example.com' }],
    ['checks more often than every 60 seconds', { intervalSeconds: 5 }],
    ['an empty name', { name: '  ' }],
  ])('refuses %s', async (_, change) => {
    const { send } = await logInNewUser(app);
    const response = await send('post', '/monitors').send({ ...payments, ...change });
    expect(response.status).toBe(400);
    expect(response.body.code).toBe('INVALID_INPUT');
  });

  it(`allows ${MAX_MONITORS} monitors, even when many requests arrive at once`, async () => {
    const { send } = await logInNewUser(app);
    const requests = Array.from({ length: MAX_MONITORS + 3 }, () => send('post', '/monitors').send(payments));
    const statuses = (await Promise.all(requests)).map((response) => response.status);
    expect(statuses.filter((status) => status === 201)).toHaveLength(MAX_MONITORS);
    expect(statuses.filter((status) => status === 409)).toHaveLength(3);
  });

  it('lets the demo account look but not change anything', async () => {
    const { send } = await logInNewUser(app, { isDemo: true });
    expect((await send('get', '/monitors')).status).toBe(200);
    expect((await send('post', '/monitors').send(payments)).body.code).toBe('DEMO_READ_ONLY');
  });
});

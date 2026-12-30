import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { logInNewUser, startTestApp } from '../../test/test-app.js';
import { config } from '../config.js';
import { PrismaService } from '../database/prisma.service.js';

describe('login', () => {
  const password = 'correct horse battery';
  let app: INestApplication;
  const post = (path: string, body: object, origin = config.WEB_ORIGIN) =>
    request(app.getHttpServer()).post(`/api/auth/${path}`).set('Origin', origin).send(body);

  // A new app for each test, so one test can't use up another test's rate limit.
  beforeEach(async () => {
    await app?.close();
    app = await startTestApp();
  });
  afterAll(() => app.close());

  it('signs up, stays logged in and logs out', async () => {
    const email = `${randomUUID()}@example.com`;
    const signup = await post('signup', { name: 'Riya', email: email.toUpperCase(), password });
    expect(signup.status).toBe(201);
    expect(signup.body).toEqual({ id: expect.any(String), name: 'Riya', email, isDemo: false });

    const setCookie = signup.headers['set-cookie']?.[0] ?? '';
    expect(setCookie).toMatch(/HttpOnly/);
    expect(setCookie).toMatch(/Secure/);
    expect(setCookie).toMatch(/SameSite=Lax/);

    const cookie = setCookie.split(';')[0] ?? '';
    const me = () => request(app.getHttpServer()).get('/api/auth/me').set('Cookie', cookie);
    expect((await me()).body.email).toBe(email);

    expect((await post('logout', {}).set('Cookie', cookie)).status).toBe(204);
    expect((await me()).status).toBe(401);
  });

  it('stores neither the password nor the session token', async () => {
    const email = `${randomUUID()}@example.com`;
    const signup = await post('signup', { name: 'Riya', email, password });
    const token = signup.headers['set-cookie']?.[0]?.split(';')[0]?.split('=')[1] ?? '';
    const user = await app.get(PrismaService).user.findUniqueOrThrow({ where: { email }, include: { sessions: true } });

    expect(token).not.toBe('');
    expect(JSON.stringify(user)).not.toContain(password);
    expect(JSON.stringify(user)).not.toContain(token);
  });

  it('gives the same answer for a wrong password and an unknown email', async () => {
    const email = `${randomUUID()}@example.com`;
    await post('signup', { name: 'Riya', email, password });

    const wrongPassword = await post('login', { email, password: 'not the password' });
    const unknownEmail = await post('login', { email: `${randomUUID()}@example.com`, password });
    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.body).toEqual(wrongPassword.body);
    expect((await post('login', { email, password })).status).toBe(200);
  });

  it('refuses a second account with the same email', async () => {
    const body = { name: 'Riya', email: `${randomUUID()}@example.com`, password };
    await post('signup', body);
    expect((await post('signup', body)).body.code).toBe('EMAIL_TAKEN');
  });

  it('explains bad input in the standard error shape', async () => {
    const response = await post('signup', { name: 'Riya', email: 'nope', password });
    expect(response.status).toBe(400);
    expect(response.body).toEqual({ code: 'INVALID_INPUT', message: 'Enter a valid email address' });
  });

  it('refuses requests that come from another site', async () => {
    const response = await post('login', { email: 'a@example.com', password }, 'https://evil.example');
    expect(response.body.code).toBe('WRONG_ORIGIN');
  });

  it('limits how often someone can try to log in', async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 11; i++) {
      statuses.push((await post('login', { email: 'nobody@example.com', password })).status);
    }
    expect(statuses.slice(0, 10)).toEqual(Array(10).fill(401));
    expect(statuses[10]).toBe(429);
  });

  it('refuses an expired session', async () => {
    const { user, send } = await logInNewUser(app);
    expect((await send('get', '/auth/me')).status).toBe(200);
    await app.get(PrismaService).session.updateMany({ where: { userId: user.id }, data: { expiresAt: new Date(0) } });
    expect((await send('get', '/auth/me')).status).toBe(401);
  });
});

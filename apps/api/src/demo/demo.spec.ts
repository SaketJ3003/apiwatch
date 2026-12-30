import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { logInNewUser, startTestApp } from '../../test/test-app.js';
import { config } from '../config.js';
import { sampleMonitors, sampleResults } from '../seed/sample-data.js';

describe('demo', () => {
  let app: INestApplication;
  beforeAll(async () => {
    app = await startTestApp();
  });
  afterAll(() => app.close());

  it('logs visitors in to the demo account without a password', async () => {
    await logInNewUser(app, { isDemo: true });
    const response = await request(app.getHttpServer()).post('/api/auth/demo').set('Origin', config.WEB_ORIGIN);
    expect(response.body).toMatchObject({ isDemo: true });
    expect(response.headers['set-cookie']).toBeDefined();
  });

  it('keeps the demo buttons away from normal users', async () => {
    const { send } = await logInNewUser(app);
    expect((await send('post', '/demo/down')).status).toBe(404);
  });

  it('makes a week of sample checks, one a minute', () => {
    const orders = sampleMonitors[0];
    if (!orders) throw new Error('No sample monitors');
    const results = sampleResults('id', orders, Date.now());
    expect(results).toHaveLength(7 * 24 * 60);
    expect(results.filter((result) => !result.ok)).toHaveLength(7);
  });
});

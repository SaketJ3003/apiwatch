import { createServer, type RequestListener, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { type CheckTarget, runHttpCheck } from './http-check.js';

describe('runHttpCheck', () => {
  let server: Server | undefined;
  afterEach(() => {
    server?.closeAllConnections();
    server?.close();
  });

  async function check(reply: RequestListener, change: Partial<CheckTarget> = {}) {
    server = createServer(reply);
    await new Promise<void>((resolve) => server?.listen(0, '127.0.0.1', resolve));
    const host = `127.0.0.1:${(server.address() as AddressInfo).port}`;
    const target: CheckTarget = { url: `http://${host}/`, method: 'GET', expectedStatus: 200, timeoutMs: 2000, ...change };
    return runHttpCheck(target, [host]);
  }

  it('measures a good reply', async () => {
    const outcome = await check((_, response) => setTimeout(() => response.end('ok'), 100));
    expect(outcome).toMatchObject({ ok: true, statusCode: 200, errorType: null });
    expect(outcome.responseMs).toBeGreaterThanOrEqual(95);
  });

  it('fails when the status code is not the expected one', async () => {
    const outcome = await check((_, response) => response.writeHead(500).end());
    expect(outcome).toMatchObject({ ok: false, statusCode: 500, errorType: 'WRONG_STATUS' });
  });

  it('gives up after the timeout, even if the reply has started', async () => {
    const outcome = await check((_, response) => response.write('never finishes'), { timeoutMs: 200 });
    expect(outcome).toEqual({ ok: false, statusCode: null, responseMs: null, errorType: 'TIMEOUT' });
  });

  it('does not follow redirects', async () => {
    let requests = 0;
    const outcome = await check((_, response) => {
      requests++;
      response.writeHead(302, { Location: '/private' }).end();
    });
    expect(outcome.statusCode).toBe(302);
    expect(requests).toBe(1);
  });

  it('stops reading a very large reply', async () => {
    let sent = 0;
    const outcome = await check((_, response) => {
      const chunk = Buffer.alloc(64 * 1024);
      const sendMore = () => {
        while (!response.destroyed && sent < 200 * 1024 * 1024) {
          sent += chunk.length;
          if (!response.write(chunk)) return void response.once('drain', sendMore);
        }
        response.end();
      };
      sendMore();
    });
    expect(outcome.ok).toBe(true);
    expect(sent).toBeLessThan(50 * 1024 * 1024);
  });

  it('names a refused connection', async () => {
    const outcome = await runHttpCheck(
      { url: 'http://127.0.0.1:1/', method: 'GET', expectedStatus: 200, timeoutMs: 5000 },
      ['127.0.0.1:1'],
    );
    expect(outcome.errorType).toBe('CONNECTION');
  });
});

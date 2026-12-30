import http from 'node:http';
import https from 'node:https';
import type { LookupFunction } from 'node:net';
import type { CheckError, HttpMethod } from '../generated/prisma/client.js';
import { BlockedUrlError, findSafeAddress, type SafeAddress } from './url-safety.js';

const MAX_BODY_BYTES = 1024 * 1024;

export type CheckTarget = { url: string; method: HttpMethod; expectedStatus: number; timeoutMs: number };

export type CheckOutcome = {
  ok: boolean;
  statusCode: number | null;
  responseMs: number | null;
  errorType: CheckError | null;
};

/** Calls the API once. A failure is a normal outcome here, so this never throws. */
export async function runHttpCheck(target: CheckTarget, allowedPrivateHosts: string[]): Promise<CheckOutcome> {
  const startedAt = performance.now();
  const giveUp = AbortSignal.timeout(target.timeoutMs);
  try {
    const url = new URL(target.url);
    const address = await stopWhen(giveUp, findSafeAddress(url, allowedPrivateHosts));
    const statusCode = await sendRequest(url, target.method, address, giveUp);
    const responseMs = Math.round(performance.now() - startedAt);
    const ok = statusCode === target.expectedStatus;
    return { ok, statusCode, responseMs, errorType: ok ? null : 'WRONG_STATUS' };
  } catch (error) {
    const errorType = giveUp.aborted ? 'TIMEOUT' : nameError(error);
    return { ok: false, statusCode: null, responseMs: null, errorType };
  }
}

function sendRequest(url: URL, method: HttpMethod, address: SafeAddress, signal: AbortSignal): Promise<number> {
  // Node asks this function for the address. We give back the one we checked, so a second
  // DNS lookup can't swap in a private address after the check.
  const useCheckedAddress: LookupFunction = (_host, options, callback) => {
    if (options.all) callback(null, [address]);
    else callback(null, address.address, address.family);
  };

  return new Promise((resolve, reject) => {
    const client = url.protocol === 'https:' ? https : http;
    const headers = { 'User-Agent': 'APIWatch', Accept: '*/*' };
    // Node's http client does not follow redirects, so a public URL can't send us to a private one.
    const request = client.request(url, { method, headers, signal, agent: false, lookup: useCheckedAddress });
    request.on('error', reject);
    request.on('response', (response) => {
      const finish = () => resolve(response.statusCode ?? 0);
      let bytes = 0;
      response.on('data', (chunk: Buffer) => {
        bytes += chunk.length;
        if (bytes > MAX_BODY_BYTES) {
          finish();
          request.destroy();
        }
      });
      response.on('end', finish);
      response.on('error', reject);
    });
    request.end();
  });
}

/** Rejects as soon as the signal fires. DNS lookups have no timeout of their own. */
function stopWhen<T>(signal: AbortSignal, work: Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason), { once: true });
    work.then(resolve, reject);
  });
}

function nameError(error: unknown): CheckError {
  if (error instanceof BlockedUrlError) return 'BLOCKED_URL';
  const { code = '', syscall } = error as NodeJS.ErrnoException;
  if (syscall === 'getaddrinfo') return 'DNS';
  if (/CERT|TLS|SSL|SIGNATURE|EPROTO/.test(code)) return 'TLS';
  return 'CONNECTION';
}

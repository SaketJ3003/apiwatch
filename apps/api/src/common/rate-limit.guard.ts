import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { Request } from 'express';
import { config } from '../config.js';

/**
 * The address we count requests by. Behind a proxy, the connection comes from the proxy, so we read
 * the visitor's address from a header. Name only a header that the proxy always sets itself.
 */
export function visitorAddress(request: Pick<Request, 'ip' | 'headers'>, header?: string): string {
  const fromProxy = header ? request.headers[header] : undefined;
  return typeof fromProxy === 'string' ? fromProxy : (request.ip ?? 'unknown');
}

@Injectable()
export class RateLimitGuard extends ThrottlerGuard {
  protected override getTracker(request: Request): Promise<string> {
    return Promise.resolve(visitorAddress(request, config.VISITOR_IP_HEADER));
  }
}

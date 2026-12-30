import { type CanActivate, type ExecutionContext, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { config } from '../config.js';
import { AppError } from './app-error.js';

const safeMethods = ['GET', 'HEAD', 'OPTIONS'];

// Browsers say which site a request came from. Only our own site may change data,
// so another site can't act as a visitor who is logged in here (CSRF).
@Injectable()
export class OriginGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    if (safeMethods.includes(request.method) || request.headers.origin === config.WEB_ORIGIN) return true;
    throw new AppError(403, 'WRONG_ORIGIN', 'This request must come from the APIWatch website.');
  }
}

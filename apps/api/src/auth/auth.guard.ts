import { type CanActivate, type ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AppError } from '../common/app-error.js';
import { DEMO_ALLOWED, IS_PUBLIC, type LoggedInRequest } from './auth.decorators.js';
import { AuthService } from './auth.service.js';
import { readSessionToken } from './session-cookie.js';

// Runs before every route. Routes are private unless they are marked @Public().
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly auth: AuthService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (this.reflector.get<boolean>(IS_PUBLIC, context.getHandler())) return true;

    const request = context.switchToHttp().getRequest<LoggedInRequest>();
    const token = readSessionToken(request);
    const user = token ? await this.auth.findUser(token) : null;
    if (!user) throw new AppError(401, 'NOT_LOGGED_IN', 'Log in to continue.');

    const demoMayUse = request.method === 'GET' || this.reflector.get<boolean>(DEMO_ALLOWED, context.getHandler());
    if (user.isDemo && !demoMayUse) {
      throw new AppError(403, 'DEMO_READ_ONLY', "The demo account can't change anything. Sign up to try this.");
    }

    request.user = user;
    return true;
  }
}

import { createParamDecorator, type ExecutionContext, SetMetadata } from '@nestjs/common';
import type { Request } from 'express';
import type { User } from '../generated/prisma/client.js';

export type LoggedInRequest = Request & { user: User };

export const IS_PUBLIC = 'isPublic';
/** Lets people who are not logged in use a route. Every other route needs login. */
export const Public = () => SetMetadata(IS_PUBLIC, true);

export const DEMO_ALLOWED = 'demoAllowed';
/** Lets the shared demo account use a route that changes something. */
export const DemoAllowed = () => SetMetadata(DEMO_ALLOWED, true);

/** Gives a route the user who is logged in. */
export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): User => context.switchToHttp().getRequest<LoggedInRequest>().user,
);

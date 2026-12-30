import { Controller, Get, HttpCode, Param, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { z } from 'zod';
import { CurrentUser, DemoAllowed } from '../auth/auth.decorators.js';
import { AppError, notFound } from '../common/app-error.js';
import { config } from '../config.js';
import type { User } from '../generated/prisma/client.js';

const modeSchema = z.enum(['ok', 'slow', 'down'], 'Choose ok, slow or down');
type Mode = z.infer<typeof modeSchema>;

// The buttons that slow down, break and fix the demo API. Only the demo account can use them.
@Controller('demo')
export class DemoController {
  @Get()
  mode(@CurrentUser() user: User) {
    return callDemoApi(user, 'GET', '/control');
  }

  @DemoAllowed()
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @HttpCode(200)
  @Post(':mode')
  setMode(@CurrentUser() user: User, @Param('mode', { schema: modeSchema }) mode: Mode) {
    return callDemoApi(user, 'POST', `/control/${mode}`);
  }
}

async function callDemoApi(user: User, method: 'GET' | 'POST', path: string): Promise<{ mode: Mode }> {
  if (!user.isDemo || !config.DEMO_API_URL) throw notFound('Demo');
  try {
    const response = await fetch(config.DEMO_API_URL + path, {
      method,
      headers: { Authorization: `Bearer ${config.DEMO_API_TOKEN}` },
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw new Error(`Status ${response.status}`);
    return (await response.json()) as { mode: Mode };
  } catch {
    throw new AppError(502, 'DEMO_API_UNREACHABLE', 'The demo API is not replying. Try again in a minute.');
  }
}

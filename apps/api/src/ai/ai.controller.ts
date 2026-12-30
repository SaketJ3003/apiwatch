import { Body, Controller, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser, DemoAllowed } from '../auth/auth.decorators.js';
import { idSchema } from '../common/schemas.js';
import type { User } from '../generated/prisma/client.js';
import {
  type LogsInput,
  logsSchema,
  type ReleaseInput,
  releaseSchema,
  type VerdictInput,
  verdictSchema,
} from './ai.schemas.js';
import { AiService } from './ai.service.js';

@Controller()
export class AiController {
  constructor(private readonly ai: AiService) {}

  @Post('monitors/:id/releases')
  addRelease(
    @CurrentUser() user: User,
    @Param('id', { schema: idSchema }) id: string,
    @Body({ schema: releaseSchema }) input: ReleaseInput,
  ) {
    return this.ai.addRelease(user.id, id, input);
  }

  @Post('incidents/:id/logs')
  addLogs(
    @CurrentUser() user: User,
    @Param('id', { schema: idSchema }) id: string,
    @Body({ schema: logsSchema }) input: LogsInput,
  ) {
    return this.ai.addLogs(user.id, id, input.text);
  }

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('incidents/:id/analyse')
  analyse(@CurrentUser() user: User, @Param('id', { schema: idSchema }) id: string) {
    return this.ai.analyse(user.id, id);
  }

  @Patch('ai-suggestions/:id')
  setVerdict(
    @CurrentUser() user: User,
    @Param('id', { schema: idSchema }) id: string,
    @Body({ schema: verdictSchema }) input: VerdictInput,
  ) {
    return this.ai.setVerdict(user.id, id, input);
  }

  /** Saves nothing, so the demo account may use it too. */
  @DemoAllowed()
  @HttpCode(200)
  @Post('incidents/:id/report')
  report(@CurrentUser() user: User, @Param('id', { schema: idSchema }) id: string) {
    return this.ai.report(user.id, id);
  }
}

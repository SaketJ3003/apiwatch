import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../auth/auth.decorators.js';
import type { Monitor, User } from '../generated/prisma/client.js';
import {
  type CreateMonitorInput,
  createMonitorSchema,
  idSchema,
  type TestMonitorInput,
  testMonitorSchema,
  type UpdateMonitorInput,
  updateMonitorSchema,
} from './monitors.schemas.js';
import { MonitorsService } from './monitors.service.js';

const toView = (monitor: Monitor) => ({
  ...monitor,
  userId: undefined, // left out of the JSON
  state: monitor.isPaused ? 'PAUSED' : monitor.state,
});

@Controller('monitors')
export class MonitorsController {
  constructor(private readonly monitors: MonitorsService) {}

  @Get()
  async list(@CurrentUser() user: User) {
    return (await this.monitors.list(user.id)).map(toView);
  }

  @Post()
  async create(@CurrentUser() user: User, @Body({ schema: createMonitorSchema }) input: CreateMonitorInput) {
    return toView(await this.monitors.create(user.id, input));
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(200)
  @Post('test')
  test(@Body({ schema: testMonitorSchema }) input: TestMonitorInput) {
    return this.monitors.test(input);
  }

  @HttpCode(200)
  @Post(':id/pause')
  async pause(@CurrentUser() user: User, @Param('id', { schema: idSchema }) id: string) {
    return toView(await this.monitors.setPaused(user.id, id, true));
  }

  @HttpCode(200)
  @Post(':id/resume')
  async resume(@CurrentUser() user: User, @Param('id', { schema: idSchema }) id: string) {
    return toView(await this.monitors.setPaused(user.id, id, false));
  }

  @Get(':id')
  async get(@CurrentUser() user: User, @Param('id', { schema: idSchema }) id: string) {
    return toView(await this.monitors.get(user.id, id));
  }

  @Patch(':id')
  async update(
    @CurrentUser() user: User,
    @Param('id', { schema: idSchema }) id: string,
    @Body({ schema: updateMonitorSchema }) input: UpdateMonitorInput,
  ) {
    return toView(await this.monitors.update(user.id, id, input));
  }

  @HttpCode(204)
  @Delete(':id')
  delete(@CurrentUser() user: User, @Param('id', { schema: idSchema }) id: string) {
    return this.monitors.delete(user.id, id);
  }
}

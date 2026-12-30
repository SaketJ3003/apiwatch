import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../auth/auth.decorators.js';
import { idSchema } from '../common/schemas.js';
import type { Monitor, User } from '../generated/prisma/client.js';
import {
  type CreateMonitorInput,
  createMonitorSchema,
  type RangeInput,
  rangeSchema,
  type TestMonitorInput,
  testMonitorSchema,
  type UpdateMonitorInput,
  updateMonitorSchema,
} from './monitors.schemas.js';
import { StatsService } from '../stats/stats.service.js';
import { MonitorSummary } from './monitor-summary.js';
import { MonitorsService } from './monitors.service.js';

@Controller('monitors')
export class MonitorsController {
  constructor(
    private readonly monitors: MonitorsService,
    private readonly stats: StatsService,
    private readonly summary: MonitorSummary,
  ) {}

  private async toView(monitor: Monitor) {
    const [view] = await this.summary.addTo([monitor]);
    return view;
  }

  @Get()
  async list(@CurrentUser() user: User) {
    return this.summary.addTo(await this.monitors.list(user.id));
  }

  @Post()
  async create(@CurrentUser() user: User, @Body({ schema: createMonitorSchema }) input: CreateMonitorInput) {
    return this.toView(await this.monitors.create(user.id, input));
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
    return this.toView(await this.monitors.setPaused(user.id, id, true));
  }

  @HttpCode(200)
  @Post(':id/resume')
  async resume(@CurrentUser() user: User, @Param('id', { schema: idSchema }) id: string) {
    return this.toView(await this.monitors.setPaused(user.id, id, false));
  }

  @Get(':id')
  async get(@CurrentUser() user: User, @Param('id', { schema: idSchema }) id: string) {
    const view = await this.toView(await this.monitors.get(user.id, id));
    return { ...view, releases: await this.monitors.latestReleases(id) };
  }

  @Get(':id/results')
  async results(
    @CurrentUser() user: User,
    @Param('id', { schema: idSchema }) id: string,
    @Query({ schema: rangeSchema }) { range }: RangeInput,
  ) {
    await this.monitors.get(user.id, id); // replies 404 unless this user owns it
    return this.stats.chart(id, range);
  }

  @Get(':id/uptime')
  async uptime(@CurrentUser() user: User, @Param('id', { schema: idSchema }) id: string) {
    await this.monitors.get(user.id, id);
    return this.stats.uptime(id);
  }

  @Patch(':id')
  async update(
    @CurrentUser() user: User,
    @Param('id', { schema: idSchema }) id: string,
    @Body({ schema: updateMonitorSchema }) input: UpdateMonitorInput,
  ) {
    return this.toView(await this.monitors.update(user.id, id, input));
  }

  @HttpCode(204)
  @Delete(':id')
  delete(@CurrentUser() user: User, @Param('id', { schema: idSchema }) id: string) {
    return this.monitors.delete(user.id, id);
  }
}

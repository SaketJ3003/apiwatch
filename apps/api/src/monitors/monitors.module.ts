import { Module } from '@nestjs/common';
import { StatsModule } from '../stats/stats.module.js';
import { MonitorSummary } from './monitor-summary.js';
import { MonitorsController } from './monitors.controller.js';
import { MonitorsService } from './monitors.service.js';

@Module({ imports: [StatsModule], controllers: [MonitorsController], providers: [MonitorsService, MonitorSummary] })
export class MonitorsModule {}

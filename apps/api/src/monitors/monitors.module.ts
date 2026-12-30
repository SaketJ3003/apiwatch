import { Module } from '@nestjs/common';
import { StatsModule } from '../stats/stats.module.js';
import { MonitorsController } from './monitors.controller.js';
import { MonitorsService } from './monitors.service.js';

@Module({ imports: [StatsModule], controllers: [MonitorsController], providers: [MonitorsService], exports: [MonitorsService] })
export class MonitorsModule {}

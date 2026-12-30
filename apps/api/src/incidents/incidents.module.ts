import { Module } from '@nestjs/common';
import { StatsModule } from '../stats/stats.module.js';
import { IncidentsController } from './incidents.controller.js';
import { IncidentsService } from './incidents.service.js';

@Module({ imports: [StatsModule], controllers: [IncidentsController], providers: [IncidentsService] })
export class IncidentsModule {}

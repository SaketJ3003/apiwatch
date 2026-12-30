import { Module } from '@nestjs/common';
import { AlertQueue } from './alerts/alert-queue.js';
import { AlertWorker } from './alerts/alert-worker.js';
import { CheckRunner } from './checks/check-runner.js';
import { CheckWorker } from './checks/check-worker.js';
import { DatabaseModule } from './database/database.module.js';
import { IncidentRecorder } from './incidents/incident-recorder.js';
import { QueueModule } from './queue/queue.module.js';
import { MaintenanceWorker } from './stats/maintenance-worker.js';
import { StatsModule } from './stats/stats.module.js';

@Module({
  imports: [DatabaseModule, QueueModule, StatsModule],
  providers: [CheckRunner, CheckWorker, IncidentRecorder, AlertQueue, AlertWorker, MaintenanceWorker],
})
export class WorkerModule {}

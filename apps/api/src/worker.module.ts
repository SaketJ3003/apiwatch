import { Module } from '@nestjs/common';
import { CheckRunner } from './checks/check-runner.js';
import { CheckWorker } from './checks/check-worker.js';
import { DatabaseModule } from './database/database.module.js';
import { QueueModule } from './queue/queue.module.js';

@Module({ imports: [DatabaseModule, QueueModule], providers: [CheckRunner, CheckWorker] })
export class WorkerModule {}

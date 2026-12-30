import { Global, Module } from '@nestjs/common';
import { CheckSchedule } from './check-schedule.js';

@Global()
@Module({ providers: [CheckSchedule], exports: [CheckSchedule] })
export class QueueModule {}

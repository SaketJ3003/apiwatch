import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { AiModule } from './ai/ai.module.js';
import { AlertsController } from './alerts/alerts.controller.js';
import { AuthGuard } from './auth/auth.guard.js';
import { AuthModule } from './auth/auth.module.js';
import { OriginGuard } from './common/origin.guard.js';
import { RateLimitGuard } from './common/rate-limit.guard.js';
import { DatabaseModule } from './database/database.module.js';
import { DemoController } from './demo/demo.controller.js';
import { HealthController } from './health/health.controller.js';
import { IncidentsModule } from './incidents/incidents.module.js';
import { MonitorsModule } from './monitors/monitors.module.js';
import { QueueModule } from './queue/queue.module.js';
import { StatsModule } from './stats/stats.module.js';
import { PublicStatusController, StatusPageController } from './status-page/status-page.controller.js';

@Module({
  imports: [ThrottlerModule.forRoot([{ ttl: 60_000, limit: 300 }]), DatabaseModule, QueueModule, AuthModule, MonitorsModule, IncidentsModule, StatsModule, AiModule],
  controllers: [HealthController, AlertsController, DemoController, StatusPageController, PublicStatusController],
  // Guards run in this order before every route: rate limit, origin, login.
  providers: [
    { provide: APP_GUARD, useClass: RateLimitGuard },
    { provide: APP_GUARD, useClass: OriginGuard },
    { provide: APP_GUARD, useClass: AuthGuard },
  ],
})
export class AppModule {}

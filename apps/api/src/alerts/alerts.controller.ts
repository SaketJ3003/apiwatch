import { Controller, Get } from '@nestjs/common';
import { CurrentUser } from '../auth/auth.decorators.js';
import { PrismaService } from '../database/prisma.service.js';
import type { User } from '../generated/prisma/client.js';

@Controller('alerts')
export class AlertsController {
  constructor(private readonly prisma: PrismaService) {}

  /** The latest 100 emails about this user's monitors. */
  @Get()
  list(@CurrentUser() user: User) {
    return this.prisma.alert.findMany({
      where: { incident: { monitor: { userId: user.id } } },
      include: { incident: { select: { type: true, monitor: { select: { name: true } } } } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }
}

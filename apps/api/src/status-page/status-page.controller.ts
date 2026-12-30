import { Body, Controller, Get, Param, Put } from '@nestjs/common';
import { z } from 'zod';
import { CurrentUser, Public } from '../auth/auth.decorators.js';
import { AppError, notFound } from '../common/app-error.js';
import { isUniqueError } from '../database/errors.js';
import { PrismaService } from '../database/prisma.service.js';
import type { User } from '../generated/prisma/client.js';
import { StatsService } from '../stats/stats.service.js';

const statusPageSchema = z.object({
  title: z.string().trim().min(1, 'Enter a title').max(80, 'Use at most 80 characters for the title'),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Use only letters, numbers and single hyphens in the address')
    .min(3, 'Use at least 3 characters for the address')
    .max(40, 'Use at most 40 characters for the address'),
});
type StatusPageInput = z.infer<typeof statusPageSchema>;

// The owner's settings.
@Controller('status-page')
export class StatusPageController {
  constructor(private readonly prisma: PrismaService) {}

  /** Empty fields mean that the user has no page yet. */
  @Get()
  async get(@CurrentUser() user: User): Promise<StatusPageInput> {
    const page = await this.prisma.statusPage.findUnique({ where: { userId: user.id } });
    return { title: page?.title ?? '', slug: page?.slug ?? '' };
  }

  @Put()
  async save(
    @CurrentUser() user: User,
    @Body({ schema: statusPageSchema }) input: StatusPageInput,
  ): Promise<StatusPageInput> {
    try {
      await this.prisma.statusPage.upsert({
        where: { userId: user.id },
        create: { ...input, userId: user.id },
        update: input,
      });
      return input;
    } catch (error) {
      if (isUniqueError(error)) throw new AppError(409, 'ADDRESS_TAKEN', 'Someone already uses this address. Try another.');
      throw error;
    }
  }
}

// What visitors see, without logging in.
@Controller('public/status')
export class PublicStatusController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly stats: StatsService,
  ) {}

  @Public()
  @Get(':slug')
  async show(@Param('slug') slug: string) {
    const page = await this.prisma.statusPage.findUnique({ where: { slug } });
    if (!page) throw notFound('Status page');

    const monitors = await this.prisma.monitor.findMany({
      where: { userId: page.userId, isPublic: true },
      orderBy: { createdAt: 'asc' },
    });
    return {
      title: page.title,
      // Name each field here. Sending the whole monitor would give away its URL.
      monitors: await Promise.all(
        monitors.map(async (monitor) => ({
          name: monitor.name,
          state: monitor.isPaused ? 'PAUSED' : monitor.state,
          uptime30d: (await this.stats.uptime(monitor.id)).last30d,
        })),
      ),
    };
  }
}

import { Injectable, Logger, type OnApplicationBootstrap, type OnModuleDestroy } from '@nestjs/common';
import { type Job, Worker } from 'bullmq';
import { createTransport } from 'nodemailer';
import { config } from '../config.js';
import { PrismaService } from '../database/prisma.service.js';
import { connection } from '../queue/check-schedule.js';
import { ALERTS_QUEUE, SEND_ATTEMPTS } from './alert-queue.js';
import { writeEmail } from './email.js';

@Injectable()
export class AlertWorker implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(AlertWorker.name);
  private readonly mail = createTransport(config.SMTP_URL);
  private worker?: Worker;

  constructor(private readonly prisma: PrismaService) {}

  onApplicationBootstrap(): void {
    this.worker = new Worker(ALERTS_QUEUE, (job) => this.handle(job), { connection });
    this.worker.on('failed', (job, error) => this.logger.warn(`Email ${job?.id} not sent: ${error.message}`));
    this.worker.on('error', (error) => this.logger.error(error.message));
  }

  private handle(job: Job): Promise<void> {
    return this.send(job.id ?? '', job.attemptsMade + 1 >= SEND_ATTEMPTS);
  }

  /** Sends one alert. Throws if the mail server refuses, so that BullMQ tries again later. */
  async send(alertId: string, isLastTry: boolean): Promise<void> {
    const alert = await this.prisma.alert.findUnique({
      where: { id: alertId },
      include: { incident: { include: { monitor: { select: { name: true } } } } },
    });
    // The monitor may have been deleted, or an earlier try may have worked.
    if (!alert || alert.status === 'SENT') return;

    const { incident } = alert;
    const email = writeEmail({
      type: alert.type,
      monitorName: incident.monitor.name,
      link: `${config.WEB_ORIGIN}/incidents/${incident.id}`,
      incident,
    });

    try {
      await this.mail.sendMail({ from: config.MAIL_FROM, to: alert.recipient, ...email });
    } catch (error) {
      await this.prisma.alert.update({
        where: { id: alertId },
        data: { attempts: { increment: 1 }, status: isLastTry ? 'FAILED' : 'PENDING' },
      });
      throw error;
    }

    const now = new Date();
    await this.prisma.$transaction([
      this.prisma.alert.update({
        where: { id: alertId },
        data: { attempts: { increment: 1 }, status: 'SENT', sentAt: now },
      }),
      this.prisma.incidentEvent.create({
        data: { incidentId: incident.id, kind: 'EMAIL_SENT', message: `Email sent to ${alert.recipient}`, happenedAt: now },
      }),
    ]);
  }

  async onModuleDestroy(): Promise<void> {
    await this.worker?.close();
    this.mail.close();
  }
}

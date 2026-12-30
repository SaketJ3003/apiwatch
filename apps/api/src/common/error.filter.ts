import { type ArgumentsHost, Catch, type ExceptionFilter, HttpException, Logger } from '@nestjs/common';
import type { Response } from 'express';
import { AppError } from './app-error.js';

const codes: Record<number, string> = {
  400: 'BAD_REQUEST',
  401: 'NOT_LOGGED_IN',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  413: 'TOO_LARGE',
  429: 'TOO_MANY_REQUESTS',
};

// Gives every error the same shape: { code, message }.
@Catch()
export class ErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger(ErrorFilter.name);

  catch(error: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();

    if (error instanceof AppError) {
      response.status(error.getStatus()).json({ code: error.code, message: error.message });
      return;
    }
    if (error instanceof HttpException) {
      const status = error.getStatus();
      const message = status === 429 ? 'Too many tries. Wait a minute and try again.' : error.message;
      response.status(status).json({ code: codes[status] ?? 'ERROR', message });
      return;
    }
    // Anything else is our bug. Log the details, but don't show them to the visitor.
    this.logger.error(error instanceof Error ? error.stack : error);
    response.status(500).json({ code: 'SERVER_ERROR', message: 'Something went wrong on our side.' });
  }
}

import { HttpException } from '@nestjs/common';

// An error we expect, with a code the web app can check and a message a person can read.
export class AppError extends HttpException {
  constructor(
    status: number,
    readonly code: string,
    message: string,
  ) {
    super(message, status);
  }
}

export function notFound(thing: string): AppError {
  return new AppError(404, 'NOT_FOUND', `${thing} not found`);
}

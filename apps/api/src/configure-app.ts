import { type INestApplication, StandardSchemaValidationPipe } from '@nestjs/common';
import { AppError } from './common/app-error.js';
import { ErrorFilter } from './common/error.filter.js';

// Settings shared by the real server and the tests, so both behave the same.
export function configureApp(app: INestApplication): void {
  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new StandardSchemaValidationPipe({
      exceptionFactory: (issues) => new AppError(400, 'INVALID_INPUT', issues[0]?.message ?? 'Check your input.'),
    }),
  );
  app.useGlobalFilters(new ErrorFilter());
}

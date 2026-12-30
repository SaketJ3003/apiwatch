import { NestFactory } from '@nestjs/core';
import { WorkerModule } from './worker.module.js';

// The second way to start this codebase: background work only, with no web server.
const app = await NestFactory.createApplicationContext(WorkerModule);
app.enableShutdownHooks();

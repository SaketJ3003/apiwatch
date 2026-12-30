import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { config } from './config.js';
import { configureApp } from './configure-app.js';
import { serveWebApp } from './serve-web-app.js';

const app = await NestFactory.create<NestExpressApplication>(AppModule);
configureApp(app);
app.set('trust proxy', config.TRUST_PROXY);
if (config.WEB_FILES) serveWebApp(app, config.WEB_FILES);
app.enableShutdownHooks();
await app.listen(config.API_PORT);

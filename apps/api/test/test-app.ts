import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AI_PROVIDER, type AiProvider } from '../src/ai/ai-provider.js';
import { AppModule } from '../src/app.module.js';
import { AuthService } from '../src/auth/auth.service.js';
import { SESSION_COOKIE } from '../src/auth/session-cookie.js';
import { config } from '../src/config.js';
import { configureApp } from '../src/configure-app.js';
import { PrismaService } from '../src/database/prisma.service.js';

/** Tests never call the real AI. Pass a pretend one to test the AI parts. */
export async function startTestApp(ai: AiProvider | null = null): Promise<INestApplication> {
  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(AI_PROVIDER)
    .useValue(ai)
    .compile();
  const app = module.createNestApplication({ logger: ['error'] });
  configureApp(app);
  await app.init();
  return app;
}

type Method = 'get' | 'post' | 'patch' | 'put' | 'delete';

/** Creates a user and returns a function that sends requests as that user. */
export async function logInNewUser(app: INestApplication, { isDemo = false } = {}) {
  const user = await app.get(PrismaService).user.create({
    data: { email: `${randomUUID()}@example.com`, name: 'Riya', passwordHash: 'unused', isDemo },
  });
  const token = await app.get(AuthService).startSession(user.id);
  const send = (method: Method, path: string) => {
    const client = request(app.getHttpServer());
    return client[method](`/api${path}`).set('Origin', config.WEB_ORIGIN).set('Cookie', `${SESSION_COOKIE}=${token}`);
  };
  return { user, send };
}

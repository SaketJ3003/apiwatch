import { z } from 'zod';

// Every setting the API and worker read. A missing or wrong one stops the app at startup.
const settings = z.object({
  API_PORT: z.coerce.number().int().default(3001),
  WEB_ORIGIN: z.url(),
  DATABASE_URL: z.string().min(1),
  // Connections each process may open. Small databases allow only a few.
  DATABASE_POOL_SIZE: z.coerce.number().int().default(10),
  REDIS_URL: z.string().min(1),
  // Private addresses we may call, such as "localhost:3002" for the demo API. Keep this empty in production.
  ALLOWED_PRIVATE_HOSTS: z
    .string()
    .default('')
    .transform((hosts) => hosts.split(',').map((host) => host.trim()).filter(Boolean)),
  SMTP_URL: z.string().min(1),
  MAIL_FROM: z.string().min(1),
  // The demo buttons work only when both of these are set.
  DEMO_API_URL: z.url().optional(),
  DEMO_API_TOKEN: z.string().optional(),
  DEMO_EMAIL: z.email().default('demo@example.com'),
  // Without a key, the AI parts are hidden and everything else works.
  GROQ_API_KEY: z.string().optional(),
  AI_MODEL: z.string().default('openai/gpt-oss-120b'),
  // The folder with the built web app, when the API serves it too. Vite does this during development.
  WEB_FILES: z.string().optional(),
  // The header in which our host's proxy puts the visitor's address, in lower case. Rate limits need it.
  VISITOR_IP_HEADER: z.string().optional(),
});

export const config = settings.parse(process.env);

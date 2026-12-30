import { z } from 'zod';

// Every setting the API and worker read. A missing or wrong one stops the app at startup.
const settings = z.object({
  API_PORT: z.coerce.number().int().default(3001),
  WEB_ORIGIN: z.url(),
  DATABASE_URL: z.string().min(1),
  // How many proxies sit in front of the API. Rate limits need this to see the real visitor's address.
  TRUST_PROXY: z.coerce.number().int().default(0),
});

export const config = settings.parse(process.env);

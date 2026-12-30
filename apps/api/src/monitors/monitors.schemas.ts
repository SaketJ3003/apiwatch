import { z } from 'zod';

const url = z
  .string()
  .trim()
  .max(2000, 'Use a shorter URL')
  .refine((value) => {
    const protocol = URL.canParse(value) ? new URL(value).protocol : '';
    return protocol === 'http:' || protocol === 'https:';
  }, 'Enter a full URL that starts with http:// or https://')
  .refine((value) => {
    const parsed = URL.canParse(value) ? new URL(value) : null;
    return !parsed?.username && !parsed?.password;
  }, 'Remove the username and password from the URL');

const wholeNumber = (min: number, max: number, message: string) =>
  z.number({ error: message }).int(message).min(min, message).max(max, message);

const intervalMessage = 'Check between every 60 seconds and once a day';
const timeoutMessage = 'Set the timeout between 1 and 30 seconds';
const limitMessage = 'Set the limit between 1 and 30,000 ms';

const fields = {
  name: z.string().trim().min(1, 'Enter a name').max(80, 'Use 80 characters or fewer for the name'),
  url,
  method: z.enum(['GET', 'HEAD']),
  expectedStatus: wholeNumber(100, 599, 'Expected status must be between 100 and 599'),
  intervalSeconds: wholeNumber(60, 86_400, intervalMessage),
  timeoutMs: wholeNumber(1000, 30_000, timeoutMessage),
  limitMs: wholeNumber(1, 30_000, limitMessage),
  isPublic: z.boolean(),
};

export const createMonitorSchema = z.object({
  name: fields.name,
  url: fields.url,
  method: fields.method.default('GET'),
  expectedStatus: fields.expectedStatus.default(200),
  intervalSeconds: fields.intervalSeconds.default(60),
  timeoutMs: fields.timeoutMs.default(10_000),
  limitMs: fields.limitMs.default(1000),
  isPublic: fields.isPublic.default(false),
});
export type CreateMonitorInput = z.infer<typeof createMonitorSchema>;

export const updateMonitorSchema = z.object(fields).partial();
export type UpdateMonitorInput = z.infer<typeof updateMonitorSchema>;

/** "Test now" needs only the fields that affect the request. */
export const testMonitorSchema = createMonitorSchema.pick({
  url: true,
  method: true,
  expectedStatus: true,
  timeoutMs: true,
});
export type TestMonitorInput = z.infer<typeof testMonitorSchema>;

export const rangeSchema = z.object({ range: z.enum(['1h', '24h', '7d', '30d']).default('1h') });
export type RangeInput = z.infer<typeof rangeSchema>;

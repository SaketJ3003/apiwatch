import { z } from 'zod';

export const releaseSchema = z.object({
  version: z.string().trim().min(1, 'Enter a version').max(50, 'Use at most 50 characters for the version'),
  releasedAt: z.iso
    .datetime({ offset: true, error: 'Enter the release time' })
    .transform((value) => new Date(value))
    .refine((date) => date.getTime() <= Date.now() + 60_000, 'The release time is in the future'),
  note: z.string().trim().max(200, 'Use at most 200 characters for the note').default(''),
});
export type ReleaseInput = z.infer<typeof releaseSchema>;

export const logsSchema = z.object({
  text: z.string().trim().min(1, 'Paste some log lines first').max(50_000, 'Paste at most 50,000 characters'),
});
export type LogsInput = z.infer<typeof logsSchema>;

export const verdictSchema = z.object({ verdict: z.enum(['NONE', 'RIGHT', 'WRONG']) });
export type VerdictInput = z.infer<typeof verdictSchema>;

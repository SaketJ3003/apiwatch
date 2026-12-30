import { z } from 'zod';

export const listIncidentsSchema = z.object({
  status: z.enum(['open', 'resolved']).optional(),
  type: z.enum(['DOWN', 'SLOW']).optional(),
  monitorId: z.uuid().optional(),
});
export type ListIncidentsInput = z.infer<typeof listIncidentsSchema>;

export const noteSchema = z.object({
  message: z.string().trim().min(1, 'Write a note first').max(500, 'Use 500 characters or fewer'),
});
export type NoteInput = z.infer<typeof noteSchema>;

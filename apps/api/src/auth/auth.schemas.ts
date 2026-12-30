import { z } from 'zod';

const email = z.string().trim().toLowerCase().max(254).pipe(z.email('Enter a valid email address'));

export const signupSchema = z.object({
  name: z.string().trim().min(1, 'Enter your name').max(80, 'Use 80 characters or fewer for your name'),
  email,
  password: z
    .string()
    .min(10, 'Use at least 10 characters for your password')
    .max(200, 'Use 200 characters or fewer for your password'),
});
export type SignupInput = z.infer<typeof signupSchema>;

export const loginSchema = z.object({ email, password: z.string().min(1, 'Enter your password').max(200) });
export type LoginInput = z.infer<typeof loginSchema>;

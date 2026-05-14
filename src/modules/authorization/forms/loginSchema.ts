import {z} from 'zod';

export const loginSchema: z.ZodObject<{
    email: z.ZodString;
    password: z.ZodString;
}> = z.object({
    email: z.string().email('Invalid email address'),
    password: z.string().min(8, 'Password must be at least 8 characters'),
});

export type LoginFormValues = z.infer<typeof loginSchema>;

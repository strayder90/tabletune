import {z} from 'zod';

import {MIN_PASSWORD_LENGTH} from '@/constants/password';

export const loginSchema = z.object({
    email: z
        .string()
        .trim()
        .min(1, 'Email is required')
        .pipe(z.email('Enter a valid email address')),
    password: z
        .string()
        .min(1, 'Password is required')
        .min(MIN_PASSWORD_LENGTH, `Password must be at least ${MIN_PASSWORD_LENGTH} characters`),
});

export type LoginFormValues = z.infer<typeof loginSchema>;

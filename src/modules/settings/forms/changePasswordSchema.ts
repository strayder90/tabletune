import {z} from 'zod';

/**
 * Change-password form schema (Security surface).
 *
 * The minimum length matches login / staff-creation so a password the app
 * accepts anywhere is accepted everywhere. The confirmation is validated with a
 * form-level `refine` whose issue is path-mapped onto `confirmPassword`, so the
 * message renders on the field the user must fix.
 */
export const changePasswordSchema = z
    .object({
        currentPassword: z.string().min(1, 'Current password is required'),
        newPassword: z.string().min(8, 'At least 8 characters'),
        confirmPassword: z.string().min(1, 'Please confirm your new password'),
    })
    .refine((values) => values.confirmPassword === values.newPassword, {
        message: 'Passwords do not match',
        path: ['confirmPassword'],
    });

export type ChangePasswordFormValues = z.infer<typeof changePasswordSchema>;

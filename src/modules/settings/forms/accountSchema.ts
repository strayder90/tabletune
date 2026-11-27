import {z} from 'zod';

/**
 * Account/Profile form schema — the editable slice of a user profile.
 *
 * Email, role, organization and venues are deliberately absent: they are
 * read-only on the Account surface (email changes go through Security).
 * Phone input is intentionally unvalidated: the submit mapper normalizes blank,
 * whitespace-only and implausible values to `null` without blocking the save.
 */
export const accountFormSchema = z.object({
    firstName: z.string().trim().min(1, 'First name is required'),
    lastName: z.string().trim().min(1, 'Last name is required'),
    phone: z.string().trim().optional(),
});

export type AccountFormValues = z.infer<typeof accountFormSchema>;

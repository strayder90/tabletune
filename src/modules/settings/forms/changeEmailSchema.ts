import {z} from 'zod';

/**
 * Change-email form schema (Security surface).
 *
 * The new address is trimmed and validated with Zod 4's top-level `z.email()`
 * (the `loginSchema` convention). `currentPassword` is required because the
 * immediate `updateEmail` needs a recent login.
 */
export const changeEmailSchema = z.object({
    newEmail: z
        .string()
        .trim()
        .min(1, 'Email is required')
        .pipe(z.email('Enter a valid email address')),
    currentPassword: z.string().min(1, 'Current password is required'),
});

/**
 * The change-email schema with the account's CURRENT address excluded.
 *
 * Re-entering the address already on the account would run the two-write flow
 * (re-auth + `updateEmail` + Firestore mirror) for no change — and is the
 * one-click path to the "same address" mirror no-op. The current address is
 * passed in rather than read from the profile so the rule stays pure and
 * testable, and the comparison is case-insensitive (email addresses are).
 *
 * Refinement is layered onto {@link changeEmailSchema} rather than duplicated,
 * so the required/format rules can never drift between the two exports.
 */
export function changeEmailSchemaFor(currentEmail: string) {
    const current: string = currentEmail.trim().toLowerCase();

    return changeEmailSchema.refine(
        (values) => values.newEmail.toLowerCase() !== current,
        {message: 'That is already your email address.', path: ['newEmail']}
    );
}

export type ChangeEmailFormValues = z.infer<typeof changeEmailSchema>;

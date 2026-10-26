import {z} from 'zod';

/**
 * Permissive international phone shape: an optional leading `+`, then digits,
 * spaces, parentheses and hyphens only.
 *
 * Deliberately lenient — the value is contact data, not an identity signal, so
 * it accepts any common national/international notation and rejects only
 * clearly non-phone input (letters, letters mixed in, stray punctuation).
 */
const PHONE_PATTERN = /^\+?[\d\s()-]+$/;

/** Accepted digit span (E.164's maximum is 15, the shortest national numbers are 7). */
const MIN_PHONE_DIGITS = 7;
const MAX_PHONE_DIGITS = 15;

/**
 * True when the phone value is acceptable: empty (the field is optional) or a
 * plausible phone number carrying 7–15 digits.
 */
function isAcceptablePhone(value: string): boolean {
    if (value.length === 0) {
        return true;
    }

    if (!PHONE_PATTERN.test(value)) {
        return false;
    }

    const digitCount: number = value.replace(/\D/g, '').length;

    return digitCount >= MIN_PHONE_DIGITS && digitCount <= MAX_PHONE_DIGITS;
}

/**
 * Account/Profile form schema — the editable slice of a user profile.
 *
 * Email, role, organization and venues are deliberately absent: they are
 * read-only on the Account surface (email changes go through Security).
 */
export const accountFormSchema = z.object({
    firstName: z.string().trim().min(1, 'First name is required'),
    lastName: z.string().trim().min(1, 'Last name is required'),
    phone: z
        .string()
        .trim()
        .refine(isAcceptablePhone, 'Enter a valid phone number')
        .optional(),
});

export type AccountFormValues = z.infer<typeof accountFormSchema>;

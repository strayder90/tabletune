import {z} from 'zod';

/**
 * Logins from before every employee had an email of their own. Nobody can have a mailbox that ends in `.invalid` (RFC 2606), and
 * the mail of luminus.org belongs to strangers, so a password link must never go to either.
 */
const PLACEHOLDER = /(\.invalid|@luminus\.org)$/i;

export function isPlaceholderEmail(address: string): boolean {
    return PLACEHOLDER.test(address.trim());
}

/** The address of a new login, always written the same way. Only the password email shows whether somebody reads it. */
export const emailAddress = z.string().trim().toLowerCase().pipe(
    z.email('Enter a valid email address').refine((address) => !isPlaceholderEmail(address), 'Use an address where this person gets their email')
);

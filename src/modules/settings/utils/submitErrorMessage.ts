import {isFirestoreServiceError} from '@/services/errors';

/**
 * Fallback copy for a rejected mutation that carries no usable message.
 *
 * Shared by every settings form that awaits a TanStack Query mutation, so a
 * failure never renders an empty alert.
 */
export const SUBMIT_ERROR_FALLBACK_MESSAGE: string = 'Something went wrong. Please try again.';

/**
 * Safe, uid-free copy for a rejected profile write.
 *
 * A `users/{uid}` write fails with `Failed to update user <uid>: …`, an
 * internal identifier the user cannot act on, so those paths share this fixed
 * fallback instead of the raw service message.
 */
export const PROFILE_WRITE_ERROR_MESSAGE: string = 'We could not save your changes. Please try again.';

/**
 * Partial-success copy for the change-email mirror write.
 *
 * The Auth address DID change before the Firestore mirror ran, so the message
 * must say so — and must not echo the raw service message (which carries the
 * uid) — rather than silently disagree with the credential.
 */
export const EMAIL_MIRROR_ERROR_MESSAGE: string =
    'Your sign-in email was changed, but we could not update your profile. Please try again.';

/**
 * Normalises a rejected mutation into the message a settings form renders.
 *
 * Accepts the two shapes the service layer can produce — a thrown `Error`
 * (including `FirestoreServiceError`, whose message is already user-facing) and
 * a bare string — and falls back to {@link SUBMIT_ERROR_FALLBACK_MESSAGE} for
 * anything else or for blank copy. Total and pure: it never throws, so it is
 * safe to call straight from a `catch` block.
 */
export function toSubmitErrorMessage(cause: unknown): string {
    const raw: string | null = cause instanceof Error
        ? cause.message
        : typeof cause === 'string'
            ? cause
            : null;

    if (raw === null) {
        return SUBMIT_ERROR_FALLBACK_MESSAGE;
    }

    const message: string = raw.trim();

    return message.length > 0 ? message : SUBMIT_ERROR_FALLBACK_MESSAGE;
}

/**
 * Maps a rejected profile write to alert copy without echoing the service's uid.
 *
 * A `FirestoreServiceError` is the shape `updateUser` produces (its message is
 * `Failed to update user <uid>: …`), so it always resolves to
 * {@link PROFILE_WRITE_ERROR_MESSAGE}. Anything else falls through to
 * {@link toSubmitErrorMessage}, so a test double or an unexpected value still
 * renders sensible copy.
 */
export function toProfileWriteErrorMessage(cause: unknown): string {
    return isFirestoreServiceError(cause) ? PROFILE_WRITE_ERROR_MESSAGE : toSubmitErrorMessage(cause);
}

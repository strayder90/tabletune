/**
 * Shared error types for Firestore service layer.
 *
 * All Firestore service functions wrap SDK errors in {@link FirestoreServiceError}
 * so that calling code can handle errors without depending on the Firebase SDK.
 */

/**
 * Typed error for Firestore service operations.
 *
 * Carries a dot-delimited error code (e.g. `'firestore/not-found'`,
 * `'firestore/permission-denied'`) and a human-readable message.
 */
export class FirestoreServiceError extends Error {
    public readonly code: string;

    public constructor(code: string, message: string) {
        super(message);
        this.name = 'FirestoreServiceError';
        this.code = code;
    }
}

/**
 * Type guard that narrows an unknown value to {@link FirestoreServiceError}.
 */
export function isFirestoreServiceError(error: unknown): error is FirestoreServiceError {
    return error instanceof FirestoreServiceError;
}

/**
 * Type guard that narrows an unknown value to a permission-denied
 * {@link FirestoreServiceError}.
 *
 * Matches both the raw SDK code (`'permission-denied'`, what the Firestore
 * client actually throws for a rules denial) and the prefixed code
 * (`'firestore/permission-denied'`, used by some emulator/testing paths) so
 * rules-enforcement failures are detected consistently regardless of source.
 */
export function isPermissionDeniedError(error: unknown): boolean {
    return (
        isFirestoreServiceError(error) &&
        (error.code === 'permission-denied' || error.code === 'firestore/permission-denied')
    );
}

/** Code of a read that got no answer in time. */
export const READ_TIMEOUT_CODE = 'deadline-exceeded';

/** True when a read was given up because the connection stayed silent, so an automatic second try would only wait again. */
export function isReadTimeoutError(error: unknown): boolean {
    return isFirestoreServiceError(error) && error.code === READ_TIMEOUT_CODE;
}

/** True when a read failed because there is no working connection. It says nothing about the data or about access to it. */
export function isConnectionError(error: unknown): boolean {
    return isReadTimeoutError(error) || (isFirestoreServiceError(error) && error.code === 'unavailable');
}

/**
 * Maps an unknown error (typically thrown by the Firebase SDK) to a
 * {@link FirestoreServiceError} with the given `context` prefix.
 *
 * If the error looks like a Firebase-like error (has a `code` string property),
 * its code and message are forwarded. Otherwise a generic `'firestore/unknown'`
 * error is returned.
 */
export function mapToFirestoreServiceError(error: unknown, context: string): FirestoreServiceError {
    if (isFirebaseLikeError(error)) {
        return new FirestoreServiceError(error.code, `${context}: ${error.message}`);
    }

    return new FirestoreServiceError('firestore/unknown', `${context}: An unexpected error occurred.`);
}

function isFirebaseLikeError(error: unknown): error is { code: string; message: string } {
    return (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        typeof (error as Record<string, unknown>).code === 'string'
    );
}

/** Composite indexes are unavailable until the Firestore deployment finishes. */
export function isMissingIndex(error: unknown): boolean {
    return error instanceof FirestoreServiceError && ['failed-precondition', 'firestore/failed-precondition'].includes(error.code);
}

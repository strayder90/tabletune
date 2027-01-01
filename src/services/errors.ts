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
 * A refusal that the app itself decides, with a message written for the people who read it. Every other message of a service error
 * can hold ids and the words of Firebase, so it is for developers only: pages show the text of the catalog in `utils/errors` instead.
 */
export class RefusedError extends FirestoreServiceError {}

/** Something in the form is not right yet. People only need the sentence, without a code to report. */
export class InvalidInputError extends RefusedError {
    public constructor(message: string) {
        super('invalid-input', message);
    }
}

export const CHANGED_MEANWHILE_CODE = 'changed-meanwhile';

/** A colleague changed the same fields while the form was open. Nothing was written. */
export class ChangedMeanwhileError extends FirestoreServiceError {
    /** What the colleague entered. For the form only: it can hold names and notes. */
    public readonly current: Readonly<Record<string, unknown>>;

    public constructor(current: Readonly<Record<string, unknown>>) {
        super(CHANGED_MEANWHILE_CODE, 'The record was changed while the form was open.');
        this.current = current;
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

/** Code of a write that got no answer: the change may have arrived, or may still do so. */
export const UNCONFIRMED_CODE = 'unconfirmed';

/** True when a read was given up because the connection stayed silent, so an automatic second try would only wait again. */
export function isReadTimeoutError(error: unknown): boolean {
    return isFirestoreServiceError(error) && error.code === READ_TIMEOUT_CODE;
}

export function isUnconfirmedError(error: unknown): boolean {
    return isFirestoreServiceError(error) && error.code === UNCONFIRMED_CODE;
}

/** True when a read failed because there is no working connection. It says nothing about the data or about access to it. */
export function isConnectionError(error: unknown): boolean {
    return isReadTimeoutError(error) || (isFirestoreServiceError(error) && ['unavailable', 'firestore/unavailable'].includes(error.code));
}

/**
 * Maps an unknown error (typically thrown by the Firebase SDK) to a
 * {@link FirestoreServiceError} with the given `context` prefix.
 *
 * If the error looks like a Firebase-like error (has a `code` string property),
 * its code and message are forwarded. Otherwise a generic `'firestore/unknown'`
 * error is returned. An error that a service made already stays the same one.
 */
export function mapToFirestoreServiceError(error: unknown, context: string): FirestoreServiceError {
    if (isFirestoreServiceError(error)) return error;

    if (isFirebaseLikeError(error)) {
        if (isIndexMissing(error)) return new FirestoreServiceError(MISSING_INDEX_CODE, `${context}: The list has no index yet.`);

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

const MISSING_INDEX_CODE = 'missing-index';

/**
 * Firestore has no code of its own for a missing index: "failed-precondition" can mean other things too. Only for an index it adds the
 * link to the console where one is made, and that address does not depend on the wording.
 */
function isIndexMissing({code, message}: {code: string; message?: unknown}): boolean {
    return /^(firestore\/)?failed-precondition$/.test(code) && typeof message === 'string' && /console\.firebase\.google\.com\S*\/indexes/.test(message);
}

/**
 * Composite indexes are unavailable until the Firestore deployment finishes. A read that is refused like this without the link counts
 * too: trying the way around costs nothing, and the error still shows when that fails as well.
 */
export function isMissingIndex(error: unknown): boolean {
    return isFirestoreServiceError(error) && [MISSING_INDEX_CODE, 'failed-precondition', 'firestore/failed-precondition'].includes(error.code);
}

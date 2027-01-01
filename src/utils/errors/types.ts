import type {ErrorCode} from '@/utils/errors/catalog';
import type {Operation} from '@/utils/errors/operations';

export type ErrorCategory =
    | 'application' | 'authentication' | 'conflict' | 'connection' | 'database' | 'deletion' | 'limit' | 'missing data' | 'permission' | 'validation';

/** What is known about the work that failed. Only `failed` says for sure that nothing was changed. */
export type Outcome = 'failed' | 'unknown' | 'partial';

/** How loud the message is. A `warning` is something that people can solve themselves. */
export type ErrorSeverity = 'warning' | 'error';

/**
 * A failure, ready to be shown: nothing in it comes from Firebase word for word, and nothing names a customer, a guest or a record
 * in `details` (see `describeError`).
 */
export interface AppError {
    /** Stable, and documented in docs/engineering/error-catalog.md. */
    code: ErrorCode;
    category: ErrorCategory;
    severity: ErrorSeverity;
    title: string;
    message: string;
    operation: Operation;
    outcome: Outcome;
    /** Doing the same thing again cannot do it twice. False for something new that may already be there. */
    canRepeat: boolean;
    /** The code of Firebase or of the service, if it is one we know. */
    cause: string;
    /** Names this one occurrence. It stays the same as long as the error is shown. */
    reference: string;
    /** ISO time. */
    happenedAt: string;
    /** The part of the app, without the ids in its address. */
    page: string;
    isOnline: boolean;
}

/** What a banner or a dialog can show: a failure, or a sentence that the form itself has written. */
export type ShownError = AppError | string;

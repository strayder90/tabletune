import {isConnectionError, isFirestoreServiceError, isPermissionDeniedError} from '@/services/errors';

/**
 * Maps an unknown error to a user-friendly error message string.
 * Handles FirestoreServiceError codes with specific messages,
 * falls back to generic for unknown errors.
 */
export function getErrorMessage(error: unknown): string {
    if (isFirestoreServiceError(error)) {
        // Both the raw SDK code ('permission-denied') and the prefixed
        // variant ('firestore/permission-denied') mean a rules denial.
        if (isPermissionDeniedError(error)) {
            return 'You do not have permission to perform this action.';
        }

        if (isConnectionError(error)) {
            return 'The database did not answer. Check your connection and try again.';
        }

        switch (error.code) {
            case 'firestore/unavailable':
                return 'The service is temporarily unavailable. Please try again later.';
            case 'firestore/not-found':
                return 'The requested resource was not found. It may have been deleted.';
            case 'firestore/aborted':
                return 'The operation was aborted. Please try again.';
            case 'firestore/invalid-argument':
                return 'Invalid data provided. Please check your input and try again.';
            default:
                return error.message || 'An unexpected error occurred. Please try again.';
        }
    }

    if (error instanceof Error) {
        return error.message || 'An unexpected error occurred. Please try again.';
    }

    return 'An unexpected error occurred. Please try again.';
}

import {beforeEach, describe, expect, test, vi} from 'vitest';

import {
    FirestoreServiceError,
    isFirestoreServiceError,
    isPermissionDeniedError,
    mapToFirestoreServiceError,
} from '@/services/errors';

describe('FirestoreServiceError', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('creates an error with code and message', () => {
        const error = new FirestoreServiceError('firestore/not-found', 'Document not found.');

        expect(error).toBeInstanceOf(Error);
        expect(error.name).toBe('FirestoreServiceError');
        expect(error.code).toBe('firestore/not-found');
        expect(error.message).toBe('Document not found.');
    });

    test('isFirestoreServiceError returns true for FirestoreServiceError', () => {
        const error = new FirestoreServiceError('firestore/test', 'Test error.');
        expect(isFirestoreServiceError(error)).toBe(true);
    });

    test('isFirestoreServiceError returns false for generic Error', () => {
        const error = new Error('Generic error.');
        expect(isFirestoreServiceError(error)).toBe(false);
    });

    test('isFirestoreServiceError returns false for non-Error values', () => {
        expect(isFirestoreServiceError(null)).toBe(false);
        expect(isFirestoreServiceError(undefined)).toBe(false);
        expect(isFirestoreServiceError('string')).toBe(false);
        expect(isFirestoreServiceError(42)).toBe(false);
        expect(isFirestoreServiceError({})).toBe(false);
    });

    describe('isPermissionDeniedError', () => {
        test('returns true for the raw SDK permission-denied code', () => {
            const error = new FirestoreServiceError('permission-denied', 'No permission.');
            expect(isPermissionDeniedError(error)).toBe(true);
        });

        test('returns true for the prefixed firestore/permission-denied code', () => {
            const error = new FirestoreServiceError('firestore/permission-denied', 'No permission.');
            expect(isPermissionDeniedError(error)).toBe(true);
        });

        test('returns false for other FirestoreServiceError codes', () => {
            const error = new FirestoreServiceError('firestore/not-found', 'Not found.');
            expect(isPermissionDeniedError(error)).toBe(false);
        });

        test('returns false for generic Error', () => {
            expect(isPermissionDeniedError(new Error('No permission.'))).toBe(false);
        });

        test('returns false for non-Error values', () => {
            expect(isPermissionDeniedError(null)).toBe(false);
            expect(isPermissionDeniedError(undefined)).toBe(false);
            expect(isPermissionDeniedError('string')).toBe(false);
        });
    });

    test('mapToFirestoreServiceError maps Firebase-like error with code prefix', () => {
        const firebaseError = {code: 'firestore/permission-denied', message: 'Missing permissions.'};
        const result = mapToFirestoreServiceError(firebaseError, 'getDocument');

        expect(result).toBeInstanceOf(FirestoreServiceError);
        expect(result.code).toBe('firestore/permission-denied');
        expect(result.message).toBe('getDocument: Missing permissions.');
    });

    test('mapToFirestoreServiceError maps unknown error to firestore/unknown', () => {
        const result = mapToFirestoreServiceError('some string error', 'updateDocument');

        expect(result).toBeInstanceOf(FirestoreServiceError);
        expect(result.code).toBe('firestore/unknown');
        expect(result.message).toBe('updateDocument: An unexpected error occurred.');
    });

    test('mapToFirestoreServiceError maps null error to firestore/unknown', () => {
        const result = mapToFirestoreServiceError(null, 'deleteDocument');

        expect(result.code).toBe('firestore/unknown');
        expect(result.message).toBe('deleteDocument: An unexpected error occurred.');
    });
});

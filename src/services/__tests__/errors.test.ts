import {beforeEach, describe, expect, test, vi} from 'vitest';

import {
    FirestoreServiceError,
    isConnectionError,
    isFirestoreServiceError,
    isPermissionDeniedError,
    isUnconfirmedError,
    mapToFirestoreServiceError,
    RefusedError,
    UNCONFIRMED_CODE,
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

    test('an error that a service already understood keeps its code and its class', () => {
        const refusal = new RefusedError('role-in-use', 'Two people have this role.');

        expect(mapToFirestoreServiceError(refusal, 'Failed to delete role')).toBe(refusal);
    });

    test('only the link to create an index tells a missing index from any other failed precondition', () => {
        const map = (message: string) => mapToFirestoreServiceError({code: 'failed-precondition', message}, 'x').code;

        expect(map('The query requires an index: https://console.firebase.google.com/v1/r/project/p/firestore/indexes?create_composite=x')).toBe('missing-index');
        expect(map('The stored version does not match')).toBe('failed-precondition');
    });

    test('a save without an answer is not a lost read', () => {
        const unconfirmed = new FirestoreServiceError(UNCONFIRMED_CODE, 'x');

        expect(isUnconfirmedError(unconfirmed)).toBe(true);
        expect(isConnectionError(unconfirmed)).toBe(false);
        expect(isConnectionError(new FirestoreServiceError('firestore/unavailable', 'x'))).toBe(true);
        expect(isUnconfirmedError(new Error('x'))).toBe(false);
    });
});

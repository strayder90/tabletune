import {describe, expect, test} from 'vitest';

import {FirestoreServiceError} from '@/services/errors';
import {getErrorMessage} from '../errorMessages';

describe('getErrorMessage', () => {
    describe('FirestoreServiceError codes', () => {
        test('returns permission-denied message', () => {
            const error = new FirestoreServiceError('firestore/permission-denied', 'Missing permissions.');
            expect(getErrorMessage(error)).toBe('You do not have permission to perform this action.');
        });

        test('returns permission-denied message for the raw SDK code', () => {
            const error = new FirestoreServiceError('permission-denied', 'The caller does not have permission.');
            expect(getErrorMessage(error)).toBe('You do not have permission to perform this action.');
        });

        test('returns unavailable message', () => {
            const error = new FirestoreServiceError('firestore/unavailable', 'Service down.');
            expect(getErrorMessage(error)).toBe('The service is temporarily unavailable. Please try again later.');
        });

        // The services put the id of the document in front, which says nothing to the person who reads it.
        test.each(['unavailable', 'deadline-exceeded'])('says what to do when the database does not answer (%s)', (code) => {
            const error = new FirestoreServiceError(code, 'Failed to update organization owner-1: The database did not answer in time.');
            expect(getErrorMessage(error)).toBe('The database did not answer. Check your connection and try again.');
        });

        test('returns not-found message', () => {
            const error = new FirestoreServiceError('firestore/not-found', 'Not found.');
            expect(getErrorMessage(error)).toBe('The requested resource was not found. It may have been deleted.');
        });

        test('returns aborted message', () => {
            const error = new FirestoreServiceError('firestore/aborted', 'Aborted.');
            expect(getErrorMessage(error)).toBe('The operation was aborted. Please try again.');
        });

        test('returns invalid-argument message', () => {
            const error = new FirestoreServiceError('firestore/invalid-argument', 'Bad input.');
            expect(getErrorMessage(error)).toBe('Invalid data provided. Please check your input and try again.');
        });

        test('returns error message for unknown code', () => {
            const error = new FirestoreServiceError('firestore/unknown', 'Something went wrong.');
            expect(getErrorMessage(error)).toBe('Something went wrong.');
        });

        test('returns generic fallback when FirestoreServiceError has no message', () => {
            const error = new FirestoreServiceError('firestore/unknown', '');
            expect(getErrorMessage(error)).toBe('An unexpected error occurred. Please try again.');
        });
    });

    describe('generic Error', () => {
        test('returns error message', () => {
            const error = new Error('Network failure.');
            expect(getErrorMessage(error)).toBe('Network failure.');
        });

        test('returns generic fallback when Error has no message', () => {
            const error = new Error();
            expect(getErrorMessage(error)).toBe('An unexpected error occurred. Please try again.');
        });
    });

    describe('non-Error values', () => {
        test('returns generic fallback for null', () => {
            expect(getErrorMessage(null)).toBe('An unexpected error occurred. Please try again.');
        });

        test('returns generic fallback for undefined', () => {
            expect(getErrorMessage(undefined)).toBe('An unexpected error occurred. Please try again.');
        });

        test('returns generic fallback for string', () => {
            expect(getErrorMessage('oops')).toBe('An unexpected error occurred. Please try again.');
        });

        test('returns generic fallback for plain object', () => {
            expect(getErrorMessage({})).toBe('An unexpected error occurred. Please try again.');
        });
    });
});

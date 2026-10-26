import {describe, expect, test} from 'vitest';

import {FirestoreServiceError} from '@/services/errors';
import {
    EMAIL_MIRROR_ERROR_MESSAGE,
    PROFILE_WRITE_ERROR_MESSAGE,
    SUBMIT_ERROR_FALLBACK_MESSAGE,
    toProfileWriteErrorMessage,
    toSubmitErrorMessage,
} from '@modules/settings/utils/submitErrorMessage';

describe('toSubmitErrorMessage', () => {
    test('given a rejected Error, when normalised, then its message is rendered verbatim', () => {
        // GIVEN the service layer rejected with an Error
        // WHEN the settings form normalises it
        // THEN the user-facing message is the error's own message
        expect(toSubmitErrorMessage(new Error('Permission denied'))).toBe('Permission denied');
    });

    test('given a rejected string, when normalised, then the string is rendered', () => {
        expect(toSubmitErrorMessage('Network unavailable')).toBe('Network unavailable');
    });

    test('given a blank Error message, when normalised, then the fallback copy is rendered', () => {
        expect(toSubmitErrorMessage(new Error('   '))).toBe(SUBMIT_ERROR_FALLBACK_MESSAGE);
        expect(toSubmitErrorMessage(new Error(''))).toBe(SUBMIT_ERROR_FALLBACK_MESSAGE);
    });

    test('given a blank string, when normalised, then the fallback copy is rendered', () => {
        expect(toSubmitErrorMessage('   ')).toBe(SUBMIT_ERROR_FALLBACK_MESSAGE);
    });

    test('given a non-Error, non-string rejection, when normalised, then the fallback copy is rendered', () => {
        for (const cause of [null, undefined, 42, {message: 'nope'}, ['nope']]) {
            expect(toSubmitErrorMessage(cause)).toBe(SUBMIT_ERROR_FALLBACK_MESSAGE);
        }
    });

    test('given a message with surrounding whitespace, when normalised, then it is trimmed', () => {
        expect(toSubmitErrorMessage(new Error('  Quota exceeded  '))).toBe('Quota exceeded');
        expect(toSubmitErrorMessage('  Quota exceeded  ')).toBe('Quota exceeded');
    });

    test('given the fallback constant, when read, then it is non-empty copy', () => {
        expect(SUBMIT_ERROR_FALLBACK_MESSAGE.trim().length).toBeGreaterThan(0);
    });
});

describe('toProfileWriteErrorMessage', () => {
    test('given a FirestoreServiceError, when mapped, then the uid-free copy is rendered', () => {
        // GIVEN the exact shape `updateUser` produces
        const cause = new FirestoreServiceError('firestore/unknown', 'Failed to update user user-1: unavailable');

        // WHEN the settings form maps it
        const message = toProfileWriteErrorMessage(cause);

        // THEN the internal uid never reaches the operator
        expect(message).toBe(PROFILE_WRITE_ERROR_MESSAGE);
        expect(message).not.toContain('user-1');
    });

    test('given a non-Firestore rejection, when mapped, then the generic normaliser is used', () => {
        expect(toProfileWriteErrorMessage(new Error('Permission denied'))).toBe('Permission denied');
        expect(toProfileWriteErrorMessage('Network unavailable')).toBe('Network unavailable');
        expect(toProfileWriteErrorMessage({code: 'unavailable'})).toBe(SUBMIT_ERROR_FALLBACK_MESSAGE);
    });

    test('given both profile-write and email-mirror constants, when read, then they are non-empty and distinct', () => {
        expect(PROFILE_WRITE_ERROR_MESSAGE.trim().length).toBeGreaterThan(0);
        expect(EMAIL_MIRROR_ERROR_MESSAGE.trim().length).toBeGreaterThan(0);
        expect(EMAIL_MIRROR_ERROR_MESSAGE).not.toBe(PROFILE_WRITE_ERROR_MESSAGE);
    });
});

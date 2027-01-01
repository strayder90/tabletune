import {describe, expect, test} from 'vitest';

import {mapAuthErrorToField, resolveAuthFieldProps} from '@modules/settings/utils/authErrorMapping';

describe('mapAuthErrorToField', () => {
    test('given a wrong current password, when mapped, then the message belongs to the current-password field', () => {
        // GIVEN Firebase refused the re-authentication
        const error = {code: 'auth/wrong-password', message: 'Incorrect password. Please try again.'};

        // WHEN it is mapped
        // THEN the inline error lands on the field the user must fix
        expect(mapAuthErrorToField(error)).toEqual({
            field: 'currentPassword',
            message: 'Incorrect password. Please try again.',
        });
    });

    test.each([
        ['auth/invalid-credential', 'currentPassword'],
        ['auth/user-mismatch', 'currentPassword'],
        ['auth/wrong-password', 'currentPassword'],
    ])('given the %s code, when mapped, then it targets %s', (code, expectedField) => {
        // GIVEN a credential failure code
        // WHEN it is mapped
        // THEN it is attributed to the current-password input
        expect(mapAuthErrorToField({code, message: 'nope'}).field).toBe(expectedField);
    });

    test('given a weak password, when mapped, then the message belongs to the new-password field', () => {
        // GIVEN Firebase refused the new password
        const error = {code: 'auth/weak-password', message: 'The password is too weak. Use at least 8 characters.'};

        // WHEN it is mapped
        // THEN the inline error lands on the new password
        expect(mapAuthErrorToField(error)).toEqual({
            field: 'newPassword',
            message: 'The password is too weak. Use at least 8 characters.',
        });
    });

    test.each([
        ['auth/email-already-in-use'],
        ['auth/invalid-email'],
    ])('given the %s code, when mapped, then the message belongs to the email field', (code) => {
        // GIVEN an address failure code
        // WHEN it is mapped
        // THEN it is attributed to the new email input
        expect(mapAuthErrorToField({code, message: 'Bad address'})).toEqual({
            field: 'email',
            message: 'Bad address',
        });
    });

    test('given an unattributable code, when mapped, then the field is null and the message is kept', () => {
        // GIVEN a re-auth / throttling failure that is not tied to one input
        // WHEN it is mapped
        // THEN the caller renders it at form level
        expect(mapAuthErrorToField({
            code: 'auth/requires-recent-login',
            message: 'For your security, please re-enter your current password to continue.',
        })).toEqual({
            field: null,
            message: 'For your security, please re-enter your current password to continue.',
        });

        expect(mapAuthErrorToField({code: 'auth/too-many-requests', message: 'Slow down.'})).toEqual({
            field: null,
            message: 'Slow down.',
        });

        expect(mapAuthErrorToField({code: 'auth/unknown', message: 'Unexpected.'})).toEqual({
            field: null,
            message: 'Unexpected.',
        });
    });

    test('given no error, when mapped, then a generic form-level message is returned', () => {
        // GIVEN the form has no failure yet
        // WHEN it is mapped
        // THEN there is no field and the generic copy is shown
        expect(mapAuthErrorToField(null)).toEqual({
            field: null,
            message: 'Something went wrong. Please try again.',
        });
    });

    test('given a blank message, when mapped, then the generic fallback replaces it', () => {
        // GIVEN an error carrying no usable copy
        // WHEN it is mapped
        // THEN the user never sees an empty alert
        expect(mapAuthErrorToField({code: 'auth/unknown', message: '   '})).toEqual({
            field: null,
            message: 'Something went wrong. Please try again.',
        });
    });

    test('given a mapped field with a blank message, when mapped, then the field is still targeted', () => {
        // GIVEN the field is attributable but the copy is empty
        // WHEN it is mapped
        // THEN the field is preserved and only the message falls back
        expect(mapAuthErrorToField({code: 'auth/weak-password', message: ''})).toEqual({
            field: 'newPassword',
            message: 'Something went wrong. Please try again.',
        });
    });

    test('given an AuthorizationServiceError instance, when mapped, then it is read structurally', () => {
        // GIVEN an error carrying extra properties (the service error shape)
        const error = Object.assign(new Error('Incorrect password. Please try again.'), {code: 'auth/wrong-password'});

        // WHEN it is mapped
        // THEN only code and message matter — no cross-module import is needed
        expect(mapAuthErrorToField(error)).toEqual({
            field: 'currentPassword',
            message: 'Incorrect password. Please try again.',
        });
    });
});

describe('the message under a password field', () => {
    const refused = {field: 'currentPassword', message: 'Incorrect password.'} as const;

    test('shows what the person typed wrong before what the server refused', () => {
        expect(resolveAuthFieldProps('currentPassword', 'Enter your password', refused)).toEqual({error: true, helperText: 'Enter your password'});
        expect(resolveAuthFieldProps('currentPassword', undefined, refused)).toEqual({error: true, helperText: 'Incorrect password.'});
    });

    test('never blames another field for what the server refused', () => {
        expect(resolveAuthFieldProps('newPassword', undefined, refused)).toEqual({error: false});
        expect(resolveAuthFieldProps('newPassword', undefined, null)).toEqual({error: false});
    });
});

import {describe, expect, test} from 'vitest';

import {changeEmailSchema, changeEmailSchemaFor} from '@modules/settings/forms/changeEmailSchema';

describe('changeEmailSchema', () => {
    test('given a valid address and password, when parsed, then the form is accepted', () => {
        // GIVEN a plausible new address and the current password
        // WHEN the form is parsed
        const result = changeEmailSchema.safeParse({
            newEmail: 'jane.doe@example.com',
            currentPassword: 'old-secret',
        });

        // THEN it passes
        expect(result.success).toBe(true);
        if (result.success) {
            expect(result.data.newEmail).toBe('jane.doe@example.com');
        }
    });

    test('given a padded address, when parsed, then the email is trimmed before validation', () => {
        // GIVEN the operator pasted the address with slack around it
        // WHEN the form is parsed
        const result = changeEmailSchema.safeParse({
            newEmail: '  jane.doe@example.com  ',
            currentPassword: 'old-secret',
        });

        // THEN the persisted value is trimmed
        expect(result.success).toBe(true);
        if (result.success) {
            expect(result.data.newEmail).toBe('jane.doe@example.com');
        }
    });

    test('given an empty address, when parsed, then the required message is returned', () => {
        // GIVEN the new address was not entered (or only whitespace)
        // WHEN the form is parsed
        const blank = changeEmailSchema.safeParse({newEmail: '   ', currentPassword: 'old-secret'});

        // THEN the user is told the email is required
        expect(blank.success).toBe(false);
        if (!blank.success) {
            expect(blank.error.issues[0].message).toBe('Email is required');
            expect(blank.error.issues[0].path).toEqual(['newEmail']);
        }
    });

    test.each([
        ['not-an-email'],
        ['jane@'],
        ['@example.com'],
        ['jane doe@example.com'],
    ])('given the malformed address %s, when parsed, then the format message is returned', (newEmail) => {
        // GIVEN an address that fails RFC shape
        // WHEN the form is parsed
        const result = changeEmailSchema.safeParse({newEmail, currentPassword: 'old-secret'});

        // THEN the user is told the address is invalid
        expect(result.success).toBe(false);
        if (!result.success) {
            expect(result.error.issues[0].message).toBe('Enter a valid email address');
            expect(result.error.issues[0].path).toEqual(['newEmail']);
        }
    });

    test('given an empty current password, when parsed, then the required message is returned', () => {
        // GIVEN the re-authentication password was not entered
        // WHEN the form is parsed
        const result = changeEmailSchema.safeParse({newEmail: 'jane@example.com', currentPassword: ''});

        // THEN the user is told the current password is required
        expect(result.success).toBe(false);
        if (!result.success) {
            expect(result.error.issues[0].message).toBe('Current password is required');
            expect(result.error.issues[0].path).toEqual(['currentPassword']);
        }
    });
});

describe('changeEmailSchemaFor', () => {
    const ACCOUNT_EMAIL = 'ada@tabletune.test';

    test('given a genuinely new address, when parsed, then the form is accepted', () => {
        const result = changeEmailSchemaFor('ada@tabletune.test').safeParse({
            newEmail: 'grace@tabletune.test',
            currentPassword: 'old-secret',
        });

        expect(result.success).toBe(true);
    });

    test('given the address already on the account, when parsed, then it is rejected on the email field', () => {
        // GIVEN the operator retyped their own address — the no-op submit
        const result = changeEmailSchemaFor('ada@tabletune.test').safeParse({
            newEmail: 'ada@tabletune.test',
            currentPassword: 'old-secret',
        });

        // THEN the form is rejected with copy the user can act on
        expect(result.success).toBe(false);
        if (!result.success) {
            expect(result.error.issues[0].message).toBe('That is already your email address.');
            expect(result.error.issues[0].path).toEqual(['newEmail']);
        }
    });

    test('given the current address with different casing or padding, when parsed, then it is still rejected', () => {
        const schema = changeEmailSchemaFor('  Ada@TableTune.test  ');

        for (const newEmail of ['ADA@tabletune.test', ' ada@tabletune.test']) {
            const result = schema.safeParse({newEmail, currentPassword: 'old-secret'});

            expect(result.success).toBe(false);
            if (!result.success) {
                expect(result.error.issues[0].message).toBe('That is already your email address.');
            }
        }
    });

    test('given a malformed address, when parsed with the current-email rule, then the format message still wins', () => {
        // GIVEN an address that is neither the current one nor well-formed
        // WHEN the form is parsed
        const result = changeEmailSchemaFor('ada@tabletune.test').safeParse({
            newEmail: 'not-an-email',
            currentPassword: 'old-secret',
        });

        // THEN the format failure is still reported, not the no-op rule
        expect(result.success).toBe(false);
        if (!result.success) {
            expect(result.error.issues[0].message).toBe('Enter a valid email address');
        }
    });
});

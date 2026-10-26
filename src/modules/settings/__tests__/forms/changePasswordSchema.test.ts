import {describe, expect, test} from 'vitest';

import {changePasswordSchema} from '@modules/settings/forms/changePasswordSchema';

describe('changePasswordSchema', () => {
    test('given a valid trio, when parsed, then the form is accepted', () => {
        // GIVEN the current password and a matching new password of legal length
        // WHEN the form is parsed
        const result = changePasswordSchema.safeParse({
            currentPassword: 'old-secret',
            newPassword: 'new-secret',
            confirmPassword: 'new-secret',
        });

        // THEN it passes
        expect(result.success).toBe(true);
    });

    test('given exactly eight new characters, when parsed, then the minimum is accepted (boundary pass)', () => {
        // GIVEN the new password sits exactly on the minimum length
        // WHEN the form is parsed
        const result = changePasswordSchema.safeParse({
            currentPassword: 'old-secret',
            newPassword: '12345678',
            confirmPassword: '12345678',
        });

        // THEN the boundary is inclusive
        expect(result.success).toBe(true);
    });

    test('given an empty current password, when parsed, then the required message is returned', () => {
        // GIVEN the current password was not entered
        // WHEN the form is parsed
        const result = changePasswordSchema.safeParse({
            currentPassword: '',
            newPassword: 'new-secret',
            confirmPassword: 'new-secret',
        });

        // THEN the user is told the current password is required
        expect(result.success).toBe(false);
        if (!result.success) {
            expect(result.error.issues[0].message).toBe('Current password is required');
            expect(result.error.issues[0].path).toEqual(['currentPassword']);
        }
    });

    test('given a too-short new password, when parsed, then the length message is returned', () => {
        // GIVEN the new password sits one character below the minimum
        // WHEN the form is parsed
        const result = changePasswordSchema.safeParse({
            currentPassword: 'old-secret',
            newPassword: '1234567',
            confirmPassword: '1234567',
        });

        // THEN the user is told the minimum length
        expect(result.success).toBe(false);
        if (!result.success) {
            expect(result.error.issues[0].message).toBe('At least 8 characters');
            expect(result.error.issues[0].path).toEqual(['newPassword']);
        }
    });

    test('given an empty confirmation, when parsed, then the confirmation message is returned', () => {
        // GIVEN the confirmation was not entered
        // WHEN the form is parsed
        const result = changePasswordSchema.safeParse({
            currentPassword: 'old-secret',
            newPassword: 'new-secret',
            confirmPassword: '',
        });

        // THEN the user is told to confirm
        expect(result.success).toBe(false);
        if (!result.success) {
            expect(result.error.issues[0].message).toBe('Please confirm your new password');
            expect(result.error.issues[0].path).toEqual(['confirmPassword']);
        }
    });

    test('given a mismatched confirmation, when parsed, then the mismatch is anchored on confirmPassword', () => {
        // GIVEN the confirmation differs from the new password
        // WHEN the form is parsed
        const result = changePasswordSchema.safeParse({
            currentPassword: 'old-secret',
            newPassword: 'new-secret',
            confirmPassword: 'new-secret-typo',
        });

        // THEN the form-level refine lands its issue on the confirmation field
        expect(result.success).toBe(false);
        if (!result.success) {
            expect(result.error.issues).toHaveLength(1);
            expect(result.error.issues[0].message).toBe('Passwords do not match');
            expect(result.error.issues[0].path).toEqual(['confirmPassword']);
        }
    });
});

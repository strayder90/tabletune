import {describe, expect, test} from 'vitest';

import {accountFormSchema} from '@modules/settings/forms/accountSchema';

describe('accountFormSchema', () => {
    test('given a complete profile, when parsed, then every field is accepted unchanged', () => {
        // GIVEN an operator filled name and phone
        // WHEN the form is parsed
        const result = accountFormSchema.safeParse({
            firstName: 'Jane',
            lastName: 'Doe',
            phone: '+1 (555) 123-4567',
        });

        // THEN the values survive untouched
        expect(result.success).toBe(true);
        if (result.success) {
            expect(result.data).toEqual({
                firstName: 'Jane',
                lastName: 'Doe',
                phone: '+1 (555) 123-4567',
            });
        }
    });

    test('given surrounding whitespace, when parsed, then names and phone are trimmed', () => {
        // GIVEN the operator pasted values with slack around them
        // WHEN the form is parsed
        const result = accountFormSchema.safeParse({
            firstName: '  Jane  ',
            lastName: '  Doe  ',
            phone: '  +1 555 123 4567  ',
        });

        // THEN every persisted value is trimmed
        expect(result.success).toBe(true);
        if (result.success) {
            expect(result.data.firstName).toBe('Jane');
            expect(result.data.lastName).toBe('Doe');
            expect(result.data.phone).toBe('+1 555 123 4567');
        }
    });

    test.each([undefined, '', '   ', 'call me', '555-CALL-NOW', '+1 (555) 123-4567 ext 9'])(
        'given optional phone %s, when parsed, then no phone error is produced',
        (phone) => {
            // GIVEN any optional phone input, including values the mapper will null out
            // WHEN the form is parsed
            const result = accountFormSchema.safeParse({firstName: 'Jane', lastName: 'Doe', phone});

            // THEN validation succeeds — normalization belongs to the submit mapper
            expect(result.success).toBe(true);
            if (result.success) {
                expect(result.error).toBeUndefined();
            }
        }
    );

    test('given an empty first name, when parsed, then the required message is returned', () => {
        // GIVEN the first name is missing or blank
        // WHEN the form is parsed
        const missing = accountFormSchema.safeParse({firstName: '', lastName: 'Doe'});
        const blank = accountFormSchema.safeParse({firstName: '   ', lastName: 'Doe'});

        // THEN the user is told the first name is required
        expect(missing.success).toBe(false);
        expect(blank.success).toBe(false);
        if (!missing.success) {
            expect(missing.error.issues[0].message).toBe('First name is required');
            expect(missing.error.issues[0].path).toEqual(['firstName']);
        }
    });

    test('given an empty last name, when parsed, then the required message is returned', () => {
        // GIVEN the last name is missing or blank
        // WHEN the form is parsed
        const missing = accountFormSchema.safeParse({firstName: 'Jane', lastName: ''});
        const blank = accountFormSchema.safeParse({firstName: 'Jane', lastName: '   '});

        // THEN the user is told the last name is required
        expect(missing.success).toBe(false);
        expect(blank.success).toBe(false);
        if (!blank.success) {
            expect(blank.error.issues[0].message).toBe('Last name is required');
            expect(blank.error.issues[0].path).toEqual(['lastName']);
        }
    });
});

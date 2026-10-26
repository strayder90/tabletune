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

    test('given no phone at all, when parsed, then the optional field is accepted', () => {
        // GIVEN the operator never supplied a phone (omitted or blank)
        // WHEN the form is parsed
        const omitted = accountFormSchema.safeParse({firstName: 'Jane', lastName: 'Doe'});
        const blank = accountFormSchema.safeParse({firstName: 'Jane', lastName: 'Doe', phone: ''});

        // THEN both absences are valid — the field is optional contact data
        expect(omitted.success).toBe(true);
        expect(blank.success).toBe(true);
    });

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
        }
    });

    test.each([
        ['1234567'],
        ['123456789012345'],
    ])('given the in-range phone %s, when parsed, then it is accepted (boundary pass)', (phone) => {
        // GIVEN a phone carrying the minimum (7) or maximum (15) digit span
        // WHEN the form is parsed
        const result = accountFormSchema.safeParse({firstName: 'Jane', lastName: 'Doe', phone});

        // THEN it is accepted — the span is inclusive
        expect(result.success).toBe(true);
    });

    test.each([
        ['123456'],
        ['1234567890123456'],
        ['555-CALL-NOW'],
        ['+1 (555) 123-4567 ext 9'],
    ])('given the implausible phone %s, when parsed, then it is rejected', (phone) => {
        // GIVEN a phone below/above the digit span or carrying letters
        // WHEN the form is parsed
        const result = accountFormSchema.safeParse({firstName: 'Jane', lastName: 'Doe', phone});

        // THEN the validation message is anchored on the phone input
        expect(result.success).toBe(false);
        if (!result.success) {
            const issue = result.error.issues[0];

            expect(issue.message).toBe('Enter a valid phone number');
            expect(issue.path).toEqual(['phone']);
        }
    });
});

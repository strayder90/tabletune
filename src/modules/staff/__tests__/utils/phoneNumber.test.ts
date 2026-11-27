import {describe, expect, test} from 'vitest';

import {normalizePhoneNumber} from '@modules/staff/utils/phoneNumber';

describe('normalizePhoneNumber', () => {
    test.each([
        ['valid formatted number keeps its notation', '+1 (555) 123-4567', '+1 (555) 123-4567'],
        ['plain seven-digit number is accepted', '1234567', '1234567'],
        ['fifteen digits is the upper boundary', '123456789012345', '123456789012345'],
        ['surrounding whitespace is trimmed', '  (555) 123-4567  ', '(555) 123-4567'],
        ['parentheses and hyphens are preserved', '555-123-4567', '555-123-4567'],
    ])('given %s, when normalizing, then the trimmed original is returned', (_case, value, expected) => {
        expect(normalizePhoneNumber(value)).toBe(expected);
    });

    test.each([
        ['blank input', ''],
        ['whitespace-only input', '   '],
        ['letters are rejected', 'call me'],
        ['misplaced plus is rejected', '555+1234567'],
        ['plus alone is rejected', '+'],
        ['six digits is below the boundary', '123456'],
        ['sixteen digits is above the boundary', '1234567890123456'],
        ['dot separator is rejected', '555.123.4567'],
    ])('given %s, when normalizing, then null is returned', (_case, value) => {
        expect(normalizePhoneNumber(value)).toBeNull();
    });

    test('given an invalid value, when normalizing, then no error is thrown', () => {
        expect(() => normalizePhoneNumber('not a phone')).not.toThrow();
        expect(normalizePhoneNumber('not a phone')).toBeNull();
    });
});

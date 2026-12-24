import {describe, expect, test} from 'vitest';

import {
    CURRENCY_OPTIONS,
    DATE_FORMAT_OPTIONS,
    DEFAULT_USER_PREFERENCES,
} from '@modules/settings/constants/preferencesOptions';
import {generalPreferencesSchema} from '@modules/settings/forms/generalPreferencesSchema';
import {getVenueTimeZoneOptions} from '@/utils/venue-timezones';

describe('generalPreferencesSchema', () => {
    test('given the documented defaults, when parsed, then they are accepted', () => {
        // GIVEN the defaults are what a profile without preferences renders
        // WHEN the form is parsed
        const result = generalPreferencesSchema.safeParse({...DEFAULT_USER_PREFERENCES});

        // THEN every default is a legal value
        expect(result.success).toBe(true);
        if (result.success) {
            expect(result.data).toEqual({
                timezone: 'UTC',
                currency: 'EUR',
                dateFormat: 'DD/MM/YYYY',
            });
        }
    });

    test('given every selectable timezone, when parsed, then each is accepted', () => {
        // GIVEN the list the field offers, and a saved zone it no longer offers
        // WHEN each value is submitted on its own
        // THEN the schema and the field can never disagree
        for (const timezone of getVenueTimeZoneOptions('Asia/Tokyo')) {
            const result = generalPreferencesSchema.safeParse({
                timezone,
                currency: 'USD',
                dateFormat: 'MMM D, YYYY',
            });

            expect(result.success).toBe(true);
        }
    });

    test('given every selectable currency, when parsed, then each is accepted', () => {
        // GIVEN the full currency allow-list
        // WHEN each value is submitted on its own
        // THEN no valid option is rejected
        for (const option of CURRENCY_OPTIONS) {
            const result = generalPreferencesSchema.safeParse({
                timezone: 'UTC',
                currency: option.value,
                dateFormat: 'MMM D, YYYY',
            });

            expect(result.success).toBe(true);
        }
    });

    test('given every selectable date format, when parsed, then each is accepted', () => {
        // GIVEN the full date-format allow-list
        // WHEN each value is submitted on its own
        // THEN no valid option is rejected
        for (const option of DATE_FORMAT_OPTIONS) {
            const result = generalPreferencesSchema.safeParse({
                timezone: 'UTC',
                currency: 'USD',
                dateFormat: option.value,
            });

            expect(result.success).toBe(true);
        }
    });

    test.each([
        ['timezone'],
        ['currency'],
        ['dateFormat'],
    ])('given an unknown %s, when parsed, then the value is rejected', (field) => {
        // GIVEN an off-allow-list value for one field while the others are valid
        const base = {timezone: 'UTC', currency: 'USD', dateFormat: 'MMM D, YYYY'};
        const result = generalPreferencesSchema.safeParse({...base, [field]: 'Mars/Olympus'});

        // WHEN parsed
        // THEN it is rejected and the issue is anchored on that field
        expect(result.success).toBe(false);
        if (!result.success) {
            expect(result.error.issues[0].path).toEqual([field]);
        }
    });

    test.each([
        ['timezone'],
        ['currency'],
        ['dateFormat'],
    ])('given a missing %s, when parsed, then the field is required', (field) => {
        // GIVEN one preference was never set
        const base: Record<string, string> = {timezone: 'UTC', currency: 'USD', dateFormat: 'MMM D, YYYY'};

        delete base[field];

        // WHEN parsed
        const result = generalPreferencesSchema.safeParse(base);

        // THEN the field is rejected as missing
        expect(result.success).toBe(false);
        if (!result.success) {
            expect(result.error.issues[0].path).toEqual([field]);
        }
    });
});

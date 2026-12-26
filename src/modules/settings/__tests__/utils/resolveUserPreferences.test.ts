import {describe, expect, test} from 'vitest';

import {DEFAULT_USER_PREFERENCES} from '@modules/settings/constants/preferencesOptions';
import {resolveUserPreferences} from '@modules/settings/utils/resolveUserPreferences';
import type {UserPreferences} from '@/types/firestore';

/** What the database can hold: nothing there checks the values. */
const stored = (preferences: Record<string, unknown>) => preferences as UserPreferences;

describe('resolveUserPreferences', () => {
    test('given no preferences at all, when resolved, then every default is returned', () => {
        // GIVEN a user document written before preferences existed
        // WHEN it is resolved
        // THEN all three fields fall back to the documented defaults
        expect(resolveUserPreferences(undefined)).toEqual(DEFAULT_USER_PREFERENCES);
        expect(resolveUserPreferences(null)).toEqual(DEFAULT_USER_PREFERENCES);
        expect(resolveUserPreferences({})).toEqual(DEFAULT_USER_PREFERENCES);
    });

    test('given a partially stored profile, when resolved, then only the missing fields fall back', () => {
        // GIVEN only a currency was ever stored
        const preferences: UserPreferences = {currency: 'GBP'};

        // WHEN it is resolved
        // THEN the stored value is kept and the rest default
        expect(resolveUserPreferences(preferences)).toEqual({
            timezone: 'UTC',
            currency: 'GBP',
            dateFormat: 'DD/MM/YYYY',
        });
    });

    test('given a fully stored profile, when resolved, then the stored values are returned unchanged', () => {
        // GIVEN every preference was stored
        const preferences: UserPreferences = {
            timezone: 'Asia/Tokyo',
            currency: 'JPY',
            dateFormat: 'YYYY-MM-DD',
        };

        // WHEN it is resolved
        // THEN nothing is replaced
        expect(resolveUserPreferences(preferences)).toEqual({
            timezone: 'Asia/Tokyo',
            currency: 'JPY',
            dateFormat: 'YYYY-MM-DD',
        });
    });

    test('given an unrecognised timezone, when resolved, then only the timezone falls back', () => {
        // GIVEN a value outside the allow-list (e.g. written by an older client)
        const preferences = stored({timezone: 'Mars/Olympus', currency: 'GBP', dateFormat: 'D MMM YYYY'});

        // WHEN it is resolved
        // THEN the bad value is replaced and the valid siblings are kept
        expect(resolveUserPreferences(preferences)).toEqual({
            timezone: 'UTC',
            currency: 'GBP',
            dateFormat: 'D MMM YYYY',
        });
    });

    test('given an unrecognised currency, when resolved, then only the currency falls back', () => {
        const preferences = stored({timezone: 'Europe/London', currency: 'XYZ', dateFormat: 'YYYY-MM-DD'});

        expect(resolveUserPreferences(preferences)).toEqual({
            timezone: 'Europe/London',
            currency: 'EUR',
            dateFormat: 'YYYY-MM-DD',
        });
    });

    test('given an unrecognised date format, when resolved, then only the format falls back', () => {
        const preferences = stored({timezone: 'Europe/Berlin', currency: 'GBP', dateFormat: 'JULIAN'});

        expect(resolveUserPreferences(preferences)).toEqual({
            timezone: 'Europe/Berlin',
            currency: 'GBP',
            dateFormat: 'DD/MM/YYYY',
        });
    });

    test('given values of the wrong type, when resolved, then the defaults are returned', () => {
        // GIVEN a malformed document (Firestore does not enforce the DTO)
        const preferences = stored({timezone: 42, currency: null, dateFormat: true});

        // WHEN it is resolved
        // THEN nothing non-string survives the allow-list check
        expect(resolveUserPreferences(preferences)).toEqual(DEFAULT_USER_PREFERENCES);
    });

    test('given a valid stored profile, when resolved repeatedly, then the result is stable', () => {
        // GIVEN a stored profile
        const preferences: UserPreferences = {timezone: 'UTC', currency: 'USD', dateFormat: 'MMM D, YYYY'};

        // WHEN resolved twice
        const first = resolveUserPreferences(preferences);
        const second = resolveUserPreferences(preferences);

        // THEN it is pure — same input, same output, no throw
        expect(first).toEqual(second);
        expect(() => resolveUserPreferences(preferences)).not.toThrow();
    });
});

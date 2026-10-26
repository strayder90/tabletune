import {describe, expect, test} from 'vitest';

import {
    CURRENCY_OPTIONS,
    DATE_FORMAT_OPTIONS,
    DEFAULT_USER_PREFERENCES,
    TIMEZONE_OPTIONS,
} from '@modules/settings/constants/preferencesOptions';
import type {PreferenceOption} from '@modules/settings/types';

// Pinned independently of the constants so a dropped option fails here.
const ACCEPTED_TIMEZONES: readonly string[] = [
    'UTC',
    'America/New_York',
    'America/Chicago',
    'America/Denver',
    'America/Los_Angeles',
    'America/Sao_Paulo',
    'Europe/London',
    'Europe/Paris',
    'Europe/Berlin',
    'Europe/Madrid',
    'Africa/Cairo',
    'Asia/Dubai',
    'Asia/Karachi',
    'Asia/Kolkata',
    'Asia/Bangkok',
    'Asia/Singapore',
    'Asia/Tokyo',
    'Australia/Sydney',
];

const ACCEPTED_CURRENCIES: readonly string[] = [
    'USD', 'EUR', 'GBP', 'AED', 'CAD', 'AUD', 'BRL', 'INR', 'JPY', 'SAR',
];

const ACCEPTED_DATE_FORMATS: readonly string[] = [
    'MMM D, YYYY', 'D MMM YYYY', 'DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD',
];

const ALL_OPTION_SETS: ReadonlyArray<readonly PreferenceOption<string>[]> = [
    TIMEZONE_OPTIONS,
    CURRENCY_OPTIONS,
    DATE_FORMAT_OPTIONS,
];

describe('preferencesOptions', () => {
    test('given the timezone select, when read, then it offers every accepted zone exactly once in order', () => {
        // GIVEN the allow-list is the single source of truth for the select
        // WHEN its values are read
        const values = TIMEZONE_OPTIONS.map((option) => option.value);

        // THEN they match the union exactly — no missing or duplicated zone
        expect(values).toEqual(ACCEPTED_TIMEZONES);
        expect(new Set(values).size).toBe(ACCEPTED_TIMEZONES.length);
    });

    test('given the currency select, when read, then it offers every accepted currency exactly once in order', () => {
        const values = CURRENCY_OPTIONS.map((option) => option.value);

        expect(values).toEqual(ACCEPTED_CURRENCIES);
        expect(new Set(values).size).toBe(ACCEPTED_CURRENCIES.length);
    });

    test('given the date-format select, when read, then it offers every accepted format exactly once in order', () => {
        const values = DATE_FORMAT_OPTIONS.map((option) => option.value);

        expect(values).toEqual(ACCEPTED_DATE_FORMATS);
        expect(new Set(values).size).toBe(ACCEPTED_DATE_FORMATS.length);
    });

    test('given every option list, when read, then every option carries non-blank copy', () => {
        for (const options of ALL_OPTION_SETS) {
            for (const option of options) {
                expect(option.label.trim().length).toBeGreaterThan(0);
            }
        }
    });

    test('given the documented defaults, when read, then they match the frozen MVP defaults', () => {
        // GIVEN §5 of docs/settingsProgress.md fixes these three defaults
        // WHEN the constant is read
        // THEN it pins UTC / USD / the current hardcoded date format
        expect(DEFAULT_USER_PREFERENCES).toEqual({
            timezone: 'UTC',
            currency: 'USD',
            dateFormat: 'MMM D, YYYY',
        });
    });

    test('given a resolver fallback, when a default is used, then it is a selectable option', () => {
        // GIVEN the defaults are what a profile without preferences renders
        // WHEN each is looked up in its own option list
        // THEN every default is a member (the select can display it)
        expect(TIMEZONE_OPTIONS.map((option) => option.value)).toContain(DEFAULT_USER_PREFERENCES.timezone);
        expect(CURRENCY_OPTIONS.map((option) => option.value)).toContain(DEFAULT_USER_PREFERENCES.currency);
        expect(DATE_FORMAT_OPTIONS.map((option) => option.value)).toContain(DEFAULT_USER_PREFERENCES.dateFormat);
    });

    test('given the option lists, when read, then every entry exposes a human label', () => {
        expect(TIMEZONE_OPTIONS[1]).toEqual({value: 'America/New_York', label: 'New York (EST/EDT)'});
        expect(CURRENCY_OPTIONS[0]).toEqual({value: 'USD', label: 'USD — US Dollar'});
        expect(DATE_FORMAT_OPTIONS[0]).toEqual({value: 'MMM D, YYYY', label: 'MMM D, YYYY (Jan 5, 2026)'});
    });

    test('given every option set, when read, then each label is unique within its list', () => {
        for (const options of ALL_OPTION_SETS) {
            const labels = options.map((option) => option.label);

            expect(new Set(labels).size).toBe(labels.length);
        }
    });
});

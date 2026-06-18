import {expect, test, describe} from 'vitest';

import {
    formatDateToDDMMYYYY,
    timestampToDateString,
    formatDocumentDates,
} from '@utils/date-utils';

describe('formatDateToDDMMYYYY', () => {
    test('formats date to DD/MM/YYYY', () => {
        const date = new Date(2026, 5, 18); // June 18, 2026
        expect(formatDateToDDMMYYYY(date)).toBe('18/06/2026');
    });

    test('pads single-digit day and month', () => {
        const date = new Date(2026, 0, 1); // January 1, 2026
        expect(formatDateToDDMMYYYY(date)).toBe('01/01/2026');
    });

    test('handles last day of year', () => {
        const date = new Date(2026, 11, 31); // December 31, 2026
        expect(formatDateToDDMMYYYY(date)).toBe('31/12/2026');
    });
});

describe('timestampToDateString', () => {
    test('converts Timestamp-like object to DD/MM/YYYY', () => {
        const timestamp = {
            toDate: () => new Date(2026, 5, 18),
        };
        expect(timestampToDateString(timestamp)).toBe('18/06/2026');
    });

    test('returns null for null', () => {
        expect(timestampToDateString(null)).toBeNull();
    });

    test('returns null for undefined', () => {
        expect(timestampToDateString(undefined)).toBeNull();
    });

    test('passes through string values', () => {
        expect(timestampToDateString('18/06/2026')).toBe('18/06/2026');
    });

    test('returns null for plain object without toDate', () => {
        expect(timestampToDateString({})).toBeNull();
    });

    test('returns null for number', () => {
        expect(timestampToDateString(42)).toBeNull();
    });

    test('returns null for boolean', () => {
        expect(timestampToDateString(true)).toBeNull();
    });
});

describe('formatDocumentDates', () => {
    test('converts known timestamp fields to date strings', () => {
        const data = {
            name: 'Test',
            createdAt: {toDate: () => new Date(2026, 5, 18)},
            updatedAt: {toDate: () => new Date(2026, 5, 19)},
        };
        const result = formatDocumentDates(data);
        expect(result).toEqual({
            name: 'Test',
            createdAt: '18/06/2026',
            updatedAt: '19/06/2026',
        });
    });

    test('passes through non-date fields unchanged', () => {
        const data = {
            name: 'Test',
            email: 'test@example.com',
            count: 42,
        };
        const result = formatDocumentDates(data);
        expect(result).toEqual({
            name: 'Test',
            email: 'test@example.com',
            count: 42,
        });
    });

    test('handles null timestamp values', () => {
        const data = {
            name: 'Test',
            createdAt: null,
            updatedAt: undefined,
        };
        const result = formatDocumentDates(data);
        expect(result).toEqual({
            name: 'Test',
            createdAt: null,
            updatedAt: null,
        });
    });

    test('does not mutate the original object', () => {
        const timestamp = {toDate: () => new Date(2026, 5, 18)};
        const data = {name: 'Test', createdAt: timestamp};
        const result = formatDocumentDates(data);
        expect(result.createdAt).toBe('18/06/2026');
        expect(data.createdAt).toBe(timestamp);
    });
});

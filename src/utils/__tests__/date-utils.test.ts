import {expect, test, describe} from 'vitest';

import {
    formatDateToISO,
    timestampToDateString,
    formatDocumentDates,
    formatDateTime,
    formatDateMedium,
    formatDateDayMonthYear,
    getTodaysDayName,
} from '@utils/date-utils';

describe('formatDateToISO', () => {
    test('formats date to ISO 8601 string', () => {
        const date = new Date('2026-06-18T10:00:00.000Z');
        expect(formatDateToISO(date)).toBe('2026-06-18T10:00:00.000Z');
    });
});

describe('timestampToDateString', () => {
    test('converts Timestamp-like object to ISO string', () => {
        const timestamp = {
            toDate: () => new Date('2026-06-18T10:00:00.000Z'),
        };
        expect(timestampToDateString(timestamp)).toBe('2026-06-18T10:00:00.000Z');
    });

    test('returns null for null', () => {
        expect(timestampToDateString(null)).toBeNull();
    });

    test('returns null for undefined', () => {
        expect(timestampToDateString(undefined)).toBeNull();
    });

    test('passes through string values', () => {
        expect(timestampToDateString('2026-06-18T10:00:00.000Z')).toBe('2026-06-18T10:00:00.000Z');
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
    test('converts known timestamp fields to ISO strings', () => {
        const data = {
            name: 'Test',
            createdAt: {toDate: () => new Date('2026-06-18T10:00:00.000Z')},
            updatedAt: {toDate: () => new Date('2026-06-19T14:30:00.000Z')},
        };
        const result = formatDocumentDates(data);
        expect(result).toEqual({
            name: 'Test',
            createdAt: '2026-06-18T10:00:00.000Z',
            updatedAt: '2026-06-19T14:30:00.000Z',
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
        const timestamp = {toDate: () => new Date('2026-06-18T10:00:00.000Z')};
        const data = {name: 'Test', createdAt: timestamp};
        const result = formatDocumentDates(data);
        expect(result.createdAt).toBe('2026-06-18T10:00:00.000Z');
        expect(data.createdAt).toBe(timestamp);
    });
});

describe('formatDateTime', () => {
    test('returns "—" for null', () => {
        expect(formatDateTime(null)).toBe('—');
    });

    test('returns "—" for undefined', () => {
        expect(formatDateTime(undefined)).toBe('—');
    });

    test('returns "—" for empty string', () => {
        expect(formatDateTime('')).toBe('—');
    });

    // No-Z strings parse as LOCAL time → deterministic expectation
    test('formats local datetime string to "MMM D, YYYY - HH:mm"', () => {
        expect(formatDateTime('2026-01-15T09:30:00')).toBe('Jan 15, 2026 - 09:30');
    });

    test('formats end-of-year datetime', () => {
        expect(formatDateTime('2026-12-31T23:05:00')).toBe('Dec 31, 2026 - 23:05');
    });

    test('pads single-digit hours and minutes', () => {
        expect(formatDateTime('2026-08-19T04:08:00')).toBe('Aug 19, 2026 - 04:08');
    });

    test('returns raw string when parsing fails', () => {
        expect(formatDateTime('not-a-date')).toBe('not-a-date');
    });
});

describe('formatDateMedium', () => {
    test('returns "—" for null', () => {
        expect(formatDateMedium(null)).toBe('—');
    });

    test('returns "—" for undefined', () => {
        expect(formatDateMedium(undefined)).toBe('—');
    });

    test('formats date-only business field without time', () => {
        expect(formatDateMedium('2026-01-15T09:30:00')).toBe('Jan 15, 2026');
    });

    test('formats plain date-only string', () => {
        expect(formatDateMedium('2026-01-15')).toBe('Jan 15, 2026');
    });

    test('does not fabricate "- 00:00" suffix', () => {
        const result = formatDateMedium('2026-01-15T09:30:00');
        expect(result).not.toContain('- 00:00');
        expect(result).toBe('Jan 15, 2026');
    });

    test('returns raw string when parsing fails', () => {
        expect(formatDateMedium('not-a-date')).toBe('not-a-date');
    });
});

describe('formatDateDayMonthYear', () => {
    test('formats date-only business field as DD-MM-YYYY', () => {
        expect(formatDateDayMonthYear('2026-07-15')).toBe('15-07-2026');
    });

    test('formats ISO date string as DD-MM-YYYY', () => {
        expect(formatDateDayMonthYear('2026-07-15T20:00:00Z')).toBe('15-07-2026');
    });

    test('returns em dash for null and raw string for invalid input', () => {
        expect(formatDateDayMonthYear(null)).toBe('—');
        expect(formatDateDayMonthYear('not-a-date')).toBe('not-a-date');
    });
});

test('names the day of the week in full', () => {
    expect(getTodaysDayName(new Date('2026-05-29T12:00:00'))).toBe('Friday');
});

import {expect, test, describe} from 'vitest';

import {
    formatDateToISO,
    timestampToDateString,
    formatDocumentDates,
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

import {describe, expect, test} from 'vitest';

import {formatDate} from '@modules/floors/utils/floorMapUtils';

describe('formatDate', () => {
    test('returns "—" for null', () => {
        expect(formatDate(null)).toBe('—');
    });

    test('returns "—" for undefined', () => {
        expect(formatDate(undefined)).toBe('—');
    });

    test('formats ISO date string', () => {
        expect(formatDate('2026-06-18T10:00:00Z')).toBe('Jun 18, 2026');
    });

    test('formats date-only string', () => {
        expect(formatDate('2026-06-18')).toBe('Jun 18, 2026');
    });

    test('formats end of year date', () => {
        expect(formatDate('2026-12-31')).toBe('Dec 31, 2026');
    });

    test('formats early year date', () => {
        expect(formatDate('2026-01-05')).toBe('Jan 05, 2026');
    });

    test('returns the string as-is if not a valid date', () => {
        expect(formatDate('not-a-date')).toBe('not-a-date');
    });
});

import {vi, describe, expect, test, afterAll, beforeAll} from 'vitest';

import {getEventRelativeLabel} from '@modules/reservations/utils/eventLabels';

const FIXED_NOW = new Date('2026-06-15T12:00:00');

describe('getEventRelativeLabel', () => {
    beforeAll(() => {
        vi.useFakeTimers();
        vi.setSystemTime(FIXED_NOW);
    });

    afterAll(() => {
        vi.useRealTimers();
    });

    test('returns "Today" for today\'s date', () => {
        const result = getEventRelativeLabel('2026-06-15T10:00:00');
        expect(result).toBe('Today');
    });

    test('returns "Tomorrow" for tomorrow', () => {
        const result = getEventRelativeLabel('2026-06-16T10:00:00');
        expect(result).toBe('Tomorrow');
    });

    test('returns "This Week" for dates 2-7 days from now', () => {
        // 2 days from now
        expect(getEventRelativeLabel('2026-06-17T10:00:00')).toBe('This Week');
        // 3 days from now
        expect(getEventRelativeLabel('2026-06-18T10:00:00')).toBe('This Week');
        // 7 days from now
        expect(getEventRelativeLabel('2026-06-22T10:00:00')).toBe('This Week');
    });

    test('returns formatted date for dates beyond 7 days', () => {
        const result = getEventRelativeLabel('2026-07-01T10:00:00');
        // Should be in format like "01 Jul"
        expect(result).toMatch(/^\d{2} [A-Z][a-z]{2}$/);
    });
});

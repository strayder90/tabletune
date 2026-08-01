import {describe, expect, test} from 'vitest';

import {
    formatOperationsDate,
    getGreeting,
    getTodaysDayName,
} from '@modules/dashboard/utils/dashboardEvents';

describe('getGreeting', () => {
    test("returns 'Good morning' before 12pm", () => {
        expect(getGreeting(new Date('2026-05-29T08:00:00'))).toBe('Good morning');
    });

    test("returns 'Good afternoon' between 12pm and 6pm", () => {
        expect(getGreeting(new Date('2026-05-29T14:00:00'))).toBe('Good afternoon');
    });

    test("returns 'Good evening' after 6pm", () => {
        expect(getGreeting(new Date('2026-05-29T20:00:00'))).toBe('Good evening');
    });
});

describe('getTodaysDayName', () => {
    test('returns the day name for a given date', () => {
        expect(getTodaysDayName(new Date('2026-05-29'))).toBe('Friday');
    });
});

describe('formatOperationsDate', () => {
    test('formats a Date in long format', () => {
        const result = formatOperationsDate(new Date('2026-05-29'));
        expect(result).toBe('Friday, May 29');
    });
});

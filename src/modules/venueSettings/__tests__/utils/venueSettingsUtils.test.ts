import {describe, expect, test} from 'vitest';

import {timeAgo, formatDimensions, formatGridStep, isValidHexColor} from '@modules/venueSettings/utils/venueSettingsUtils';

describe('timeAgo', () => {
    test('returns "just now" for less than 30 seconds', () => {
        const now = new Date();

        expect(timeAgo(now)).toBe('just now');
    });

    test('returns "just now" for a Date 5 seconds ago', () => {
        const date = new Date(Date.now() - 5000);

        expect(timeAgo(date)).toBe('just now');
    });

    test('returns "Xm ago" for minutes', () => {
        const date = new Date(Date.now() - 5 * 60 * 1000);

        expect(timeAgo(date)).toBe('5m ago');
    });

    test('returns "Xh ago" for hours', () => {
        const date = new Date(Date.now() - 2 * 60 * 60 * 1000);

        expect(timeAgo(date)).toBe('2h ago');
    });

    test('returns "Xd ago" for days', () => {
        const date = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);

        expect(timeAgo(date)).toBe('3d ago');
    });

    test('returns "Xw ago" for weeks', () => {
        const date = new Date(Date.now() - 2 * 7 * 24 * 60 * 60 * 1000);

        expect(timeAgo(date)).toBe('2w ago');
    });

    test('returns formatted date for older dates', () => {
        // Use a date more than 30 days ago (with fixed known value)
        const date = new Date(Date.now() - 45 * 24 * 60 * 60 * 1000);
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        const expected = `${months[date.getMonth()]} ${String(date.getDate()).padStart(2, '0')}, ${date.getFullYear()}`;

        expect(timeAgo(date)).toBe(expected);
    });

    test('handles DD/MM/YYYY string dates', () => {
        // Today's date in DD/MM/YYYY format — relative to midnight, timeAgo
        // result depends on current time so check by pattern not exact value
        const now = new Date();
        const day = String(now.getDate()).padStart(2, '0');
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const year = now.getFullYear();
        const todayStr = `${day}/${month}/${year}`;

        const result = timeAgo(todayStr);

        // Accept "just now", "Xm ago", "Xh ago" — any time-of-day result
        expect(result).toMatch(/^(just now|\d+m ago|\d+h ago)$/);
    });

    test('returns empty string for null', () => {
        expect(timeAgo(null)).toBe('');
    });

    test('returns empty string for undefined', () => {
        expect(timeAgo(undefined)).toBe('');
    });

    test('handles edge case of exactly 30 seconds', () => {
        const date = new Date(Date.now() - 30 * 1000);

        // 30s is not < 30, so it should go to minutes: 0m ago
        expect(timeAgo(date)).toBe('0m ago');
    });
});

describe('formatDimensions', () => {
    test('returns formatted dimensions for positive values', () => {
        expect(formatDimensions(1200, 800)).toBe('1200×800');
    });

    test('returns "—" for zero width', () => {
        expect(formatDimensions(0, 800)).toBe('—');
    });

    test('returns "—" for zero height', () => {
        expect(formatDimensions(1200, 0)).toBe('—');
    });

    test('returns "—" for both zero', () => {
        expect(formatDimensions(0, 0)).toBe('—');
    });

    test('handles single digit values', () => {
        expect(formatDimensions(5, 10)).toBe('5×10');
    });
});

describe('formatGridStep', () => {
    test('returns formatted step for positive value', () => {
        expect(formatGridStep(24)).toBe('24px');
    });

    test('returns "—" for zero', () => {
        expect(formatGridStep(0)).toBe('—');
    });

    test('handles single digit', () => {
        expect(formatGridStep(8)).toBe('8px');
    });
});

describe('isValidHexColor', () => {
    test('accepts #RGB format', () => {
        expect(isValidHexColor('#fff')).toBe(true);
        expect(isValidHexColor('#000')).toBe(true);
        expect(isValidHexColor('#abc')).toBe(true);
    });

    test('accepts #RRGGBB format', () => {
        expect(isValidHexColor('#ffffff')).toBe(true);
        expect(isValidHexColor('#333333')).toBe(true);
        expect(isValidHexColor('#a1b2c3')).toBe(true);
    });

    test('accepts #RRGGBBAA format', () => {
        expect(isValidHexColor('#ffffffff')).toBe(true);
        expect(isValidHexColor('#33333380')).toBe(true);
    });

    test('accepts #RGBA format', () => {
        expect(isValidHexColor('#ffff')).toBe(true);
        expect(isValidHexColor('#3333')).toBe(true);
    });

    test('rejects invalid strings', () => {
        expect(isValidHexColor('xyz')).toBe(false);
        expect(isValidHexColor('#xyz')).toBe(false);
        expect(isValidHexColor('#12')).toBe(false);
    });

    test('rejects null', () => {
        expect(isValidHexColor(null)).toBe(false);
    });

    test('rejects undefined', () => {
        expect(isValidHexColor(undefined)).toBe(false);
    });

    test('rejects empty string', () => {
        expect(isValidHexColor('')).toBe(false);
    });

    test('rejects color without hash', () => {
        expect(isValidHexColor('ffffff')).toBe(false);
    });
});

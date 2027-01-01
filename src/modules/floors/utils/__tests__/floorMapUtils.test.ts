import {describe, expect, test} from 'vitest';

import {copyName, formatDate, isValidHexColor} from '@modules/floors/utils/floorMapUtils';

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

describe('the name of a copy', () => {
    test.each([
        ['Terrace', [], 'Terrace copy'],
        ['Terrace', ['terrace copy '], 'Terrace copy 2'],
        ['Terrace', ['Terrace copy', 'Terrace copy 2'], 'Terrace copy 3'],
    ])('of %s beside %j is free', (name, taken, expected) => {
        expect(copyName(name, taken)).toBe(expected);
    });

    test('never becomes longer than a floor map may be called', () => {
        const copy = copyName('x'.repeat(100), []);

        expect(copy).toHaveLength(100);
        expect(copy.endsWith(' copy')).toBe(true);
    });
});

test.each([['#abc', true], ['#a1b2c3', true], ['#a1b2c3ff', true], ['red', false], ['#12', false], ['', false], [null, false]])('%s as a color: %s', (color, valid) => {
    expect(isValidHexColor(color)).toBe(valid);
});

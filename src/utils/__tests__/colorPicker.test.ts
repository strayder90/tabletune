import {describe, expect, test} from 'vitest';

import {hexToHsv, hexToRgb, hsvToHex, normalizeHex} from '@/utils/colorPicker';

describe('color picker colors', () => {
    test('normalizes short and long HEX values and rejects invalid input', () => {
        expect(normalizeHex(' #AbC ')).toBe('#aabbcc');
        expect(normalizeHex('1234EF')).toBe('#1234ef');
        expect(normalizeHex('#12xz00')).toBeNull();
        expect(normalizeHex('')).toBeNull();
    });

    test('round trips saturated, neutral and dark colors through HSV', () => {
        for (const hex of ['#ff0000', '#6366f1', '#00ff88', '#ffffff', '#000000', '#101820']) {
            expect(hsvToHex(hexToHsv(hex))).toBe(hex);
        }
    });

    test.each([
        [0, '#ff0000'], [60, '#ffff00'], [90, '#80ff00'], [120, '#00ff00'], [180, '#00ffff'], [210, '#0080ff'], [240, '#0000ff'], [270, '#8000ff'], [300, '#ff00ff'],
    ])('turns the hue %i into %s', (h, hex) => {
        expect(hsvToHex({h, s: 1, v: 1})).toBe(hex);
        expect(hexToHsv(hex).h).toBeCloseTo(h, 0);
    });

    test('starts at black with something that is no colour, instead of an unusable picker', () => {
        expect(hexToRgb('nonsense')).toEqual([0, 0, 0]);
        expect(hexToHsv('nonsense')).toMatchObject({s: 0, v: 0});
    });
});

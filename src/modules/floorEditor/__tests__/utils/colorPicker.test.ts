import {describe, expect, it} from 'vitest';

import {hexToHsv, hsvToHex, normalizeHex} from '@modules/floorEditor/utils/colorPicker';

describe('color picker colors', () => {
    it('normalizes short and long HEX values and rejects invalid input', () => {
        expect(normalizeHex(' #AbC ')).toBe('#aabbcc');
        expect(normalizeHex('1234EF')).toBe('#1234ef');
        expect(normalizeHex('#12xz00')).toBeNull();
        expect(normalizeHex('')).toBeNull();
    });

    it('round trips saturated, neutral and dark colors through HSV', () => {
        for (const hex of ['#ff0000', '#6366f1', '#00ff88', '#ffffff', '#000000', '#101820']) {
            expect(hsvToHex(hexToHsv(hex))).toBe(hex);
        }
    });
});

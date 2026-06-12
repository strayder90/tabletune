import {describe, expect, test} from 'vitest';

import {
    DEFAULT_STATUS_COLORS,
    getTableDimensions,
    getCircleDimensions,
    getCornerRadius,
} from '@modules/floorEditor/utils/tableUtils';

describe('DEFAULT_STATUS_COLORS', () => {
    test('free status has green fill/stroke/text', () => {
        expect(DEFAULT_STATUS_COLORS.free).toEqual({
            fill: 'rgba(34,197,94,.12)',
            stroke: '#22c55e',
            text: '#22c55e',
        });
    });

    test('reserved status has yellow fill/stroke/text', () => {
        expect(DEFAULT_STATUS_COLORS.reserved).toEqual({
            fill: 'rgba(250,204,21,.12)',
            stroke: '#eab308',
            text: '#eab308',
        });
    });

    test('confirmed status has blue fill/stroke/text', () => {
        expect(DEFAULT_STATUS_COLORS.confirmed).toEqual({
            fill: 'rgba(59,130,246,.12)',
            stroke: '#3b82f6',
            text: '#3b82f6',
        });
    });

    test('occupied status has red fill/stroke/text', () => {
        expect(DEFAULT_STATUS_COLORS.occupied).toEqual({
            fill: 'rgba(239,68,68,.12)',
            stroke: '#ef4444',
            text: '#ef4444',
        });
    });
});

describe('getCircleDimensions', () => {
    test('returns CircleDimensions with radius computed from capacity: radius = 24 + capacity * 2', () => {
        const result = getCircleDimensions(4);
        expect(result.radius).toBe(32); // 24 + 4 * 2
        expect(result.width).toBe(64); // 32 * 2
        expect(result.height).toBe(64);
    });

    test('capacity of 0 gives radius 24', () => {
        const result = getCircleDimensions(0);
        expect(result.radius).toBe(24);
        expect(result.width).toBe(48);
        expect(result.height).toBe(48);
    });

    test('capacity of 8 gives radius 40', () => {
        const result = getCircleDimensions(8);
        expect(result.radius).toBe(40); // 24 + 8 * 2
        expect(result.width).toBe(80);
        expect(result.height).toBe(80);
    });

    test('radius is always non-nullable', () => {
        const result = getCircleDimensions(4);
        // TS compile-time check: radius must be number, not number | undefined
        const _radiusCheck: number = result.radius;
        expect(_radiusCheck).toBe(32);
    });
});

describe('getTableDimensions', () => {
    describe('round tables', () => {
        test('computes radius from capacity: radius = 24 + capacity * 2', () => {
            const result = getTableDimensions('round', 4);
            expect(result.radius).toBe(32); // 24 + 4 * 2
            expect(result.width).toBe(64); // 32 * 2
            expect(result.height).toBe(64);
        });

        test('capacity of 0 gives radius 24', () => {
            const result = getTableDimensions('round', 0);
            expect(result.radius).toBe(24);
            expect(result.width).toBe(48);
            expect(result.height).toBe(48);
        });

        test('capacity of 8 gives radius 40', () => {
            const result = getTableDimensions('round', 8);
            expect(result.radius).toBe(40); // 24 + 8 * 2
            expect(result.width).toBe(80);
            expect(result.height).toBe(80);
        });

        test('ignores stored width/height for round tables', () => {
            // Round tables always derive from capacity regardless of stored values
            const result = getTableDimensions('round', 6, 100, 100);
            expect(result.radius).toBe(36); // 24 + 6 * 2
            expect(result.width).toBe(72);
            expect(result.height).toBe(72);
        });
    });

    describe('square tables', () => {
        test('uses default 60x60 when no stored dimensions', () => {
            const result = getTableDimensions('square', 4);
            expect(result.width).toBe(60);
            expect(result.height).toBe(60);
            expect(result.radius).toBeUndefined();
        });

        test('uses stored width/height when provided', () => {
            const result = getTableDimensions('square', 4, 80, 80);
            expect(result.width).toBe(80);
            expect(result.height).toBe(80);
        });

        test('uses default for null stored dimensions', () => {
            const result = getTableDimensions('square', 4, null, null);
            expect(result.width).toBe(60);
            expect(result.height).toBe(60);
        });
    });

    describe('rectangle tables', () => {
        test('uses default 80x50 when no stored dimensions', () => {
            const result = getTableDimensions('rectangle', 4);
            expect(result.width).toBe(80);
            expect(result.height).toBe(50);
        });

        test('uses stored width/height when provided', () => {
            const result = getTableDimensions('rectangle', 4, 100, 60);
            expect(result.width).toBe(100);
            expect(result.height).toBe(60);
        });
    });

    describe('vip_booth tables', () => {
        test('uses default 80x60 when no stored dimensions', () => {
            const result = getTableDimensions('vip_booth', 4);
            expect(result.width).toBe(80);
            expect(result.height).toBe(60);
        });

        test('uses stored width/height when provided', () => {
            const result = getTableDimensions('vip_booth', 4, 120, 70);
            expect(result.width).toBe(120);
            expect(result.height).toBe(70);
        });
    });
});

describe('getCornerRadius', () => {
    test('vip_booth returns 8', () => {
        expect(getCornerRadius('vip_booth')).toBe(8);
    });

    test('round returns 0', () => {
        expect(getCornerRadius('round')).toBe(0);
    });

    test('square returns 0', () => {
        expect(getCornerRadius('square')).toBe(0);
    });

    test('rectangle returns 0', () => {
        expect(getCornerRadius('rectangle')).toBe(0);
    });
});

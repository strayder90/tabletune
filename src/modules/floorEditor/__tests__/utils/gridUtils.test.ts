import {describe, expect, test} from 'vitest';

import {
    GRID_SPACING,
    GRID_EXTENT,
    GRID_DOT_RADIUS,
    GRID_DOT_COLOR,
    MIN_ZOOM,
    MAX_ZOOM,
    ZOOM_FACTOR,
} from '@modules/floorEditor/utils/gridUtils';

describe('gridUtils', () => {
    test('GRID_SPACING equals 40', () => {
        expect(GRID_SPACING).toBe(40);
    });

    test('GRID_EXTENT equals 2000', () => {
        expect(GRID_EXTENT).toBe(2000);
    });

    test('GRID_DOT_RADIUS equals 1.5', () => {
        expect(GRID_DOT_RADIUS).toBe(1.5);
    });

    test('GRID_DOT_COLOR is a semi-transparent white rgba string', () => {
        expect(GRID_DOT_COLOR).toBe('rgba(255, 255, 255, 0.06)');
    });

    test('MIN_ZOOM equals 0.1', () => {
        expect(MIN_ZOOM).toBe(0.1);
    });

    test('MAX_ZOOM equals 5', () => {
        expect(MAX_ZOOM).toBe(5);
    });

    test('ZOOM_FACTOR equals 0.9', () => {
        expect(ZOOM_FACTOR).toBe(0.9);
    });

    test('all constants are exported and have correct types', () => {
        expect(typeof GRID_SPACING).toBe('number');
        expect(typeof GRID_EXTENT).toBe('number');
        expect(typeof GRID_DOT_RADIUS).toBe('number');
        expect(typeof GRID_DOT_COLOR).toBe('string');
        expect(typeof MIN_ZOOM).toBe('number');
        expect(typeof MAX_ZOOM).toBe('number');
        expect(typeof ZOOM_FACTOR).toBe('number');
    });

    test('zoom range is valid (MIN < MAX)', () => {
        expect(MIN_ZOOM).toBeLessThan(MAX_ZOOM);
    });

    test('ZOOM_FACTOR is between 0 and 1', () => {
        expect(ZOOM_FACTOR).toBeGreaterThan(0);
        expect(ZOOM_FACTOR).toBeLessThan(1);
    });
});

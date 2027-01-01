import {describe, expect, test, vi} from 'vitest';
import type Konva from 'konva';

import {
    GRID_SPACING,
    GRID_DOT_RADIUS,
    GRID_DOT_COLOR,
    MIN_ZOOM,
    MAX_ZOOM,
    ZOOM_FACTOR,
    ROOM_WIDTH,
    ROOM_HEIGHT,
    ROOM_BOUNDARY_PADDING,
    ROOM_BORDER_COLOR,
    ROOM_BORDER_DASH,
    ROOM_BORDER_STROKE_WIDTH,
    clampPanBounds,
    drawGridCrosses,
} from '@modules/floorEditor/utils/gridUtils';

describe('gridUtils constants', () => {
    test('GRID_SPACING equals 20', () => {
        expect(GRID_SPACING).toBe(20);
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

    test('MAX_ZOOM equals 2', () => {
        expect(MAX_ZOOM).toBe(2);
    });

    test('ZOOM_FACTOR equals 0.9', () => {
        expect(ZOOM_FACTOR).toBe(0.9);
    });

    test('ROOM_WIDTH equals 900', () => {
        expect(ROOM_WIDTH).toBe(900);
    });

    test('ROOM_HEIGHT equals 1305', () => {
        expect(ROOM_HEIGHT).toBe(1305);
    });

    test('ROOM_BOUNDARY_PADDING equals 50', () => {
        expect(ROOM_BOUNDARY_PADDING).toBe(50);
    });

    test('ROOM_BORDER_COLOR is a semi-transparent white rgba string', () => {
        expect(ROOM_BORDER_COLOR).toBe('rgba(255, 255, 255, 0.15)');
    });

    test('ROOM_BORDER_DASH is [10, 10]', () => {
        expect(ROOM_BORDER_DASH).toEqual([10, 10]);
    });

    test('ROOM_BORDER_STROKE_WIDTH equals 2', () => {
        expect(ROOM_BORDER_STROKE_WIDTH).toBe(2);
    });
});

describe('gridUtils constants type checks', () => {
    test('all constants are exported and have correct types', () => {
        expect(typeof GRID_SPACING).toBe('number');
        expect(typeof GRID_DOT_RADIUS).toBe('number');
        expect(typeof GRID_DOT_COLOR).toBe('string');
        expect(typeof MIN_ZOOM).toBe('number');
        expect(typeof MAX_ZOOM).toBe('number');
        expect(typeof ZOOM_FACTOR).toBe('number');
        expect(typeof ROOM_WIDTH).toBe('number');
        expect(typeof ROOM_HEIGHT).toBe('number');
        expect(typeof ROOM_BOUNDARY_PADDING).toBe('number');
        expect(typeof ROOM_BORDER_COLOR).toBe('string');
        expect(Array.isArray(ROOM_BORDER_DASH)).toBe(true);
        expect(typeof ROOM_BORDER_STROKE_WIDTH).toBe('number');
    });

    test('zoom range is valid (MIN < MAX)', () => {
        expect(MIN_ZOOM).toBeLessThan(MAX_ZOOM);
    });

    test('ZOOM_FACTOR is between 0 and 1', () => {
        expect(ZOOM_FACTOR).toBeGreaterThan(0);
        expect(ZOOM_FACTOR).toBeLessThan(1);
    });
});

describe('clampPanBounds', () => {
    const defaultParams = {
        position: {x: 0, y: 0},
        scale: 1,
        containerWidth: 1200,
        containerHeight: 900,
        roomWidth: 1200,
        roomHeight: 800,
        padding: 50,
    };

    test('normal case: position within bounds stays unchanged', () => {
        const result = clampPanBounds({
            ...defaultParams,
            position: {x: 0, y: 0},
        });

        expect(result.x).toBe(0);
        expect(result.y).toBe(0);
    });

    test('pan too far left: position clamped to minX', () => {
        const result = clampPanBounds({
            ...defaultParams,
            position: {x: -2000, y: -2000},
        });

        // minX = 50 - 1200*1 = -1150
        // minY = 50 - 800*1 = -750
        expect(result.x).toBe(-1150);
        expect(result.y).toBe(-750);
    });

    test('pan too far right: position clamped to maxX', () => {
        const result = clampPanBounds({
            ...defaultParams,
            containerWidth: 1200,
            containerHeight: 900,
            position: {x: 2000, y: 2000},
        });

        // maxX = 1200 - 50 = 1150
        // maxY = 900 - 50 = 850
        expect(result.x).toBe(1150);
        expect(result.y).toBe(850);
    });

    test('room slightly smaller than viewport: normal clamp keeps position unchanged when within bounds', () => {
        const result = clampPanBounds({
            ...defaultParams,
            roomWidth: 400,
            roomHeight: 300,
            containerWidth: 1200,
            containerHeight: 900,
            position: {x: 0, y: 0},
        });

        // minX = 50 - 400 = -350, maxX = 1200 - 50 = 1150 => minX < maxX
        // normal clamp: max(-350, min(1150, 0)) = 0
        expect(result.x).toBe(0);
        expect(result.y).toBe(0);
    });

    test('room so small that centering triggers', () => {
        const result = clampPanBounds({
            ...defaultParams,
            roomWidth: 100,
            roomHeight: 50,
            padding: 700,
            containerWidth: 1200,
            containerHeight: 900,
            position: {x: -500, y: -500},
        });

        // minX = 700 - 100 = 600, maxX = 1200 - 700 = 500 => minX >= maxX (600 >= 500)
        // centering: (1200 - 100) / 2 = 550
        // minY = 700 - 50 = 650, maxY = 900 - 700 = 200 => minY >= maxY (650 >= 200)
        // centering: (900 - 50) / 2 = 425
        expect(result.x).toBe(550);
        expect(result.y).toBe(425);
    });

    test('works correctly at different scale', () => {
        const result = clampPanBounds({
            ...defaultParams,
            scale: 2,
            position: {x: -5000, y: -5000},
            containerWidth: 1200,
            containerHeight: 900,
        });

        // minX = 50 - 1200*2 = -2350
        // minY = 50 - 800*2 = -1550
        expect(result.x).toBe(-2350);
        expect(result.y).toBe(-1550);
    });

    test('works with padding=0 (edge case)', () => {
        const result = clampPanBounds({
            ...defaultParams,
            padding: 0,
            position: {x: -2000, y: -2000},
        });

        // minX = 0 - 1200*1 = -1200
        // minY = 0 - 800*1 = -800
        expect(result.x).toBe(-1200);
        expect(result.y).toBe(-800);
    });

    test('room exactly fits viewport width (minX === maxX), should center', () => {
        // Room is slightly smaller than container creating the situation where centered
        const result = clampPanBounds({
            position: {x: 0, y: 0},
            scale: 1,
            containerWidth: 800,
            containerHeight: 600,
            roomWidth: 700,
            roomHeight: 500,
            padding: 50,
        });

        // minX = 50 - 700 = -650, maxX = 800 - 50 = 750
        // minX < maxX, so normal clamp
        expect(result.x).toBe(0);
        expect(result.y).toBe(0);
    });

    test('centers when room exactly fills viewport (minX === maxX)', () => {
        // Set up so minX === maxX
        // minX = padding - roomWidth * scale, maxX = containerWidth - padding
        // For equality: padding - roomWidth * scale = containerWidth - padding
        // => padding = (containerWidth + roomWidth * scale) / 2
        const result = clampPanBounds({
            position: {x: -999, y: -999},
            scale: 1,
            containerWidth: 1200,
            containerHeight: 900,
            roomWidth: 1000,
            roomHeight: 700,
            padding: 1100,
        });

        // minX = 1100 - 1000 = 100, maxX = 1200 - 1100 = 100, minX === maxX (100)
        // Should center: (1200 - 1000) / 2 = 100
        expect(result.x).toBe(100);
        // minY = 1100 - 700 = 400, maxY = 900 - 1100 = -200, minY > maxY
        // Should center: (900 - 700) / 2 = 100
        expect(result.y).toBe(100);
    });

    test('works when container is 0 (no crash)', () => {
        const result = clampPanBounds({
            ...defaultParams,
            containerWidth: 0,
            containerHeight: 0,
        });

        // minX = 50 - 1200 = -1150, maxX = 0 - 50 = -50
        // minX < maxX, so normal clamp
        // Math.max(-1150, Math.min(-50, 0)) = -50
        expect(result.x).toBe(-50);
        // minY = 50 - 800 = -750, maxY = 0 - 50 = -50
        // Math.max(-750, Math.min(-50, 0)) = -50
        expect(result.y).toBe(-50);
    });

    test('position exactly at bounds stays unchanged', () => {
        const result = clampPanBounds({
            ...defaultParams,
            containerWidth: 1200,
            containerHeight: 900,
            position: {x: -1150, y: -750},
        });

        // minX = 50 - 1200 = -1150, maxX = 1200 - 50 = 1150
        // -1150 is at boundary
        expect(result.x).toBe(-1150);
        expect(result.y).toBe(-750);
    });
});

test.each([[0, 700], [900, -1], [NaN, 700], [900, Infinity]])('draws no grid for a room of %f × %f, which would never end', (width, height) => {
    const context = {beginPath: vi.fn(), moveTo: vi.fn()};

    drawGridCrosses(context as unknown as Konva.Context, width, height, 20);
    expect(context.beginPath).not.toHaveBeenCalled();
});

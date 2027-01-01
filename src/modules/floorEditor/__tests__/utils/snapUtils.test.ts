import {describe, expect, test} from 'vitest';

import {snapToGrid, getViewportCenter, DEFAULT_GRID_STEP, GUIDE_X, GUIDE_Y, clampToRoomBounds, snapDropped} from '@modules/floorEditor/utils/snapUtils';

describe('DEFAULT_GRID_STEP', () => {
    test('equals 8', () => {
        expect(DEFAULT_GRID_STEP).toBe(8);
    });
});

describe('snapToGrid', () => {
    test('snaps to the nearest grid step', () => {
        expect(snapToGrid(17, 8)).toBe(16);
        expect(snapToGrid(10, 8)).toBe(8);
        expect(snapToGrid(35, 48)).toBe(48);
        expect(snapToGrid(0, 8)).toBe(0);
        expect(snapToGrid(8, 8)).toBe(8);
    });

    test('uses default grid step of 8 when not provided', () => {
        expect(snapToGrid(10)).toBe(8);   // Math.round(10/8) = 1 → 8
        expect(snapToGrid(11)).toBe(8);   // Math.round(11/8) = 1 → 8
        expect(snapToGrid(12)).toBe(16);  // Math.round(12/8) = 2 → 16 (ties round up)
        expect(snapToGrid(13)).toBe(16);  // Math.round(13/8) = 2 → 16
        expect(snapToGrid(35)).toBe(32);  // Math.round(35/8) = 4 → 32
        expect(snapToGrid(36)).toBe(40);  // Math.round(36/8) = 5 → 40
    });

    test('handles negative values', () => {
        expect(snapToGrid(-10, 8)).toBe(-8);   // Math.round(-1.25) = -1 → -8
        expect(snapToGrid(-17, 8)).toBe(-16);  // Math.round(-2.125) = -2 → -16
        expect(snapToGrid(-35, 8)).toBe(-32);  // Math.round(-4.375) = -4 → -32
        expect(snapToGrid(-36, 8)).toBe(-32);  // Math.round(-4.5) = -4 (JS ties toward +∞)
        expect(snapToGrid(-37, 8)).toBe(-40);  // Math.round(-4.625) = -5 → -40
    });

    test('falls back to default grid step when gridStep is zero', () => {
        // 10/8 → 1 → 8
        expect(snapToGrid(10, 0)).toBe(8);
        // 12/8 → 2 → 16
        expect(snapToGrid(12, 0)).toBe(16);
        // 36/8 → 5 → 40
        expect(snapToGrid(36, 0)).toBe(40);
    });

    test('falls back to default grid step when gridStep is negative', () => {
        expect(snapToGrid(10, -24)).toBe(8);
        expect(snapToGrid(12, -24)).toBe(16);
        expect(snapToGrid(36, -24)).toBe(40);
    });

    test('handles fractional values', () => {
        expect(snapToGrid(12.3, 8)).toBe(16);  // 12.3/8 ≈ 1.5375 → round → 2 → 16
        expect(snapToGrid(11.7, 8)).toBe(8);   // 11.7/8 ≈ 1.4625 → round → 1 → 8
        expect(snapToGrid(35.9, 8)).toBe(32);  // 35.9/8 ≈ 4.4875 → round → 4 → 32
        expect(snapToGrid(36.1, 8)).toBe(40);  // 36.1/8 ≈ 4.5125 → round → 5 → 40
    });

    test('snaps exactly at midpoint', () => {
        // 4/8 = 0.5 → Math.round(0.5) = 1 (JS rounds ties up) → 8
        expect(snapToGrid(4, 8)).toBe(8);
        // 12/8 = 1.5 → Math.round(1.5) = 2 → 16
        expect(snapToGrid(12, 8)).toBe(16);
        expect(snapToGrid(0, 8)).toBe(0);
    });
});

describe('getViewportCenter', () => {
    test('computes center when no pan/zoom', () => {
        const result = getViewportCenter({
            containerWidth: 800,
            containerHeight: 600,
            position: {x: 0, y: 0},
            scale: 1,
        });

        expect(result.x).toBe(400);
        expect(result.y).toBe(300);
    });

    test('accounts for pan offset', () => {
        const result = getViewportCenter({
            containerWidth: 800,
            containerHeight: 600,
            position: {x: -200, y: -100},
            scale: 1,
        });

        // (800/2 - (-200)) / 1 = 600
        // (600/2 - (-100)) / 1 = 400
        expect(result.x).toBe(600);
        expect(result.y).toBe(400);
    });

    test('accounts for zoom scale', () => {
        const result = getViewportCenter({
            containerWidth: 800,
            containerHeight: 600,
            position: {x: 0, y: 0},
            scale: 2,
        });

        // (800/2 - 0) / 2 = 200
        // (600/2 - 0) / 2 = 150
        expect(result.x).toBe(200);
        expect(result.y).toBe(150);
    });

    test('accounts for both pan and zoom', () => {
        const result = getViewportCenter({
            containerWidth: 800,
            containerHeight: 600,
            position: {x: -200, y: -100},
            scale: 2,
        });

        // (800/2 - (-200)) / 2 = 300
        // (600/2 - (-100)) / 2 = 200
        expect(result.x).toBe(300);
        expect(result.y).toBe(200);
    });

    test('handles zero container size (edge case)', () => {
        const result = getViewportCenter({
            containerWidth: 0,
            containerHeight: 0,
            position: {x: 0, y: 0},
            scale: 1,
        });

        expect(result.x).toBe(0);
        expect(result.y).toBe(0);
    });

    test('handles negative pan offset (zoomed in on right side)', () => {
        const result = getViewportCenter({
            containerWidth: 800,
            containerHeight: 600,
            position: {x: 300, y: 200},
            scale: 0.5,
        });

        // (800/2 - 300) / 0.5 = 200
        // (600/2 - 200) / 0.5 = 200
        expect(result.x).toBe(200);
        expect(result.y).toBe(200);
    });
});

describe('clampToRoomBounds', () => {
    const roomWidth = 1200;
    const roomHeight = 800;

    test('round table: position inside room stays unchanged', () => {
        const result = clampToRoomBounds({
            x: 200,
            y: 200,
            width: 64,
            height: 64,
            isCenterAnchored: true,
            roomWidth,
            roomHeight,
        });

        // radius = 32, stays within [32, 1200-32] = [32, 1168]
        expect(result.x).toBe(200);
        expect(result.y).toBe(200);
    });

    test('round table: dragged past right wall, center clamped to roomWidth - radius', () => {
        const result = clampToRoomBounds({
            x: 2000,
            y: 2000,
            width: 64,
            height: 64,
            isCenterAnchored: true,
            roomWidth,
            roomHeight,
        });

        // radius = 32, clamp to roomWidth - radius = 1168
        expect(result.x).toBe(1168);
        expect(result.y).toBe(768);
    });

    test('round table: dragged past left wall, center clamped to radius', () => {
        const result = clampToRoomBounds({
            x: -100,
            y: -100,
            width: 64,
            height: 64,
            isCenterAnchored: true,
            roomWidth,
            roomHeight,
        });

        // radius = 32, clamp to radius = 32
        expect(result.x).toBe(32);
        expect(result.y).toBe(32);
    });

    test('rect table: dragged past left wall, x clamped to 0', () => {
        const result = clampToRoomBounds({
            x: -100,
            y: -100,
            width: 80,
            height: 60,
            isCenterAnchored: false,
            roomWidth,
            roomHeight,
        });

        expect(result.x).toBe(0);
        expect(result.y).toBe(0);
    });

    test('rect table: dragged past right wall, x clamped to roomWidth - width', () => {
        const result = clampToRoomBounds({
            x: 2000,
            y: 2000,
            width: 80,
            height: 60,
            isCenterAnchored: false,
            roomWidth,
            roomHeight,
        });

        expect(result.x).toBe(1120); // 1200 - 80
        expect(result.y).toBe(740);  // 800 - 60
    });

    test('round table: radius larger than room (clamps to nearest valid edge)', () => {
        const result = clampToRoomBounds({
            x: 0,
            y: 0,
            width: 2000,
            height: 2000,
            isCenterAnchored: true,
            roomWidth,
            roomHeight,
        });

        // radius = 1000, so min = 1000, max = 1200 - 1000 = 200
        // When min > max, Math.max(min, Math.min(max, v)) returns min
        // clamp(0, 1000, 200) = Math.max(1000, Math.min(200, 0)) = Math.max(1000, 0) = 1000
        expect(result.x).toBe(1000);
        expect(result.y).toBe(1000);
    });

    test('rect table: width larger than room (should center)', () => {
        const result = clampToRoomBounds({
            x: -500,
            y: -500,
            width: 2000,
            height: 1000,
            isCenterAnchored: false,
            roomWidth,
            roomHeight,
        });

        // width > roomWidth => center: (1200-2000)/2 = -400, rounded
        // height > roomHeight => center: (800-1000)/2 = -100, rounded
        expect(result.x).toBe(-400);
        expect(result.y).toBe(-100);
    });

    test('rect table: width and height both larger than room', () => {
        const result = clampToRoomBounds({
            x: 1000,
            y: 500,
            width: 1500,
            height: 1000,
            isCenterAnchored: false,
            roomWidth,
            roomHeight,
        });

        // width > roomWidth => center: (1200-1500)/2 = -150
        // height > roomHeight => center: (800-1000)/2 = -100
        expect(result.x).toBe(-150);
        expect(result.y).toBe(-100);
    });
});

describe('snapDropped', () => {
    const dropped = (guides: Record<string, boolean>) => ({x: () => 17, y: () => 21, getAttr: (name: string) => guides[name]});

    test.each([
        ['the grid', {}, {x: 20, y: 20}],
        ['a guide from top to bottom', {[GUIDE_X]: true}, {x: 17, y: 20}],
        ['a guide from side to side', {[GUIDE_Y]: true}, {x: 20, y: 21}],
    ])('an object stays on %s', (_name, guides, place) => {
        expect(snapDropped(dropped(guides) as never, 10)).toEqual(place);
    });
});

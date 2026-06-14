import {describe, expect, test} from 'vitest';

import {snapToGrid, getViewportCenter, DEFAULT_GRID_STEP, clampToRoomBounds} from '@modules/floorEditor/utils/snapUtils';

describe('DEFAULT_GRID_STEP', () => {
    test('equals 24', () => {
        expect(DEFAULT_GRID_STEP).toBe(24);
    });
});

describe('snapToGrid', () => {
    test('snaps to the nearest grid step', () => {
        expect(snapToGrid(17, 24)).toBe(24);
        expect(snapToGrid(10, 24)).toBe(0);
        expect(snapToGrid(35, 48)).toBe(48);
        expect(snapToGrid(0, 24)).toBe(0);
        expect(snapToGrid(24, 24)).toBe(24);
    });

    test('uses default grid step of 24 when not provided', () => {
        expect(snapToGrid(10)).toBe(0);   // Math.round(10/24) = 0 → 0
        expect(snapToGrid(11)).toBe(0);   // Math.round(11/24) = 0 → 0
        expect(snapToGrid(12)).toBe(24);  // Math.round(12/24) = 1 → 24 (ties round up)
        expect(snapToGrid(13)).toBe(24);  // Math.round(13/24) = 1 → 24
        expect(snapToGrid(35)).toBe(24);  // Math.round(35/24) = 1 → 24
        expect(snapToGrid(36)).toBe(48);  // Math.round(36/24) = 2 → 48
    });

    test('handles negative values', () => {
        expect(snapToGrid(-10, 24)).toBe(-0);  // 0 in JS, Math.round(-0.417) = 0
        expect(snapToGrid(-17, 24)).toBe(-24); // Math.round(-0.708) = -1 (JS ties up/infinity)
        expect(snapToGrid(-35, 24)).toBe(-24); // Math.round(-1.458) = -1
        expect(snapToGrid(-36, 24)).toBe(-24); // Math.round(-1.5) = -1 (JS ties toward +∞)
        expect(snapToGrid(-37, 24)).toBe(-48); // Math.round(-1.542) = -2
    });

    test('falls back to default grid step when gridStep is zero', () => {
        // 10/24 → 0 → 0
        expect(snapToGrid(10, 0)).toBe(0);
        // 12/24 → 1 → 24
        expect(snapToGrid(12, 0)).toBe(24);
        // 36/24 → 2 → 48
        expect(snapToGrid(36, 0)).toBe(48);
    });

    test('falls back to default grid step when gridStep is negative', () => {
        expect(snapToGrid(10, -24)).toBe(0);
        expect(snapToGrid(12, -24)).toBe(24);
        expect(snapToGrid(36, -24)).toBe(48);
    });

    test('handles fractional values', () => {
        expect(snapToGrid(12.3, 24)).toBe(24);  // 12.3/24 ≈ 0.5125 → round → 1 → 24
        expect(snapToGrid(11.7, 24)).toBe(0);   // 11.7/24 ≈ 0.4875 → round → 0 → 0
        expect(snapToGrid(35.9, 24)).toBe(24);  // 35.9/24 ≈ 1.496 → round → 1 → 24
        expect(snapToGrid(36.1, 24)).toBe(48);  // 36.1/24 ≈ 1.504 → round → 2 → 48
    });

    test('snaps exactly at midpoint', () => {
        // 12/24 = 0.5 → Math.round(0.5) = 1 (JS rounds ties up) → 24
        expect(snapToGrid(12, 24)).toBe(24);
        // 36/24 = 1.5 → Math.round(1.5) = 2 → 48
        expect(snapToGrid(36, 24)).toBe(48);
        expect(snapToGrid(0, 24)).toBe(0);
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

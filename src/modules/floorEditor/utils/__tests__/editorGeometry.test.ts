import {describe, expect, test} from 'vitest';
import type {Table} from '@/types/firestore';
import {findPlacement, boundTable, nextTableLabel, transformedTable} from '../editorGeometry';

const room = {roomWidth: 400, roomHeight: 300, x: 125, y: 120, width: 80, height: 50, round: false, rotation: 0};

describe('floor editor geometry', () => {
    test('clamps a rotated table by its visible corners', () => {
        const pos = boundTable({...room, x: 10, y: 280, rotation: 90});

        expect(pos.x).toBeCloseTo(50);
        expect(pos.y).toBeCloseTo(220);
    });

    test('persists round resizes as a diameter and keeps legacy sizing on rotation alone', () => {
        const round = {...room, round: true, height: 80, rotation: -45, x: 12};

        expect(transformedTable(round, 1.5, 1.5)).toEqual({positionX: 60, positionY: 120, diameter: 120, rotation: 315});
        expect(transformedTable(round, 1, 1)).toEqual({positionX: 40, positionY: 120, rotation: 315});
    });

    test('resizes rectangular tables independently and rejects a transform that cannot fit', () => {
        expect(transformedTable(room, 2, 1)).toMatchObject({width: 160, height: 50});
        expect(transformedTable({...room, rotation: 90}, 4, 1)).toBeNull();
    });

    test('keeps duplicates clear of both the original and a neighboring booth at a different anchor', () => {
        const tables = [
            {shape: 'round', capacity: 4, positionX: 240, positionY: 240},
            {shape: 'vip_booth', width: 80, height: 60, positionX: 320, positionY: 220},
        ] as Partial<Table>[] as Table[];
        const next = findPlacement({...room, width: 64, height: 64, round: true, x: 240, y: 240}, tables, 20);

        expect(next).not.toBeNull();
        expect(next!.x <= 148 || next!.y <= 148).toBe(true);
        expect(findPlacement({...room, roomWidth: 50}, tables, 20)).toBeNull();
    });

    test('avoids both existing and in-flight labels when duplicating', () => {
        expect(nextTableLabel([{label: ' t1 '}, {label: 'T4'}], new Set(['T2']))).toBe('T3');
    });

    test('keeps a new table away from walls and furniture, and gives up when they fill the floor', () => {
        const wall = {left: 0, top: 0, width: 400, height: 180};
        const place = findPlacement(room, [], 20, [wall]);

        expect(place!.y).toBeGreaterThanOrEqual(180);
        expect(findPlacement(room, [], 20, [{left: 0, top: 0, width: 400, height: 300}])).toBeNull();
    });
});

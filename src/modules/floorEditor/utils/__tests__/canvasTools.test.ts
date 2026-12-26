import {describe, expect, test} from 'vitest';

import type {Table} from '@/types/firestore';
import {canvasObjects, groupTranslation, layoutPositions, type CanvasObject} from '../canvasTools';

const objects: CanvasObject[] = [
    {key: 'table:a', x: 10, y: 10, left: 10, top: 10, width: 20, height: 20},
    {key: 'decor:b', x: 40, y: 20, left: 40, top: 20, width: 10, height: 20},
    {key: 'structure:c', x: 90, y: 30, left: 90, top: 30, width: 20, height: 20},
];

describe('canvas tools', () => {
    test('uses the visible bounds of rotated objects and the center anchor of round tables', () => {
        const table = {id: 'a', shape: 'round', capacity: 4, diameter: 40, positionX: 50, positionY: 60} as Table;
        const result = canvasObjects([table], [], [{id: 'b', type: 'shapeRectangle', x: 50, y: 20,
            width: 20, height: 10, rotation: 90, locked: false}]);

        expect(result[0]).toMatchObject({key: 'table:a', x: 50, y: 60, left: 30, top: 40});
        expect(result[1]).toMatchObject({key: 'decor:b', left: 40, top: 20});
        expect(result[1].width).toBeCloseTo(10);
    });

    test('aligns edges and distributes equal gaps while preserving spatial order', () => {
        expect(layoutPositions(objects, 'left', 200, 200).map(({left}) => left)).toEqual([10, 10, 10]);
        const distributed = layoutPositions(objects, 'horizontal', 200, 200);

        expect(distributed.map(({left}) => left)).toEqual([10, 55, 90]);
        expect(layoutPositions(objects.slice(0, 2), 'vertical', 200, 200)).toEqual([]);
    });

    test('clamps a group movement as a unit at the floor boundary', () => {
        expect(groupTranslation(objects, 100, -50, 120, 100)).toEqual({dx: 10, dy: -10});
    });
});

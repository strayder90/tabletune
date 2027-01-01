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

    test.each([
        ['right', [90, 100, 90], [10, 20, 30]],
        ['centerX', [50, 55, 50], [10, 20, 30]],
        ['bottom', [10, 40, 90], [30, 30, 30]],
        ['centerY', [10, 40, 90], [20, 20, 20]],
        ['top', [10, 40, 90], [10, 10, 10]],
    ] as const)('aligns to %s', (action, lefts, tops) => {
        const placed = layoutPositions(objects, action, 200, 200).sort((a, b) => a.key < b.key ? 1 : -1);
        const inOrder = ['table:a', 'decor:b', 'structure:c'].map((key) => placed.find((item) => item.key === key)!);

        expect(inOrder.map(({left}) => left)).toEqual(lefts);
        expect(inOrder.map(({top}) => top)).toEqual(tops);
    });

    test('leaves everything where it is when the result would not fit on the floor, or the objects overlap too much to spread', () => {
        expect(layoutPositions([...objects, {...objects[0], key: 'table:d', top: -50, y: -50}], 'left', 200, 200)).toEqual([]);
        expect(layoutPositions(objects.map((item) => ({...item, left: 10, x: 10})), 'horizontal', 200, 200)).toEqual([]);
        expect(groupTranslation([], 5, 5, 100, 100)).toEqual({dx: 0, dy: 0});
    });
});

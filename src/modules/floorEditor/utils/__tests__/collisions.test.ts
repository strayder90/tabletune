import {describe, expect, test} from 'vitest';

import type {DecorElement, Table} from '@/types/firestore';
import {findCollisions, solidObjects} from '@modules/floorEditor/utils/collisions';
import {makeStructure} from '@modules/floorEditor/utils/structureGeometry';

const table = (id: string, positionX: number, positionY: number, changes: Partial<Table> = {}): Table => ({id, venueId: 'v', floorMapId: 'f',
    label: id, shape: 'square', capacity: 4, positionX, positionY, width: 80, height: 80, rotation: 0, createdAt: '', updatedAt: '', ...changes});
const colliding = (...args: Parameters<typeof solidObjects>) => findCollisions(solidObjects(...args)).map(({key}) => key).sort();

describe('overlapping objects', () => {
    test('reports tables that overlap, but not tables that only touch', () => {
        expect(colliding([table('a', 0, 0), table('b', 80, 0), table('c', 150, 0)], [], [])).toEqual(['table:b', 'table:c']);
    });

    test('uses the true outline of round and rotated tables, not their bounding boxes', () => {
        const round = {shape: 'round' as const, diameter: 80};

        expect(colliding([table('a', 40, 40, round), table('b', 105, 105, round)], [], [])).toEqual([]);
        // A square turned by 45 degrees reaches x = 156, but only at the height of its corner.
        expect(colliding([table('a', 100, 0, {rotation: 45}), table('b', 130, 95)], [], [])).toEqual([]);
        expect(colliding([table('a', 100, 0, {rotation: 45}), table('b', 130, 60)], [], [])).toEqual(['table:a', 'table:b']);
    });

    test('counts walls and bars as solid, but not doors, chairs or two walls that cross', () => {
        const wall = {...makeStructure('wall', 0, 0, 10), id: 'wall', x: 0, y: 40, width: 200, height: 10, rotation: 0};
        const item = (type: DecorElement['type'], x: number): DecorElement => ({id: type, type, x, y: 300, width: 40, height: 40, rotation: 0, locked: false});

        expect(colliding([table('a', 0, 0), table('b', 0, 300), table('c', 200, 300)],
            [wall, {...wall, id: 'crossing', x: 150, y: 0, rotation: 90}, {...wall, id: 'door', type: 'door'}],
            [item('straightBar', 10), item('chair', 210)])).toEqual(['decor:straightBar', 'structure:wall', 'table:a', 'table:b']);
    });
});

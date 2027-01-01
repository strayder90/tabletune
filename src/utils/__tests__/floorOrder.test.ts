import {describe, expect, test} from 'vitest';

import {floorOrder, moveInStack, moveToEnd} from '@/utils/floorOrder';
import type {DecorElement} from '@/types/firestore';

describe('floor stacking', () => {
    test('places new areas behind tables while respecting explicit layer changes', () => {
        const area: DecorElement = {id: 'vip', type: 'vipArea', x: 0, y: 0, width: 220, height: 160, rotation: 0, locked: false};

        expect(floorOrder([], ['t1'], ['table:t1'], [area])).toEqual(['decor:vip', 'table:t1']);
        expect(floorOrder([], ['t1'], ['table:t1', 'decor:vip'], [area])).toEqual(['table:t1', 'decor:vip']);
        expect(floorOrder([], ['t1'], ['table:t1'], [{...area, type: 'smokingArea'}, {...area, id: 'terrace', type: 'outdoorTerrace'}]))
            .toEqual(['decor:vip', 'decor:terrace', 'table:t1']);
    });
    test('adds new tables and discards stale and duplicate references', () => {
        expect(floorOrder([], ['a', 'b', 'c'], ['table:b', 'table:d', 'table:b', 'table:a']))
            .toEqual(['table:b', 'table:a', 'table:c']);
    });

    test('moves one step or all the way without mutating earlier history', () => {
        const order = ['structure:a', 'table:a', 'table:b'];
        const next = moveInStack(order, 'structure:a', 1);
        expect(next).toEqual(['table:a', 'structure:a', 'table:b']);
        expect(moveInStack(next, 'structure:a', 0)).toEqual(order);
        expect(moveInStack(order, 'structure:a', 2)).toEqual(['table:a', 'table:b', 'structure:a']);
        expect(moveInStack(order, 'table:b', 3)).toBe(order);
    });

    test('brings several objects to one end together, in the order they had', () => {
        const order = ['table:1', 'decor:plant', 'table:2', 'structure:wall'];

        expect(moveToEnd(order, ['table:2', 'table:1'], 'front')).toEqual(['decor:plant', 'structure:wall', 'table:1', 'table:2']);
        expect(moveToEnd(order, ['structure:wall', 'table:2'], 'back')).toEqual(['table:2', 'structure:wall', 'table:1', 'decor:plant']);
        expect(moveToEnd(order, ['table:9'], 'front')).toEqual(order);
    });
});

import {describe, expect, it} from 'vitest';

import {floorOrder, moveInStack} from '@/utils/floorOrder';

describe('floor stacking', () => {
    it('adds new tables and discards stale and duplicate references', () => {
        expect(floorOrder([], ['a', 'b', 'c'], ['table:b', 'table:d', 'table:b', 'table:a']))
            .toEqual(['table:b', 'table:a', 'table:c']);
    });

    it('moves one step or all the way without mutating earlier history', () => {
        const order = ['structure:a', 'table:a', 'table:b'];
        const next = moveInStack(order, 'structure:a', 1);
        expect(next).toEqual(['table:a', 'structure:a', 'table:b']);
        expect(moveInStack(next, 'structure:a', 0)).toEqual(order);
        expect(moveInStack(order, 'structure:a', 2)).toEqual(['table:a', 'table:b', 'structure:a']);
        expect(moveInStack(order, 'table:b', 3)).toBe(order);
    });
});

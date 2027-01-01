import {describe, expect, test} from 'vitest';

import {expandGroups, joinGroup, leaveGroups} from '@/utils/objectGroups';

const groups = [{id: 'a', keys: ['table:1', 'decor:1', 'decor:2']}, {id: 'b', keys: ['table:2', 'table:3']}];

describe('object groups', () => {
    test('selects the whole group of every given object', () => {
        expect(expandGroups(['table:9', 'decor:1'], groups)).toEqual(['table:9', 'decor:1', 'table:1', 'decor:2']);
    });

    test('takes objects out of their previous group and drops groups that are left with one', () => {
        expect(joinGroup(groups, ['decor:1', 'table:2'], 'c')).toEqual([
            {id: 'a', keys: ['table:1', 'decor:2']}, {id: 'c', keys: ['decor:1', 'table:2']},
        ]);
        expect(leaveGroups(groups, ['table:2'])).toEqual([groups[0]]);
    });

    test('makes no group of a single object', () => {
        expect(joinGroup(groups, ['decor:1'], 'c')).toEqual(groups);
        expect(joinGroup(undefined, ['decor:1'], 'c')).toEqual([]);
    });
});

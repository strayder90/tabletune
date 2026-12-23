import {describe, expect, it} from 'vitest';

import {expandGroups, joinGroup, leaveGroups} from '@/utils/objectGroups';

const groups = [{id: 'a', keys: ['table:1', 'decor:1', 'decor:2']}, {id: 'b', keys: ['table:2', 'table:3']}];

describe('object groups', () => {
    it('selects the whole group of every given object', () => {
        expect(expandGroups(['table:9', 'decor:1'], groups)).toEqual(['table:9', 'decor:1', 'table:1', 'decor:2']);
    });

    it('takes objects out of their previous group and drops groups that are left with one', () => {
        expect(joinGroup(groups, ['decor:1', 'table:2'], 'c')).toEqual([
            {id: 'a', keys: ['table:1', 'decor:2']}, {id: 'c', keys: ['decor:1', 'table:2']},
        ]);
        expect(leaveGroups(groups, ['table:2'])).toEqual([groups[0]]);
    });
});

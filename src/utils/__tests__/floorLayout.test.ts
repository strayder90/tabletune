import {expect, test} from 'vitest';

import {remapLayoutTables, withFreshIds} from '@/utils/floorLayout';

type Layout = Parameters<typeof withFreshIds>[0];

const layout = {
    structureElements: [{id: 'wall', type: 'wall'}, {id: 'door', type: 'door', wallId: 'wall'}, {id: 'window', type: 'window', wallId: 'gone'}],
    decorElements: [{id: 'zone', type: 'zone', zone: {tableIds: ['t1', 't2']}}, {id: 'palm', type: 'palmTree'}],
    objectOrder: ['structure:wall', 'decor:palm', 'table:t1', 'table:t2'],
    objectGroups: [{id: 'g', keys: ['structure:wall', 'table:t1']}],
} as unknown as Layout;

test('a copy of a floor shares no id with the first one, and a door stays in its own wall', () => {
    const copy = withFreshIds(layout);
    const [wall, door, lost] = copy.structureElements!;
    const before = [...layout.structureElements!, ...layout.decorElements!].map(({id}) => id);

    expect([...copy.structureElements!, ...copy.decorElements!].some(({id}) => before.includes(id))).toBe(false);
    expect(door!.wallId).toBe(wall!.id);
    expect(lost!.wallId).toBe('gone');
    expect(copy.objectOrder).toEqual([`structure:${wall!.id}`, `decor:${copy.decorElements![1]!.id}`, 'table:t1', 'table:t2']);
    expect(copy.objectGroups![0]!.keys).toEqual([`structure:${wall!.id}`, 'table:t1']);
});

test('a table that is gone also leaves its zone and the order of the floor', () => {
    const next = remapLayoutTables(layout as never, (id) => id === 't1' ? undefined : 'new') as typeof layout;

    expect(next.decorElements![0]!.zone!.tableIds).toEqual(['new']);
    expect(next.decorElements![1]).toEqual(layout.decorElements![1]);
    expect(next.objectOrder).toEqual(['structure:wall', 'decor:palm', 'table:new']);
});

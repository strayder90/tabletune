import {describe, expect, test} from 'vitest';

import type {Table} from '@/types/firestore';
import {planTableCopies, planTableRenumber} from '@modules/floorEditor/utils/tableLayout';

const table: Table = {id: 'a', venueId: 'v', floorMapId: 'f', label: 'T1', shape: 'rectangle', capacity: 4,
    positionX: 20, positionY: 20, width: 80, height: 40, rotation: 0, createdAt: '', updatedAt: ''};

describe('table layout plans', () => {
    test('reserves labels across floors without treating upstairs tables as obstacles', () => {
        const all = [table, {...table, id: 'b', label: 'T2', level: 2 as const, positionX: 110}];
        const plan = planTableCopies([table], 'a', 1, 2, 10, 0, 500, 300, all);

        expect(plan).toMatchObject({changes: {creates: [{label: 'T3', positionX: 110}]}});
        expect(planTableRenumber([table], ['a'], 'T', 2, all)).toHaveProperty('error');
    });

    test('previews a grid with separate new tables and unique labels without changing originals', () => {
        const plan = planTableCopies([table], 'a', 2, 2, 10, 15, 500, 300);

        expect('changes' in plan).toBe(true);
        if (!('changes' in plan)) return;
        expect(plan.changes.creates.map(({label, positionX, positionY}) => [label, positionX, positionY]))
            .toEqual([['T2', 110, 20], ['T3', 20, 75], ['T4', 110, 75]]);
        expect(new Set(plan.preview.highlightedIds).size).toBe(3);
        expect(plan.preview.tables[0]).toBe(table);
    });

    test('rejects overlaps and layouts outside the floor before creating anything', () => {
        const obstacle = {...table, id: 'b', label: 'T2', positionX: 110};

        expect(planTableCopies([table, obstacle], 'a', 1, 2, 10, 0, 500, 300)).toMatchObject({error: expect.stringContaining('overlaps')});
        expect(planTableCopies([table], 'a', 1, 2, 10, 0, 150, 300)).toMatchObject({error: expect.stringContaining('boundary')});
    });

    test('renumbers in spatial order and rejects collisions with unselected tables', () => {
        const right = {...table, id: 'b', label: 'T2', positionX: 150};
        const below = {...table, id: 'c', label: 'T3', positionY: 100};
        const plan = planTableRenumber([below, right, table], ['c', 'a', 'b'], 'VIP', 5);

        expect(plan).toMatchObject({changes: {labels: [{id: 'a', label: 'VIP5'}, {id: 'b', label: 'VIP6'}, {id: 'c', label: 'VIP7'}]}});
        expect(planTableRenumber([table, right], ['b'], 't', 1)).toMatchObject({error: expect.stringContaining('duplicate')});
    });
});

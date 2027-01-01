import {describe, expect, test} from 'vitest';

import {readEventZoneSnapshot} from '@modules/floorEditor/utils/eventZoneSnapshot';

const snapshot = {
    canvasWidth: 900, canvasHeight: 700, gridStep: 20, backgroundColor: '#333333',
    structureElements: [], objectOrder: ['decor:z1', 'table:0'],
    decorElements: [{id: 'z1', type: 'zone', name: 'Dining', x: 10, y: 20, width: 100, height: 80,
        rotation: 0, locked: false, zone: {tableIds: ['t1'], color: '#123456', visible: true}}],
    tables: [{id: 't1', label: 'T1', shape: 'square', capacity: 4, positionX: 100, positionY: 100,
        width: 60, height: 60, rotation: 0}],
};

describe('event zone snapshots', () => {
    test('restores two floors without zones using original IDs for both layer stacks', () => {
        const data = {...snapshot, objectOrder: ['table:0'], decorElements: undefined,
            tables: [...snapshot.tables, {...snapshot.tables[0], id: 't2', label: 'T2', level: 2}],
            secondLevel: {canvasWidth: 400, canvasHeight: 800, backgroundColor: '#ffffff', gridStep: 10, objectOrder: ['table:1']}};
        const layout = readEventZoneSnapshot(JSON.stringify(data), 'venue', 'floor');

        expect(layout?.tables[1]).toMatchObject({id: 't2', level: 2});
        expect(layout?.objectOrder).toEqual(['table:t1']);
        expect(layout?.secondLevel).toMatchObject({canvasWidth: 400, objectOrder: ['table:t2']});
    });

    test('keeps snapshot table identities, zone assignments and stacking', () => {
        const layout = readEventZoneSnapshot(JSON.stringify(snapshot), 'venue', 'floor');

        expect(layout?.tables[0]).toMatchObject({id: 't1', venueId: 'venue', floorMapId: 'floor', positionX: 100});
        expect(layout?.decorElements[0].zone?.tableIds).toEqual(['t1']);
        expect(layout?.objectOrder).toEqual(['decor:z1', 'table:t1']);
    });

    test('leaves legacy or malformed snapshots to the existing resolution path', () => {
        expect(readEventZoneSnapshot('{', 'venue', 'floor')).toBeNull();
        expect(readEventZoneSnapshot(JSON.stringify({...snapshot, tables: [{...snapshot.tables[0], id: undefined}]}), 'venue', 'floor')).toBeNull();
        expect(readEventZoneSnapshot(JSON.stringify({...snapshot, tables: [snapshot.tables[0], snapshot.tables[0]]}), 'venue', 'floor')).toBeNull();
        expect(readEventZoneSnapshot(JSON.stringify(snapshot), 'venue', undefined)?.tables[0].floorMapId).toBeNull();
    });
});

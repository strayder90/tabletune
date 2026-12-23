import {describe, expect, it} from 'vitest';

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
    it('keeps snapshot table identities, zone assignments and stacking', () => {
        const layout = readEventZoneSnapshot(JSON.stringify(snapshot), 'venue', 'floor');

        expect(layout?.tables[0]).toMatchObject({id: 't1', venueId: 'venue', floorMapId: 'floor', positionX: 100});
        expect(layout?.decorElements[0].zone?.tableIds).toEqual(['t1']);
        expect(layout?.objectOrder).toEqual(['decor:z1', 'table:t1']);
    });

    it('leaves legacy or malformed snapshots to the existing resolution path', () => {
        expect(readEventZoneSnapshot('{', 'venue', 'floor')).toBeNull();
        expect(readEventZoneSnapshot(JSON.stringify({...snapshot, tables: [{...snapshot.tables[0], id: undefined}]}), 'venue', 'floor')).toBeNull();
    });
});

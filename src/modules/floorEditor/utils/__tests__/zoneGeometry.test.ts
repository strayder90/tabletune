import {describe, expect, it} from 'vitest';

import type {DecorElement, Table} from '@/types/firestore';
import {tableZone, toggleZoneTable, zoneBounds, zoneStats} from '@modules/floorEditor/utils/zoneGeometry';

const zone: DecorElement = {id: 'z1', type: 'zone', name: 'Dining', x: 0, y: 0, width: 100, height: 80,
    rotation: 0, locked: false, zone: {tableIds: ['t1'], color: '#123456', visible: false}};
const second: DecorElement = {...zone, id: 'z2', zone: {tableIds: [], color: '#ABCDEF', visible: true}};
const table: Table = {id: 't1', venueId: 'v', floorMapId: 'f', label: 'T1', shape: 'rectangle', capacity: 6,
    positionX: 100, positionY: 100, width: 80, height: 40, rotation: 90, createdAt: '', updatedAt: ''};

describe('zone assignments', () => {
    it('prevents assigning a table already owned by a hidden zone', () => {
        const zones = [zone, second];

        expect(tableZone(zones, 't1')).toBe(zone);
        expect(toggleZoneTable(zones, 'z2', 't1')).toBe(zones);
        const removed = toggleZoneTable(zones, 'z1', 't1');
        const reassigned = toggleZoneTable(removed, 'z2', 't1');

        expect(tableZone(reassigned, 't1')?.id).toBe('z2');
    });

    it('derives bounds from rotated table footprints and counts seats', () => {
        const bounds = zoneBounds(zone, [table], 900, 700);

        expect(bounds?.x).toBeCloseTo(44);
        expect(bounds?.y).toBeCloseTo(72);
        expect(bounds?.width).toBeCloseTo(72);
        expect(bounds?.height).toBeCloseTo(124);
        expect(zoneStats(zone, [table])).toEqual({count: 1, capacity: 6});
        expect(zoneBounds(zone, [{...table, positionX: null}], 900, 700)).toBeNull();
    });
});

import {describe, expect, test} from 'vitest';

import type {DecorElement, Table} from '@/types/firestore';
import {inspectZoneRectangle, tableZone, toggleZoneTable, zoneBounds, zoneLabelLayout, zoneRectangle, zoneStats} from '@modules/floorEditor/utils/zoneGeometry';

const zone: DecorElement = {id: 'z1', type: 'zone', name: 'Dining', x: 0, y: 0, width: 100, height: 80,
    rotation: 0, locked: false, zone: {tableIds: ['t1'], color: '#123456', visible: false}};
const second: DecorElement = {...zone, id: 'z2', zone: {tableIds: [], color: '#ABCDEF', visible: true}};
const table: Table = {id: 't1', venueId: 'v', floorMapId: 'f', label: 'T1', shape: 'rectangle', capacity: 6,
    positionX: 100, positionY: 100, width: 80, height: 40, rotation: 90, createdAt: '', updatedAt: ''};

describe('zone assignments', () => {
    test.each([[90, 5, 172, 164], [180, 242, 175, 234], [270, 245, 8, 164]])(
        'keeps text at the visible top of a zone after a %i degree turn', (angle, x, y, width) => {
            expect(zoneLabelLayout(zone, 250, 180, angle)).toMatchObject({x, y, width, align: 'left'});
        });
    test('keeps drawn boundaries and applies label alignment, size and opacity', () => {
        const drawn: DecorElement = {...zone, x: 20, y: 30, width: 250, height: 180,
            style: {fontSize: 24, opacity: 0.4}, zone: {...zone.zone!, boundsMode: 'drawn', labelPosition: 'center'}};

        expect(zoneBounds(drawn, [table], 900, 700)).toEqual({x: 20, y: 30, width: 250, height: 180});
        expect(zoneLabelLayout(drawn, 250, 180)).toMatchObject({align: 'center', verticalAlign: 'middle', fontSize: 24, opacity: 0.4});
        expect(zoneLabelLayout({...drawn, zone: {...drawn.zone!, labelPosition: 'top-right'}}, 250, 180))
            .toMatchObject({align: 'right', verticalAlign: 'top'});
    });
    test('normalizes and clamps a rectangle drawn in either direction', () => {
        expect(zoneRectangle({x: 150, y: 120}, {x: -10, y: 20}, 200, 100))
            .toEqual({x: 0, y: 20, width: 150, height: 80});
    });

    test('selects enclosed table centers and rejects overlap with another zone, including hidden zones', () => {
        const rect = {x: 60, y: 80, width: 100, height: 100};

        expect(inspectZoneRectangle(rect, 'z2', [zone, second], [table], 900, 700))
            .toEqual({tableIds: ['t1'], invalid: true});
        expect(inspectZoneRectangle(rect, 'z1', [zone, second], [table], 900, 700))
            .toEqual({tableIds: ['t1'], invalid: false});
    });
    test('prevents assigning a table already owned by a hidden zone', () => {
        const zones = [zone, second];

        expect(tableZone(zones, 't1')).toBe(zone);
        expect(toggleZoneTable(zones, 'z2', 't1')).toBe(zones);
        const removed = toggleZoneTable(zones, 'z1', 't1');
        const reassigned = toggleZoneTable(removed, 'z2', 't1');

        expect(tableZone(reassigned, 't1')?.id).toBe('z2');
    });

    test('derives bounds from rotated table footprints and counts seats', () => {
        const bounds = zoneBounds(zone, [table], 900, 700);

        expect(bounds?.x).toBeCloseTo(44);
        expect(bounds?.y).toBeCloseTo(72);
        expect(bounds?.width).toBeCloseTo(72);
        expect(bounds?.height).toBeCloseTo(124);
        expect(zoneStats(zone, [table])).toEqual({count: 1, capacity: 6});
        expect(zoneBounds(zone, [{...table, positionX: null}], 900, 700)).toBeNull();
    });
});

describe('tables that are not where a zone expects them', () => {
    const rect = {x: 0, y: 0, width: 300, height: 300};

    test('a table without a place belongs to no drawn zone, and one without an angle counts as straight', () => {
        const unplaced = {...table, id: 'waiting', positionX: null, positionY: null};
        const straight = {...table, rotation: undefined as unknown as number};

        expect(inspectZoneRectangle(rect, 'z1', [], [unplaced, straight], 900, 700).tableIds).toEqual(['t1']);
        expect(zoneBounds(zone, [straight], 900, 700)).toMatchObject({width: 112, height: 84});
    });

    test('a zone has no outline while all of its tables are outside the room', () => {
        expect(zoneBounds(zone, [{...table, positionX: 2000}], 900, 700)).toBeNull();
    });

    test('a locked zone takes and loses no table', () => {
        const locked = [{...zone, locked: true}];

        expect(toggleZoneTable(locked, 'z1', 't1')).toBe(locked);
        expect(toggleZoneTable(locked, 'z1', 't2')).toBe(locked);
    });
});

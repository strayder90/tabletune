import {describe, expect, test, vi} from 'vitest';

import {downloadFloorPlan, parseFloorPlanFile, serializeFloorPlan} from '@modules/floorEditor/utils/floorPlanFile';
import type {FloorMap, Table} from '@/types/firestore';

const floor: FloorMap = {
    id: 'floor-1', venueId: 'venue-1', organizationId: 'org-1', name: 'Main room', activeMap: true,
    canvasWidth: 900, canvasHeight: 1305, gridStep: 20, backgroundColor: '#333333',
    createdAt: '', updatedAt: '',
};

const table: Table = {
    id: 'table-1', venueId: 'venue-1', floorMapId: 'floor-1', label: 'T1', shape: 'round',
    capacity: 4, positionX: 100, positionY: 200, width: 80, height: 80, rotation: 30, diameter: 96,
    createdAt: '', updatedAt: '',
};

describe('portable floor plans', () => {
    test('exports groups and table locks by table index, drops stale references and rejects broken ones', () => {
        const chair = {id: 'c', type: 'chair' as const, x: 10, y: 20, width: 28, height: 28, rotation: 0, locked: false};
        const plan = serializeFloorPlan({...floor, decorElements: [chair], lockedTableIds: ['table-1', 'deleted'],
            objectGroups: [{id: 'g', keys: ['table:table-1', 'decor:c', 'table:deleted']}, {id: 'h', keys: ['decor:gone', 'table:deleted']}]}, [table]);
        const parse = (changes: object) => () => parseFloorPlanFile(JSON.stringify({...plan, floor: {...plan.floor, ...changes}}));

        expect(parse({})().floor).toMatchObject({objectGroups: [{id: 'g', keys: ['table:0', 'decor:c']}], lockedTableIds: ['table:0']});
        expect(parse({objectGroups: [{id: 'g', keys: ['table:0', 'decor:x']}]})).toThrow('missing object');
        expect(parse({objectGroups: [{id: 'g', keys: ['table:0', 'decor:c']}, {id: 'h', keys: ['table:0', 'decor:c']}]})).toThrow('multiple groups');
        expect(parse({lockedTableIds: ['table:4']})).toThrow('missing table');
    });

    test('uses shared indexes for two layouts and rejects cross-level zone or layer references', () => {
        const upstairs = {...table, level: 2 as const, label: 'T2', id: 'upper-table'};
        const zone = {id: 'z', type: 'zone' as const, x: 0, y: 0, width: 100, height: 80, rotation: 0, locked: false,
            zone: {tableIds: [upstairs.id], color: '#123456', visible: true}};
        const plan = serializeFloorPlan({...floor, objectOrder: ['table:' + table.id],
            secondLevel: {...floor, canvasWidth: 700, decorElements: [zone], objectOrder: ['table:upper-table', 'decor:z']}},
        [table, upstairs]);
        const copy = parseFloorPlanFile(JSON.stringify(plan));

        expect(copy.floor.objectOrder).toEqual(['table:0']);
        expect(copy.floor.secondLevel?.objectOrder).toEqual(['table:1', 'decor:z']);
        expect(copy.floor.secondLevel?.decorElements?.[0].zone?.tableIds).toEqual(['table:1']);
        expect(copy.tables[1].level).toBe(2);
        expect(() => parseFloorPlanFile(JSON.stringify({...plan, floor: {...plan.floor, secondLevel: undefined}}))).toThrow('missing second floor');
        copy.floor.objectOrder = ['table:1'];
        expect(() => parseFloorPlanFile(JSON.stringify(copy))).toThrow('layer order');
        plan.floor.secondLevel!.decorElements![0].zone!.tableIds = ['table:0'];
        expect(() => parseFloorPlanFile(JSON.stringify(plan))).toThrow('missing table');
    });

    test('exports zone memberships by table index and rejects overlapping or missing assignments', () => {
        const zone = {id: 'zone', type: 'zone' as const, name: 'Dining', x: 10, y: 20, width: 100, height: 80,
            rotation: 0, locked: false, style: {fontSize: 22, fill: '#FFCC22', opacity: 0.35}, zone: {tableIds: ['table-1', 'deleted'],
                color: '#123456', visible: true, labelPosition: 'center' as const, boundsMode: 'drawn' as const}};
        const plan = serializeFloorPlan({...floor, decorElements: [zone]}, [table]);
        const imported = parseFloorPlanFile(JSON.stringify(plan));

        expect(imported.floor.decorElements?.[0].zone?.tableIds).toEqual(['table:0']);
        expect(imported.floor.decorElements?.[0]).toMatchObject({style: {fontSize: 22, fill: '#FFCC22', opacity: 0.35},
            zone: {labelPosition: 'center', boundsMode: 'drawn'}});
        const duplicate = {...imported.floor.decorElements![0], id: 'other'};
        expect(() => parseFloorPlanFile(JSON.stringify({...plan, floor: {...plan.floor,
            decorElements: [...plan.floor.decorElements!, duplicate]}}))).toThrow('multiple zones');
        expect(() => parseFloorPlanFile(JSON.stringify({...plan, floor: {...plan.floor,
            decorElements: [{...zone, zone: {...zone.zone, tableIds: ['table:9']}}]}}))).toThrow('missing table');
    });
    test('round trips the new named zones and illustrated fixtures', () => {
        const elements = (['smokingArea', 'elevator', 'outdoorTerrace', 'serviceStation'] as const).map((type, i) => ({
            id: type, type, name: type === 'outdoorTerrace' ? 'Garden' : undefined,
            x: i * 30, y: 20, width: 100, height: 80, rotation: 0, locked: false,
        }));
        const plan = serializeFloorPlan({...floor, decorElements: elements}, [table]);
        const imported = parseFloorPlanFile(JSON.stringify(plan));

        expect(imported.floor.decorElements?.map(({type}) => type)).toEqual(elements.map(({type}) => type));
        expect(imported.floor.decorElements?.[2].name).toBe('Garden');
    });
    test('round trips styled text and custom polygons and rejects invalid styling', () => {
        const label = {id: 'label', type: 'shapeText' as const, name: 'Main Dining', x: 10, y: 20,
            width: 140, height: 35, rotation: 15, locked: false,
            style: {fill: '#AABBCC', fontSize: 24, fontWeight: 700 as const, textAlign: 'left' as const, opacity: 0.8}};
        const polygon = {id: 'polygon', type: 'shapePolygon' as const, x: 50, y: 60, width: 80, height: 90,
            rotation: 0, locked: false, points: [50, 0, 100, 100, 0, 100], style: {strokeWidth: 3}};
        const plan = serializeFloorPlan({...floor, decorElements: [label, polygon]}, [table]);

        expect(parseFloorPlanFile(JSON.stringify(plan)).floor.decorElements).toEqual([label, polygon]);
        for (const invalid of [{...label, style: {opacity: 2}}, {...label, style: {fill: 'red'}},
            {...polygon, points: [0, 0, 10, 10, 20]}, {...polygon, points: [0, 0, 100, 100, 101, 0]}]) {
            expect(() => parseFloorPlanFile(JSON.stringify({...plan, floor: {...plan.floor, decorElements: [invalid]}})))
                .toThrow('damaged');
        }
    });
    test('round trips offices and rope dividers as decorative objects', () => {
        const office = {id: 'office', type: 'office' as const, x: 10, y: 20, width: 110, height: 90, rotation: 0, locked: false};
        const divider = {id: 'divider', type: 'ropeDivider' as const, x: 150, y: 20, width: 100, height: 28, rotation: 90, locked: false};
        const plan = serializeFloorPlan({...floor, decorElements: [office, divider]}, [table]);

        expect(parseFloorPlanFile(JSON.stringify(plan)).floor.decorElements).toEqual([office, divider]);
    });
    test('preserves renamed areas and rejects oversized names', () => {
        const area = {id: 'area-1', type: 'vipArea' as const, name: 'Terrace', x: 10, y: 20,
            width: 220, height: 160, rotation: 30, locked: false};
        const plan = serializeFloorPlan({...floor, decorElements: [area]}, [table]);

        expect(parseFloorPlanFile(JSON.stringify(plan)).floor.decorElements).toEqual([area]);
        expect(() => parseFloorPlanFile(JSON.stringify({...plan, floor: {...plan.floor,
            decorElements: [{...area, name: 'x'.repeat(81)}]}}))).toThrow('damaged');
    });
    test('round trips independent furniture and its stacking without exporting table IDs', () => {
        const chair = {id: 'chair-1', type: 'chair' as const, x: 30, y: 40, width: 28, height: 28, rotation: 45, locked: false};
        const plan = serializeFloorPlan({...floor, decorElements: [chair], objectOrder: ['decor:chair-1', 'table:table-1']}, [table]);
        const imported = parseFloorPlanFile(JSON.stringify(plan));

        expect(imported.floor.decorElements).toEqual([chair]);
        expect(imported.floor.objectOrder).toEqual(['decor:chair-1', 'table:0']);
        expect(imported.tables).toHaveLength(1);
        expect(() => parseFloorPlanFile(JSON.stringify({...plan, floor: {...plan.floor, decorElements: [chair, chair]}})))
            .toThrow('furniture IDs must be unique');
        expect(() => parseFloorPlanFile(JSON.stringify({...plan, floor: {...plan.floor, decorElements: [{...chair, type: 'unknown'}]}})))
            .toThrow('damaged');
    });

    test('exports mixed stacking by table index and rejects missing or repeated references', () => {
        const plan = serializeFloorPlan({...floor, structureElements: [{id: 'w', type: 'wall', width: 100,
            height: 10, x: 10, y: 10, rotation: 13.7, locked: false, layer: 0, color: '#334455'}],
        objectOrder: ['table:table-1', 'structure:w']}, [table]);
        const json = JSON.stringify(plan);

        expect(json).not.toContain(table.id);
        expect(parseFloorPlanFile(json).floor.objectOrder).toEqual(['table:0', 'structure:w']);
        expect(() => parseFloorPlanFile(json.replace('table:0', 'table:1'))).toThrow('layer order');
        expect(() => parseFloorPlanFile(json.replace('table:0', 'structure:w'))).toThrow('layer order');
    });

    test('round trips geometry without exporting identities, ownership or reservations', () => {
        const plan = serializeFloorPlan(floor, [table]);

        expect(parseFloorPlanFile(JSON.stringify(plan))).toEqual(plan);
        expect(plan.floor).not.toHaveProperty('id');
        expect(plan.tables[0]).not.toHaveProperty('id');
        expect(plan.tables[0]).not.toHaveProperty('venueId');
        expect(plan.tables[0].diameter).toBe(96);
    });

    test('downloads valid JSON using a safe filename and releases the temporary URL', async () => {
        vi.useFakeTimers();
        const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
        const create = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:plan');
        const release = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

        try {
            downloadFloorPlan({...floor, name: 'Bar / VIP'}, [table]);
            expect(click.mock.instances[0]).toMatchObject({download: 'Bar-VIP.json'});
            const file = create.mock.calls[0][0] as Blob;
            expect(parseFloorPlanFile(await file.text()).tables[0]).toMatchObject({label: 'T1', diameter: 96});
            vi.runAllTimers();
            expect(release).toHaveBeenCalledWith('blob:plan');
        } finally {
            vi.restoreAllMocks();
            vi.useRealTimers();
        }
    });

    test('supplies portable defaults for legacy maps and tables with missing fields', () => {
        const legacy = {shape: 'square', capacity: 2, label: 'Legacy'} as Table;
        const plan = serializeFloorPlan({} as FloorMap, [legacy]);

        expect(parseFloorPlanFile(JSON.stringify(plan))).toEqual(plan);
        expect(plan.tables[0]).toMatchObject({positionX: null, positionY: null, width: null, height: null, rotation: null});
    });

    test('accepts earlier files without diameter', () => {
        const plan = serializeFloorPlan(floor, [table]);
        delete plan.tables[0].diameter;

        expect(parseFloorPlanFile(JSON.stringify(plan)).tables[0]).not.toHaveProperty('diameter');
    });

    test('rejects malformed, unsupported and identity-bearing files', () => {
        const plan = serializeFloorPlan(floor, [table]);

        expect(() => parseFloorPlanFile('{')).toThrow('not valid JSON');
        for (const other of [null, [], 'text', {}, {...plan, format: 'other-app'}, {...plan, version: 'two'}, {...plan, version: 0}]) {
            expect(() => parseFloorPlanFile(JSON.stringify(other))).toThrow('not a TableTune floor plan');
        }
        expect(() => parseFloorPlanFile(JSON.stringify({...plan, version: 3, tables: 'new shape'}))).toThrow('newer version of TableTune (file version 3)');
        expect(() => parseFloorPlanFile(JSON.stringify({...plan, tables: [{...plan.tables[0], id: 'old-id'}]}))).toThrow('damaged');
    });

    test('says where a damaged file is wrong', () => {
        const plan = serializeFloorPlan(floor, [table]);

        expect(() => parseFloorPlanFile(JSON.stringify({...plan, tables: [plan.tables[0], {...plan.tables[0], capacity: 0}]})))
            .toThrow('at tables › 1 › capacity');
        expect(() => parseFloorPlanFile(JSON.stringify({...plan, floor: {...plan.floor, canvasWidth: '900'}}))).toThrow('at floor › canvasWidth');
    });

    test('refuses reservations and guests anywhere in the file', () => {
        const plan = serializeFloorPlan(floor, [table]);

        for (const extra of [{...plan, reservations: [{guestName: 'Ana'}]}, {...plan, floor: {...plan.floor, guests: []}},
            {...plan, tables: [{...plan.tables[0], guestName: 'Ana'}]}]) {
            expect(() => parseFloorPlanFile(JSON.stringify(extra))).toThrow('damaged');
        }
    });

    test('imports version 1 plans and round trips structural elements in version 2', () => {
        const old = {format: 'tabletune-floor-plan', version: 1,
            floor: {name: floor.name, canvasWidth: 900, canvasHeight: 1305, gridStep: 20, backgroundColor: '#333333'},
            tables: []};

        expect(parseFloorPlanFile(JSON.stringify(old)).floor.structureElements).toEqual([]);
        const structure = {id: 'wall-1', type: 'wall' as const, x: 20, y: 30, width: 100, height: 12,
            rotation: 0, color: '#59647A', locked: false, layer: 1};
        const plan = serializeFloorPlan({...floor, structureElements: [structure]}, [table]);

        expect(plan.floor.structureElements).toEqual([structure]);
        expect(parseFloorPlanFile(JSON.stringify(plan)).floor.structureElements).toEqual([structure]);
        expect(() => parseFloorPlanFile(JSON.stringify({...plan, floor: {...plan.floor,
            structureElements: [structure, structure]}}))).toThrow('IDs must be unique');
    });

    test('keeps the door opening direction', () => {
        const door = {id: 'door-1', type: 'door' as const, x: 20, y: 30, width: 48, height: 12, rotation: 0,
            color: '#B99164', locked: false, layer: 1, hinge: 'right' as const, swing: 'down' as const};
        const plan = serializeFloorPlan({...floor, structureElements: [door]}, []);

        expect(parseFloorPlanFile(JSON.stringify(plan)).floor.structureElements).toEqual([door]);
    });

    test('rejects grids that would be too dense to draw', () => {
        const plan = serializeFloorPlan(floor, [table]);

        expect(() => parseFloorPlanFile(JSON.stringify({...plan, floor: {...plan.floor,
            canvasWidth: 100000, canvasHeight: 100000, gridStep: 1}}))).toThrow('grid is too dense');
    });

    test('rejects duplicate labels and incomplete coordinates', () => {
        const plan = serializeFloorPlan(floor, [table]);

        expect(() => parseFloorPlanFile(JSON.stringify({...plan, tables: [...plan.tables, {...plan.tables[0], label: 't1'}]})))
            .toThrow('labels must be unique');
        expect(() => parseFloorPlanFile(JSON.stringify({...plan, tables: [{...plan.tables[0], positionX: null}]})))
            .toThrow('both coordinates');
    });
});

describe('a file that somebody edited by hand', () => {
    const item = {x: 10, y: 20, width: 48, height: 12, rotation: 0, locked: false};
    const chair = {...item, id: 'c', type: 'chair' as const};
    const door = {...item, id: 'd', type: 'door' as const, color: '#112233', layer: 0};
    const open = (changes: object) => () => {
        const plan = serializeFloorPlan(floor, [table]);

        return parseFloorPlanFile(JSON.stringify({...plan, floor: {...plan.floor, ...changes}}));
    };

    test('cannot put tables into a chair, or a door into something that is not a wall', () => {
        expect(open({decorElements: [{...chair, zone: {tableIds: [], color: '#123456', visible: true}}]})).toThrow('Only zones can contain tables.');
        expect(open({structureElements: [{...door, wallId: 'gone'}]})).toThrow('missing wall');
        expect(open({structureElements: [{...door, wallId: 'w'}, {...door, id: 'w', type: 'column'}]})).toThrow('missing wall');
        expect(open({structureElements: [{...door, wallId: 'w'}, {...door, id: 'w', type: 'wall'}]})().floor.structureElements).toHaveLength(2);
    });
});

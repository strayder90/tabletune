import {beforeEach, describe, expect, test, vi} from 'vitest';

import {UNCONFIRMED_CODE} from '@/services/errors';
import {duplicateFloorMap, importFloorPlan, saveFloorPlan} from '@/services/floorPlanPersistence';
import type {CreateFloorMapInput, DecorElement, FloorMap, StructureElement, Table} from '@/types/firestore';

const mocks = vi.hoisted(() => ({
    set: vi.fn(), update: vi.fn(), delete: vi.fn(), commit: vi.fn(), getFloorMap: vi.fn(), getTables: vi.fn(), next: 0,
}));

vi.mock('@/firebase/firebase', () => ({db: {}}));
vi.mock('@/services/floorMaps', () => ({getFloorMap: mocks.getFloorMap}));
vi.mock('@/services/tables', () => ({getTablesByFloorMap: mocks.getTables}));
vi.mock('firebase/firestore', () => ({
    collection: (_db: object, name: string) => name,
    doc: (target: unknown, name?: string, id?: string) => typeof target === 'string'
        ? {collection: target, id: `new-${target}-${mocks.next++}`} : {collection: name, id},
    writeBatch: () => ({set: mocks.set, update: mocks.update, delete: mocks.delete, commit: mocks.commit}),
    serverTimestamp: () => 'server-time',
}));

const floor: CreateFloorMapInput = {venueId: 'v1', organizationId: 'o1', name: 'Main', activeMap: true,
    canvasWidth: 900, canvasHeight: 1305, gridStep: 20, backgroundColor: '#333333'};
const layout = {label: 'T1', shape: 'round' as const, capacity: 4, positionX: 100, positionY: 200, width: 80, height: 80, rotation: 30};
const wall: StructureElement = {id: 'w', type: 'wall', x: 0, y: 0, width: 200, height: 10, rotation: 15, locked: true, color: '#112233', layer: 3};
const door: StructureElement = {...wall, id: 'd', type: 'door', wallId: 'w'};
const zone: DecorElement = {id: 'w', type: 'zone', x: 5, y: 6, width: 100, height: 80, rotation: 0, locked: false,
    zone: {tableIds: ['table:0'], color: '#123456', visible: true}};

beforeEach(() => {
    vi.resetAllMocks();
    mocks.next = 0;
});

/** What was written for the new floor and for each of its tables. */
const written = () => {
    const [created, ...tables] = mocks.set.mock.calls;

    return {id: created[0].id as string, floor: created[1] as FloorMap, tables: tables.map(([ref, data]) => ({id: ref.id, ...data}) as Table)};
};

describe('importing a floor plan', () => {
    test('creates an inactive copy with fresh IDs everywhere and keeps relationships, look and layer order', async () => {
        const id = await importFloorPlan({...floor, structureElements: [wall, door], decorElements: [zone], lockedTableIds: ['table:0'],
            objectOrder: ['structure:d', 'decor:w', 'table:0', 'structure:w'], objectGroups: [{id: 'g', keys: ['table:0', 'decor:w']}]}, [layout]);
        const copy = written();
        const [newWall, newDoor] = copy.floor.structureElements!;
        const [newZone] = copy.floor.decorElements!;
        const tableId = copy.tables[0].id;

        expect(id).toBe(copy.id);
        expect(copy.floor).toMatchObject({activeMap: false, venueId: 'v1', organizationId: 'o1'});
        expect(copy.tables[0]).toMatchObject({...layout, venueId: 'v1', floorMapId: id});
        expect(new Set([newWall.id, newDoor.id, newZone.id, 'w', 'd', 'g', copy.floor.objectGroups![0].id]).size).toBe(7);
        expect(newWall).toEqual({...wall, id: newWall.id});
        expect(newDoor).toEqual({...door, id: newDoor.id, wallId: newWall.id});
        expect(newZone.zone?.tableIds).toEqual([tableId]);
        expect(copy.floor.objectOrder).toEqual([`structure:${newDoor.id}`, `decor:${newZone.id}`, `table:${tableId}`, `structure:${newWall.id}`]);
        expect(copy.floor.objectGroups![0].keys).toEqual([`table:${tableId}`, `decor:${newZone.id}`]);
        expect(copy.floor.lockedTableIds).toEqual([tableId]);
        expect(mocks.commit).toHaveBeenCalledOnce();
    });

    test('links the upstairs layout to the upstairs table', async () => {
        await importFloorPlan({...floor, secondLevel: {canvasWidth: 600, canvasHeight: 700, gridStep: 10, backgroundColor: '#222222',
            objectOrder: ['table:1', 'decor:w'], decorElements: [{...zone, zone: {...zone.zone!, tableIds: ['table:1']}}]}},
        [layout, {...layout, level: 2, label: 'T2'}]);
        const {floor: copy, tables} = written();

        expect(tables[1]).toMatchObject({level: 2, label: 'T2'});
        expect(copy.secondLevel?.objectOrder?.[0]).toBe('table:' + tables[1].id);
        expect(copy.secondLevel?.decorElements?.[0].zone?.tableIds).toEqual([tables[1].id]);
    });

    test('refuses too many tables or a floor beyond the document limit before writing', async () => {
        await expect(importFloorPlan(floor, Array.from({length: 201}, () => layout))).rejects.toThrow('200');
        await expect(importFloorPlan({...floor, decorElements: Array.from({length: 300}, () => ({...zone, name: 'x'.repeat(4000)}))}, []))
            .rejects.toThrow('too large');
        expect(mocks.commit).not.toHaveBeenCalled();
    });

    test('reports a refused commit', async () => {
        mocks.commit.mockRejectedValue({code: 'permission-denied', message: 'denied'});
        await expect(importFloorPlan(floor, [])).rejects.toMatchObject({code: 'permission-denied'});
    });
});

describe('duplicating a floor map', () => {
    const source = {...floor, id: 'source', createdAt: '', updatedAt: '', createdBy: 'someone', guestNotes: 'private',
        lockedTableIds: ['t1', 'deleted'], objectOrder: ['table:deleted', 'table:t1']} as unknown as FloorMap;

    test('copies the layout and tables only, never status, ownership or reservations', async () => {
        mocks.getFloorMap.mockResolvedValue(source);
        mocks.getTables.mockResolvedValue([{...layout, id: 't1', venueId: 'v1', floorMapId: 'source', createdAt: '', updatedAt: '',
            reservationId: 'r1', guestName: 'Ana'}]);
        const id = await duplicateFloorMap('source', 'Main copy', 'user-1');
        const copy = written();

        expect(copy.floor).toEqual({name: 'Main copy', createdBy: 'user-1', venueId: 'v1', organizationId: 'o1', activeMap: false, canvasWidth: 900, canvasHeight: 1305,
            gridStep: 20, backgroundColor: '#333333', lockedTableIds: [copy.tables[0].id], objectOrder: ['table:' + copy.tables[0].id],
            createdAt: 'server-time', updatedAt: 'server-time'});
        expect(copy.tables).toEqual([{...layout, id: copy.tables[0].id, diameter: null, venueId: 'v1', floorMapId: id,
            createdAt: 'server-time', updatedAt: 'server-time'}]);
        expect(copy.tables[0].id).not.toBe('t1');
    });

    test('says so when the floor map is gone', async () => {
        mocks.getFloorMap.mockResolvedValue(null);
        await expect(duplicateFloorMap('source', 'Copy')).rejects.toThrow('no longer exists');
        expect(mocks.commit).not.toHaveBeenCalled();
    });
});

describe('saving a draft', () => {
    test('writes every change in one commit and points the floor at the stored tables', async () => {
        const ids = await saveFloorPlan('f1', {
            creates: [{id: 'draft-1', input: {...layout, venueId: 'v1', floorMapId: 'f1'}}],
            updates: [{id: 't1', changes: {positionX: 5}}], removes: ['t2'],
            floor: {objectOrder: ['table:draft-1', 'table:t2', 'table:t1'], secondLevel: {...floor, backgroundColor: '#000000', lockedTableIds: ['draft-1']}},
        });
        const stored = ids.get('draft-1');

        expect(stored).toMatch(/^new-tables/);
        expect(mocks.set).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({id: stored}), expect.objectContaining({label: 'T1'}));
        expect(mocks.update).toHaveBeenCalledWith({collection: 'tables', id: 't1'}, {positionX: 5, updatedAt: 'server-time'});
        expect(mocks.delete).toHaveBeenCalledExactlyOnceWith({collection: 'tables', id: 't2'});
        expect(mocks.update).toHaveBeenLastCalledWith({collection: 'floorMaps', id: 'f1'}, expect.objectContaining({
            objectOrder: ['table:' + stored, 'table:t1'], secondLevel: expect.objectContaining({lockedTableIds: [stored]})}));
        expect(mocks.commit).toHaveBeenCalledOnce();
    });

    test('refuses more writes than one commit can hold', async () => {
        await expect(saveFloorPlan('f1', {creates: [], updates: [], removes: Array.from({length: 500}, (_, i) => String(i))})).rejects.toThrow('Too many tables');
        expect(mocks.commit).not.toHaveBeenCalled();
    });

    test('a save without an answer that is sent again writes the same new tables, not a second set', async () => {
        const changes = (draft: string) => ({creates: [{id: draft, input: {...layout, venueId: 'v1', floorMapId: 'f1'}}], updates: [], removes: []});
        const savedAs = () => mocks.set.mock.lastCall![0].id as string;

        mocks.commit.mockRejectedValueOnce({code: 'unavailable', message: 'offline'});
        await expect(saveFloorPlan('f1', changes('draft-9'))).rejects.toMatchObject({code: UNCONFIRMED_CODE});
        const first = savedAs();

        await saveFloorPlan('f1', changes('draft-9'));
        expect(savedAs()).toBe(first);

        // Confirmed, so the name is free again for another draft.
        await saveFloorPlan('f1', changes('draft-9'));
        expect(savedAs()).not.toBe(first);
    });
});

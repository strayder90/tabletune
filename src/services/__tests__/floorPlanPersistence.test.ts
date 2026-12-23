import {beforeEach, describe, expect, it, vi} from 'vitest';

import {importFloorPlan, restoreFloorTable} from '@/services/floorPlanPersistence';
import type {CreateFloorMapInput, Table} from '@/types/firestore';

const mocks = vi.hoisted(() => ({
    doc: vi.fn(), collection: vi.fn(), transaction: vi.fn(), batch: vi.fn(),
    set: vi.fn(), commit: vi.fn(), get: vi.fn(), timestamp: vi.fn(),
}));

vi.mock('@/firebase/firebase', () => ({db: {}}));
vi.mock('@/services/errors', () => ({mapToFirestoreServiceError: (error: unknown) => error}));
vi.mock('firebase/firestore', () => ({
    doc: mocks.doc, collection: mocks.collection, runTransaction: mocks.transaction,
    writeBatch: mocks.batch, serverTimestamp: mocks.timestamp,
    Timestamp: {fromDate: (date: Date) => date.toISOString()},
}));

const floor: CreateFloorMapInput = {venueId: 'v1', organizationId: 'o1', name: 'Main', activeMap: true,
    canvasWidth: 900, canvasHeight: 1305, gridStep: 20, backgroundColor: '#333333'};
const table: Table = {id: 'original', venueId: 'v1', floorMapId: 'f1', label: 'T1', shape: 'round',
    capacity: 4, positionX: 100, positionY: 200, width: 80, height: 80, rotation: 30,
    createdAt: '2026-01-01T00:00:00.000Z', updatedAt: ''};

beforeEach(() => {
    vi.resetAllMocks();
    mocks.timestamp.mockReturnValue('server-time');
    mocks.collection.mockImplementation((_: unknown, name: string) => name);
    mocks.doc.mockImplementation((name: unknown, _collection?: string, id?: string) => ({
        id: id ?? (name === 'floorMaps' ? 'new-floor' : 'new-table'),
    }));
    mocks.batch.mockReturnValue({set: mocks.set, commit: mocks.commit});
    mocks.transaction.mockImplementation(async (_db: unknown, fn: (tx: object) => Promise<void>) =>
        fn({get: mocks.get, set: mocks.set}));
    mocks.get.mockResolvedValue({exists: () => false});
});

describe('floor plan persistence', () => {
    it('remaps upstairs layers and zones to the upstairs table in the same batch', async () => {
        const zone = {id: 'z', type: 'zone' as const, x: 0, y: 0, width: 100, height: 80, rotation: 0,
            locked: false, zone: {tableIds: ['table:1'], color: '#123456', visible: true}};
        const geometry = {label: 'T1', shape: 'square' as const, capacity: 4};

        mocks.doc.mockReturnValueOnce({id: 'copy'}).mockReturnValueOnce({id: 'lower'}).mockReturnValueOnce({id: 'upper'});
        await importFloorPlan({...floor, secondLevel: {canvasWidth: 600, canvasHeight: 700, gridStep: 10,
            backgroundColor: '#222222', objectOrder: ['table:1', 'decor:z'], decorElements: [zone]}},
        [geometry, {...geometry, level: 2, label: 'T2'}]);
        expect(mocks.set.mock.calls[0][1].secondLevel).toMatchObject({objectOrder: ['table:upper', 'decor:z'],
            decorElements: [{zone: {tableIds: ['upper']}}]});
        expect(mocks.set.mock.calls[2][1]).toMatchObject({level: 2, floorMapId: 'copy'});
    });

    it('remaps imported zone assignments, groups and locks to the new table IDs', async () => {
        const zone = {id: 'z', type: 'zone' as const, x: 0, y: 0, width: 100, height: 80, rotation: 0,
            locked: false, zone: {tableIds: ['table:0'], color: '#123456', visible: true}};
        const {id: _id, venueId: _venue, floorMapId: _floor, createdAt: _created, updatedAt: _updated, ...geometry} = table;

        await importFloorPlan({...floor, decorElements: [zone], lockedTableIds: ['table:0'],
            objectGroups: [{id: 'g', keys: ['table:0', 'decor:z']}]}, [geometry]);
        expect(mocks.set).toHaveBeenNthCalledWith(1, {id: 'new-floor'},
            expect.objectContaining({decorElements: [{...zone, zone: {...zone.zone, tableIds: ['new-table']}}],
                lockedTableIds: ['new-table'], objectGroups: [{id: 'g', keys: ['table:new-table', 'decor:z']}]}));
    });
    it('imports an inactive copy using fresh IDs in a single batch', async () => {
        const {id: _id, venueId: _venue, floorMapId: _floor, createdAt: _created, updatedAt: _updated, ...geometry} = table;

        await expect(importFloorPlan({...floor, objectOrder: ['table:0']}, [geometry])).resolves.toBe('new-floor');
        expect(mocks.set).toHaveBeenNthCalledWith(1, {id: 'new-floor'},
            expect.objectContaining({venueId: 'v1', activeMap: false, objectOrder: ['table:new-table']}));
        expect(mocks.set).toHaveBeenNthCalledWith(2, {id: 'new-table'},
            expect.objectContaining({venueId: 'v1', floorMapId: 'new-floor', label: 'T1'}));
        expect(mocks.commit).toHaveBeenCalledOnce();
    });

    it('restores the original ID only when it is still absent', async () => {
        await restoreFloorTable(table);
        expect(mocks.set).toHaveBeenCalledWith({id: 'original'},
            expect.objectContaining({floorMapId: 'f1', diameter: null, createdAt: table.createdAt}));
        mocks.set.mockClear();
        mocks.get.mockResolvedValue({exists: () => true});
        await expect(restoreFloorTable(table)).rejects.toThrow('already exists');
        expect(mocks.set).not.toHaveBeenCalled();
    });

    it('does not report a destination floor if the batch fails', async () => {
        mocks.commit.mockRejectedValue(new Error('permission denied'));
        await expect(importFloorPlan(floor, [])).rejects.toThrow('permission denied');
    });

    it('preserves custom diameters and uses a server timestamp for missing legacy timestamps', async () => {
        await restoreFloorTable({...table, createdAt: '', diameter: 104});
        expect(mocks.set).toHaveBeenCalledWith({id: 'original'},
            expect.objectContaining({diameter: 104, createdAt: 'server-time'}));
    });

    it('rejects oversized imports before committing', async () => {
        await expect(importFloorPlan(floor, Array.from({length: 201}, () => table))).rejects.toThrow('200');
        expect(mocks.commit).not.toHaveBeenCalled();
    });
});

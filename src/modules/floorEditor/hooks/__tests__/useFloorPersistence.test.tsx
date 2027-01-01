import {act, renderHook} from '@testing-library/react';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import {useFloorPersistence} from '@modules/floorEditor/hooks/useFloorPersistence';
import {floorMapKeys, tableKeys} from '@/hooks/queryKeys';
import {FirestoreServiceError} from '@/services/errors';
import type {FloorMap, Table} from '@/types/firestore';
import {serializeFloorPlan} from '@modules/floorEditor/utils/floorPlanFile';

const mocks = vi.hoisted(() => ({save: vi.fn(), importPlan: vi.fn(), reserved: vi.fn()}));

vi.mock('@/services/floorPlanPersistence', () => ({saveFloorPlan: mocks.save, importFloorPlan: mocks.importPlan}));
vi.mock('@/services/reservations', () => ({findReservedTable: mocks.reserved}));

const floor: FloorMap = {
    id: 'floor', venueId: 'venue', organizationId: 'org', name: 'Main', activeMap: false,
    canvasWidth: 900, canvasHeight: 1305, gridStep: 20, backgroundColor: '#333333', createdAt: '', updatedAt: '',
};
const table: Table = {
    id: 't1', venueId: 'venue', floorMapId: 'floor', label: 'T1', shape: 'round', capacity: 4,
    positionX: 100, positionY: 200, width: 80, height: 80, rotation: null, createdAt: '', updatedAt: '',
};
const second: Table = {...table, id: 't2', label: 'T2'};
const before = {floor, tables: [table, second]};

function setup(overrides: Partial<Parameters<typeof useFloorPersistence>[0]> = {}) {
    const client = new QueryClient();
    const {result} = renderHook(() => useFloorPersistence({
        floorMapId: 'floor', venueId: 'venue', organizationId: 'org', tables: before.tables,
        canCreateTable: true, canUpdateTable: true, canDeleteTable: true, canUpdateFloor: true, canCreateFloor: true, ...overrides,
    }), {wrapper: ({children}) => <QueryClientProvider client={client}>{children}</QueryClientProvider>});

    return {result, client};
}

beforeEach(() => {
    vi.resetAllMocks();
    mocks.save.mockResolvedValue(new Map());
    mocks.reserved.mockResolvedValue(null);
});

describe('saving a floor draft', () => {
    test('shows new tables under their stored IDs without waiting for a refetch', async () => {
        const {result, client} = setup();
        const added = {...table, id: 'draft-1', label: 'T3'};

        mocks.save.mockResolvedValue(new Map([['draft-1', 'stored']]));
        await result.current.save(before, {floor: {...floor, objectOrder: ['table:draft-1', 'table:t2']}, tables: [table, added]});
        expect(mocks.save).toHaveBeenCalledExactlyOnceWith('floor', expect.objectContaining({removes: ['t2'], updates: []}));
        expect(client.getQueryData<Table[]>(tableKeys.byFloorMap('venue', 'floor'))?.map(({id}) => id)).toEqual(['t1', 'stored']);
        expect(client.getQueryData<FloorMap>(floorMapKeys.detail('floor'))?.objectOrder).toEqual(['table:stored']);
    });

    test('writes nothing when the draft ends where it started', async () => {
        await setup().result.current.save(before, {floor: {...floor}, tables: [{...table}, second]});
        expect(mocks.save).not.toHaveBeenCalled();
    });

    test('checks only deleted tables for reservations and names the one that is taken', async () => {
        mocks.reserved.mockResolvedValue('t2');
        await expect(setup().result.current.save(before, {floor, tables: [table]})).rejects.toThrow('Table T2 is referenced by a reservation');
        expect(mocks.reserved).toHaveBeenCalledWith(['t2'], 'org');
        expect(mocks.save).not.toHaveBeenCalled();
    });

    test('refuses to write over a table that was removed elsewhere', async () => {
        const {result} = setup({tables: [table]});

        await expect(result.current.save(before, {floor, tables: [table, {...second, capacity: 8}]})).rejects.toThrow('Table T2 was removed elsewhere');
        expect(mocks.save).not.toHaveBeenCalled();
    });

    type Permission = 'canCreateTable' | 'canUpdateTable' | 'canDeleteTable' | 'canUpdateFloor';

    test.each<[Permission, {floor: FloorMap; tables: Table[]}]>([
        ['canCreateTable', {floor, tables: [...before.tables, {...table, id: 'draft-1', label: 'T3'}]}],
        ['canUpdateTable', {floor, tables: [{...table, capacity: 6}, second]}],
        ['canDeleteTable', {floor, tables: [table]}],
        ['canUpdateFloor', {floor: {...floor, name: 'Renamed'}, tables: before.tables}],
    ])('needs %s', async (permission, after) => {
        await expect(setup({[permission]: false}).result.current.save(before, after)).rejects.toMatchObject({code: 'permission-denied'});
        await expect(setup().result.current.save(before, after)).resolves.toBeUndefined();
        expect(mocks.save).toHaveBeenCalledOnce();
    });
});

describe('importing a file', () => {
    const file = (text: string, size = text.length) => ({size, text: vi.fn().mockResolvedValue(text)}) as unknown as File;

    test('imports a new inactive floor with destination ownership and reports its ID', async () => {
        const onImported = vi.fn();
        const plan = serializeFloorPlan({...floor, activeMap: true}, [table]);

        mocks.importPlan.mockResolvedValue('new-floor');
        const {result} = setup({onImported});

        await act(() => result.current.importFile(file(JSON.stringify(plan))));
        expect(onImported).toHaveBeenCalledWith('new-floor');
        expect(mocks.importPlan).toHaveBeenCalledWith(
            expect.objectContaining({venueId: 'venue', organizationId: 'org', activeMap: false}), plan.tables);
    });

    test('refuses without permission, and rejects an oversized file before reading it', async () => {
        const denied = setup({canCreateFloor: false, onImported: vi.fn()}).result;
        const allowed = setup({onImported: vi.fn()}).result;
        const large = file('', 1024 * 1024 + 1);

        await act(() => denied.current.importFile(file('{}')));
        expect(denied.current.error).toMatchObject({title: 'You don’t have access'});
        await act(() => allowed.current.importFile(large));
        expect(allowed.current.error).toMatchObject({title: 'The floor plan can’t be used', message: expect.stringContaining('1 MB')});
        expect(large.text).not.toHaveBeenCalled();
        expect(mocks.importPlan).not.toHaveBeenCalled();
    });

    test('reads a file once when it is chosen twice, and says when the new floor cannot be saved', async () => {
        const onImported = vi.fn();
        const text = JSON.stringify(serializeFloorPlan(floor, [table]));
        const {result} = setup({onImported});

        mocks.importPlan.mockRejectedValue(new FirestoreServiceError('unavailable', 'x'));
        await act(async () => { await Promise.all([result.current.importFile(file(text)), result.current.importFile(file(text))]); });
        expect(mocks.importPlan).toHaveBeenCalledOnce();
        expect(result.current.error).toMatchObject({reference: expect.any(String)});
        expect(onImported).not.toHaveBeenCalled();
    });

    test('changes nothing while the venue is not known yet', async () => {
        const {result} = setup({venueId: '', onImported: vi.fn()});

        await act(() => result.current.importFile(file(JSON.stringify(serializeFloorPlan(floor, [table])))));
        expect(result.current.error).not.toBeNull();
        expect(mocks.importPlan).not.toHaveBeenCalled();
    });
});

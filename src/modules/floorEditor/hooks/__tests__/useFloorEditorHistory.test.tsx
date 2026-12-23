import React from 'react';
import {act, renderHook, waitFor} from '@testing-library/react';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {beforeEach, describe, expect, it, vi} from 'vitest';

import {useFloorEditorHistory} from '@modules/floorEditor/hooks/useFloorEditorHistory';
import type {FloorMap, Table} from '@/types/firestore';
import {tableKeys} from '@/hooks/queryKeys';
import {serializeFloorPlan} from '@modules/floorEditor/utils/floorPlanFile';

const mocks = vi.hoisted(() => ({
    create: vi.fn(), update: vi.fn(), remove: vi.fn(), get: vi.fn(), restore: vi.fn(),
    bookings: vi.fn(), updateFloor: vi.fn(), getFloor: vi.fn(), importPlan: vi.fn(),
}));

vi.mock('@/services/tables', () => ({
    createTable: mocks.create, updateTable: mocks.update, deleteTable: mocks.remove, getTable: mocks.get,
}));
vi.mock('@/services/floorMaps', () => ({updateFloorMap: mocks.updateFloor, getFloorMap: mocks.getFloor}));
vi.mock('@/services/reservations', () => ({getVenueBookings: mocks.bookings}));
vi.mock('@/services/floorPlanPersistence', () => ({restoreFloorTable: mocks.restore, importFloorPlan: mocks.importPlan}));

const floor: FloorMap = {
    id: 'floor', venueId: 'venue', organizationId: 'org', name: 'Main', activeMap: false,
    canvasWidth: 900, canvasHeight: 1305, gridStep: 20, backgroundColor: '#333333', createdAt: '', updatedAt: '',
};
const table: Table = {
    id: 't1', venueId: 'venue', floorMapId: 'floor', label: 'T1', shape: 'round', capacity: 4,
    positionX: 100, positionY: 200, width: 80, height: 80, rotation: null, createdAt: '', updatedAt: '',
};

function setup(overrides: Partial<Parameters<typeof useFloorEditorHistory>[0]> = {}) {
    const client = new QueryClient({defaultOptions: {queries: {retry: false}}});
    const wrapper = ({children}: {children: React.ReactNode}) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;

    const hook = renderHook(() => useFloorEditorHistory({
        floorMapId: 'floor', venueId: 'venue', organizationId: 'org', floor, tables: [table],
        canCreateTable: true, canUpdateTable: true, canDeleteTable: true, canUpdateFloor: true,
        canCreateFloor: true, ...overrides,
    }), {wrapper});

    return {...hook, client};
}

beforeEach(() => {
    vi.resetAllMocks();
    mocks.bookings.mockResolvedValue([]);
    mocks.get.mockResolvedValue(table);
    mocks.getFloor.mockResolvedValue(floor);
});

describe('floor editor history', () => {
    it('undoes adding furniture to a legacy floor with no decor field', async () => {
        const {result} = setup();
        const chair = {id: 'chair', type: 'chair' as const, x: 10, y: 20, width: 28, height: 28, rotation: 0, locked: false};

        act(() => result.current.updateFloor({decorElements: [chair]}));
        await waitFor(() => expect(result.current.canUndo).toBe(true));
        mocks.getFloor.mockResolvedValue({...floor, decorElements: [chair]});
        act(() => result.current.undo());
        await waitFor(() => expect(result.current.canRedo).toBe(true));
        expect(mocks.updateFloor).toHaveBeenLastCalledWith('floor', {decorElements: []});
    });

    it('ignores Firestore field ordering on undo but detects a changed rotation', async () => {
        const {result} = setup();
        const wall = {id: 'w', type: 'wall' as const, width: 100, height: 10, x: 20, y: 20,
            locked: false, layer: 0, rotation: 31, color: '#334455'};
        act(() => result.current.updateFloor({structureElements: [wall], objectOrder: ['table:t1', 'structure:w']}));
        await waitFor(() => expect(result.current.canUndo).toBe(true));
        const remote = {...floor, objectOrder: ['table:t1', 'structure:w']};
        mocks.getFloor.mockResolvedValue({...remote, structureElements: [{...wall, rotation: 22}]});
        act(() => result.current.undo());
        await waitFor(() => expect(result.current.error).toContain('changed elsewhere'));
        mocks.getFloor.mockResolvedValue({...remote, structureElements: [Object.fromEntries(Object.entries(wall).reverse())]});
        act(() => result.current.undo());
        await waitFor(() => expect(result.current.canRedo).toBe(true));
        expect(mocks.updateFloor).toHaveBeenLastCalledWith('floor', {structureElements: [], objectOrder: []});
    });

    it('replays a newly placed table with its original ID and protects subsequent external edits', async () => {
        const {result} = setup({tables: []});
        const placed = {...table, positionX: null, positionY: null, width: null, height: null};
        const onCreated = vi.fn();

        mocks.create.mockResolvedValue(placed.id);
        mocks.get.mockResolvedValue(placed);
        act(() => result.current.create({venueId: 'venue', floorMapId: 'floor', label: 'T1', shape: 'round', capacity: 4}, onCreated));
        await waitFor(() => expect(onCreated).toHaveBeenCalledWith(placed.id));
        act(() => result.current.undo());
        await waitFor(() => expect(result.current.canRedo).toBe(true));
        expect(mocks.remove).toHaveBeenCalledWith(placed.id);
        act(() => result.current.redo());
        await waitFor(() => expect(mocks.restore).toHaveBeenCalledWith(expect.objectContaining({id: placed.id})));
        mocks.get.mockResolvedValue({...placed, capacity: 12});
        act(() => result.current.undo());
        await waitFor(() => expect(result.current.error).toContain('changed elsewhere'));
        expect(mocks.remove).toHaveBeenCalledTimes(1);
    });

    it('rejects invalid exports and allows dismissing the error', () => {
        const {result} = setup({tables: [table, {...table, id: 'other'}]});

        act(() => result.current.exportFile());
        expect(result.current.error).toContain('unique');
        act(() => result.current.clearError());
        expect(result.current.error).toBeNull();
    });

    it('refuses writes to tables that disappeared or moved to another floor', async () => {
        const {result} = setup({tables: undefined});
        mocks.get.mockResolvedValue({...table, floorMapId: 'other'});
        act(() => result.current.update('t1', {capacity: 3}));
        await waitFor(() => expect(result.current.error).toContain('unavailable'));
        act(() => result.current.remove('t1'));
        await waitFor(() => expect(result.current.busy).toBe(false));
        expect(mocks.remove).not.toHaveBeenCalled();
        expect(mocks.update).not.toHaveBeenCalled();
    });

    it('undoes and redoes table edits while retaining the same ID', async () => {
        const {result} = setup();

        act(() => result.current.update('t1', {label: 'T2', diameter: 100}));
        await waitFor(() => expect(result.current.canUndo).toBe(true));
        expect(mocks.update).toHaveBeenCalledWith('t1', {label: 'T2', diameter: 100});
        mocks.get.mockResolvedValue({...table, label: 'T2', diameter: 100});
        act(() => result.current.undo());
        await waitFor(() => expect(result.current.canRedo).toBe(true));
        expect(mocks.update).toHaveBeenLastCalledWith('t1', {label: 'T1', diameter: null});
        mocks.get.mockResolvedValue(table);
        act(() => result.current.redo());
        await waitFor(() => expect(result.current.canUndo).toBe(true));
        expect(mocks.update).toHaveBeenLastCalledWith('t1', {label: 'T2', diameter: 100});
    });

    it('does not overwrite a table changed elsewhere', async () => {
        const {result} = setup();

        act(() => result.current.update('t1', {label: 'T2'}));
        await waitFor(() => expect(result.current.canUndo).toBe(true));
        mocks.get.mockResolvedValue({...table, label: 'Another edit'});
        act(() => result.current.undo());
        await waitFor(() => expect(result.current.error).toContain('changed elsewhere'));
        expect(mocks.update).toHaveBeenCalledTimes(1);
        expect(result.current.canUndo).toBe(true);
    });

    it('names the reserved table when checking a bulk deletion', async () => {
        const {result} = setup();

        await expect(result.current.verifyRemovals(['t1'])).resolves.toBeUndefined();
        mocks.bookings.mockResolvedValue([{tableId: 't1'}]);
        await expect(result.current.verifyRemovals(['other', 't1'])).rejects.toThrow('Table T1 is referenced by a reservation');
    });

    it('refuses to delete a table referenced by a reservation', async () => {
        mocks.bookings.mockResolvedValue([{tableId: 't1'}]);
        const {result} = setup();

        act(() => result.current.remove('t1'));
        await waitFor(() => expect(result.current.error).toContain('referenced by a reservation'));
        expect(mocks.remove).not.toHaveBeenCalled();
        expect(result.current.canUndo).toBe(false);
    });

    it('restores a deleted table with its original ID', async () => {
        const {result} = setup();

        act(() => result.current.remove('t1'));
        await waitFor(() => expect(result.current.canUndo).toBe(true));
        act(() => result.current.undo());
        await waitFor(() => expect(result.current.canRedo).toBe(true));
        expect(mocks.restore).toHaveBeenCalledWith(table);
    });

    it('reports permission failures without writing or creating history', async () => {
        const {result} = setup({canUpdateTable: false});

        act(() => result.current.update('t1', {label: 'T2'}));
        await waitFor(() => expect(result.current.error).toContain('permission'));
        expect(mocks.update).not.toHaveBeenCalled();
        expect(result.current.canUndo).toBe(false);
    });

    it('keeps floor changes in history and rejects moving tables between floors', async () => {
        const {result} = setup();

        act(() => result.current.updateFloor({name: 'Renamed'}));
        await waitFor(() => expect(result.current.canUndo).toBe(true));
        expect(mocks.updateFloor).toHaveBeenCalledWith('floor', {name: 'Renamed'});
        mocks.getFloor.mockResolvedValue({...floor, name: 'Renamed'});
        act(() => result.current.undo());
        await waitFor(() => expect(result.current.canRedo).toBe(true));
        expect(mocks.updateFloor).toHaveBeenLastCalledWith('floor', {name: 'Main'});
        act(() => result.current.update('t1', {floorMapId: 'other'}));
        await waitFor(() => expect(result.current.error).toContain('between floors'));
    });
});

describe('floor editor persistence', () => {
    it('rejects duplicate labels on create and update regardless of case or whitespace', async () => {
        const {result} = setup();

        act(() => result.current.create({venueId: 'venue', floorMapId: 'floor', label: ' t1 ', shape: 'round', capacity: 2}));
        await waitFor(() => expect(result.current.error).toContain('already exists'));
        expect(mocks.create).not.toHaveBeenCalled();
        act(() => result.current.update('t1', {label: ' T1 '}));
        await waitFor(() => expect(result.current.busy).toBe(false));
        expect(mocks.update).not.toHaveBeenCalled();
    });

    it('rejects renaming a table to another table label', async () => {
        const {result} = setup({tables: [table, {...table, id: 't2', label: 'T2'}]});

        act(() => result.current.update('t1', {label: ' t2 '}));
        await waitFor(() => expect(result.current.error).toContain('already exists'));
        expect(mocks.update).not.toHaveBeenCalled();
    });

    it('shows table edits immediately and rolls back a failed write', async () => {
        let rejectWrite!: (error: Error) => void;

        mocks.update.mockImplementationOnce(() => new Promise((_, reject) => { rejectWrite = reject; }));
        const {result, client} = setup();
        const key = tableKeys.byFloorMap('venue', 'floor');

        act(() => result.current.update('t1', {positionX: 300}));
        expect(client.getQueryData<Table[]>(key)?.[0].positionX).toBe(300);
        await waitFor(() => expect(mocks.update).toHaveBeenCalledOnce());
        await act(async () => rejectWrite(new Error('Offline')));
        await waitFor(() => expect(result.current.error).toContain('Offline'));
        expect(client.getQueryData<Table[]>(key)?.[0].positionX).toBe(100);
        expect(result.current.canUndo).toBe(false);
    });

    it('retains a queued optimistic edit when an earlier write fails', async () => {
        let rejectWrite!: (error: Error) => void;

        mocks.update.mockImplementationOnce(() => new Promise((_, reject) => { rejectWrite = reject; }));
        mocks.update.mockResolvedValueOnce(undefined);
        const {result, client} = setup();
        const key = tableKeys.byFloorMap('venue', 'floor');

        act(() => result.current.update('t1', {positionX: 300}));
        await waitFor(() => expect(mocks.update).toHaveBeenCalledOnce());
        act(() => result.current.update('t1', {positionY: 400}));
        await act(async () => rejectWrite(new Error('Offline')));
        await waitFor(() => expect(result.current.busy).toBe(false));
        expect(mocks.update).toHaveBeenLastCalledWith('t1', {positionY: 400});
        expect(client.getQueryData<Table[]>(key)?.[0]).toMatchObject({positionX: 100, positionY: 400});
    });

    it('imports a new inactive floor with destination ownership and reports its ID', async () => {
        const onImported = vi.fn();

        mocks.importPlan.mockResolvedValue('new-floor');
        const {result} = setup({onImported});
        const plan = serializeFloorPlan(floor, [table]);
        const text = JSON.stringify(plan);
        const file = {size: text.length, text: async () => text} as File;

        act(() => result.current.importFile(file));
        await waitFor(() => expect(onImported).toHaveBeenCalledWith('new-floor'));
        expect(mocks.importPlan).toHaveBeenCalledWith(
            expect.objectContaining({venueId: 'venue', organizationId: 'org', activeMap: false}),
            plan.tables,
        );
        expect(plan.tables[0]).not.toHaveProperty('id');
    });

    it('rejects import without permission or with an oversized file', async () => {
        const file = {size: 1024 * 1024 + 1, text: async () => ''} as File;
        const {result} = setup({canCreateFloor: false, onImported: vi.fn()});

        act(() => result.current.importFile(file));
        await waitFor(() => expect(result.current.error).toContain('permission'));
        expect(mocks.importPlan).not.toHaveBeenCalled();
    });

    it('rejects oversized imports before reading their content', async () => {
        const text = vi.fn();
        const {result} = setup({onImported: vi.fn()});

        act(() => result.current.importFile({size: 1024 * 1024 + 1, text} as unknown as File));
        await waitFor(() => expect(result.current.error).toContain('1 MB'));
        expect(text).not.toHaveBeenCalled();
        expect(mocks.importPlan).not.toHaveBeenCalled();
    });
});

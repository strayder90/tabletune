import {act, renderHook} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';

import type {FloorMap, Table} from '@/types/firestore';
import {useFloorDraft} from '@modules/floorEditor/hooks/useFloorDraft';
import type {useFloorEditorHistory} from '@modules/floorEditor/hooks/useFloorEditorHistory';

const floor: FloorMap = {id: 'f', venueId: 'v', organizationId: 'o', name: 'Main', activeMap: false,
    canvasWidth: 900, canvasHeight: 700, gridStep: 20, backgroundColor: '#333333', createdAt: '', updatedAt: ''};
const table: Table = {id: 't', venueId: 'v', floorMapId: 'f', label: 'T1', shape: 'round', capacity: 4,
    positionX: 50, positionY: 50, width: 80, height: 80, rotation: 0, createdAt: '', updatedAt: ''};

function backend() {
    return {create: vi.fn((_, callback: (id: string) => void) => callback('real-id')),
        update: vi.fn(), remove: vi.fn(), updateFloor: vi.fn(), settle: vi.fn().mockResolvedValue(undefined)};
}

describe('floor draft', () => {
    it('moves a mixed selection in one undoable step and preserves IDs on save', async () => {
        const api = backend();
        const decor = {id: 'd', type: 'shapeRectangle' as const, x: 100, y: 80, width: 30, height: 20, rotation: 0, locked: false};
        const {result} = renderHook(() => useFloorDraft(api as unknown as ReturnType<typeof useFloorEditorHistory>,
            {...floor, decorElements: [decor]}, [table]));

        act(() => result.current.applyCanvasPositions([{key: 'table:t', x: 60, y: 70}, {key: 'decor:d', x: 110, y: 100}], 'Moved selection'));
        expect(result.current.tables?.[0]).toMatchObject({id: 't', positionX: 60, positionY: 70});
        expect(result.current.floor?.decorElements?.[0]).toMatchObject({id: 'd', x: 110, y: 100});
        expect(result.current.history).toEqual(['Moved selection']);
        act(() => result.current.undo());
        expect(result.current.tables?.[0]).toEqual(table);
        expect(result.current.floor?.decorElements?.[0]).toEqual(decor);
        act(() => result.current.redo());
        await act(async () => {await result.current.save();});
        expect(api.update).toHaveBeenCalledWith('t', {positionX: 60, positionY: 70});
        expect(api.updateFloor).toHaveBeenCalledWith({decorElements: [{...decor, x: 110, y: 100}]});
    });

    it('undoes a whole layout operation in one step and keeps original table IDs on renumber', async () => {
        const api = backend();
        const second = {...table, id: 'u', label: 'T2'};
        const {result} = renderHook(() => useFloorDraft(api as unknown as ReturnType<typeof useFloorEditorHistory>, floor, [table, second]));

        act(() => result.current.applyTableLayout({creates: [], labels: [{id: 't', label: 'T2'}, {id: 'u', label: 'T1'}]}));
        expect(result.current.tables?.map(({id, label}) => [id, label])).toEqual([['t', 'T2'], ['u', 'T1']]);
        expect(result.current.history).toHaveLength(1);
        act(() => result.current.undo());
        expect(result.current.tables?.map(({label}) => label)).toEqual(['T1', 'T2']);
        act(() => result.current.redo());
        await act(async () => {await result.current.save();});
        expect(api.update.mock.calls.map(([id]) => id)).toEqual(['t', 'u', 't', 'u']);
        expect(api.update).toHaveBeenNthCalledWith(3, 't', {label: 'T2'});
        expect(api.update).toHaveBeenNthCalledWith(4, 'u', {label: 'T1'});
        expect(api.remove).not.toHaveBeenCalled();
    });

    it('stages all duplicate tables as one undoable step with distinct draft IDs', () => {
        const api = backend();
        const {result} = renderHook(() => useFloorDraft(api as unknown as ReturnType<typeof useFloorEditorHistory>, floor, [table]));
        const input = {venueId: 'v', floorMapId: 'f', shape: 'round' as const, capacity: 4};

        act(() => result.current.applyTableLayout({creates: [{...input, label: 'T2'}, {...input, label: 'T3'}], labels: []}));
        expect(new Set(result.current.tables?.map(({id}) => id)).size).toBe(3);
        act(() => result.current.undo());
        expect(result.current.tables).toEqual([table]);
        expect(api.create).not.toHaveBeenCalled();
    });

    it('keeps edits local, supports undo and discard, and saves only on request', async () => {
        const api = backend();
        const {result} = renderHook(() => useFloorDraft(api as unknown as ReturnType<typeof useFloorEditorHistory>, floor, [table]));
        act(() => result.current.updateFloor({name: 'Terrace'}));
        expect(result.current.floor?.name).toBe('Terrace');
        expect(api.updateFloor).not.toHaveBeenCalled();
        act(() => result.current.undo());
        expect(result.current.dirty).toBe(false);
        act(() => result.current.redo());
        await act(async () => {await result.current.save();});
        expect(api.updateFloor).toHaveBeenCalledWith({name: 'Terrace'});
        expect(result.current.dirty).toBe(false);
        act(() => result.current.update('t', {capacity: 6}));
        expect(result.current.tables?.[0].capacity).toBe(6);
        act(() => result.current.discard());
        expect(api.update).not.toHaveBeenCalled();
        expect(result.current.tables?.[0].capacity).toBe(4);
    });

    it('resolves new table IDs in later edits and layer order when saving', async () => {
        const api = backend();
        const {result} = renderHook(() => useFloorDraft(api as unknown as ReturnType<typeof useFloorEditorHistory>, floor, [table]));
        let id = '';
        act(() => result.current.create({venueId: 'v', floorMapId: 'f', label: 'T2', shape: 'round', capacity: 4},
            (created) => {id = created;}));
        act(() => result.current.update(id, {capacity: 6}));
        act(() => result.current.updateFloor({objectOrder: ['table:' + id, 'table:t']}));
        expect(api.create).not.toHaveBeenCalled();
        await act(async () => {await result.current.save();});
        expect(api.update).toHaveBeenCalledWith('real-id', {capacity: 6});
        expect(api.updateFloor).toHaveBeenCalledWith({objectOrder: ['table:real-id', 'table:t']});
    });

    it('resolves newly created table IDs in zone assignments before saving', async () => {
        const api = backend();
        const {result} = renderHook(() => useFloorDraft(api as unknown as ReturnType<typeof useFloorEditorHistory>, floor, [table]));
        let id = '';

        act(() => result.current.create({venueId: 'v', floorMapId: 'f', label: 'T2', shape: 'round', capacity: 4},
            (created) => {id = created;}));
        const zone = {id: 'z', type: 'zone' as const, x: 0, y: 0, width: 100, height: 80, rotation: 0,
            locked: false, zone: {tableIds: [id, 't'], color: '#123456', visible: true}};

        act(() => result.current.updateFloor({decorElements: [zone]}));
        await act(async () => {await result.current.save();});
        expect(api.updateFloor).toHaveBeenCalledWith({decorElements: [{...zone, zone: {...zone.zone, tableIds: ['real-id', 't']}}]});
    });

    it('retries only the unfinished commands after a partial save', async () => {
        const api = backend();
        api.settle.mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('Permission denied'));
        const {result} = renderHook(() => useFloorDraft(api as unknown as ReturnType<typeof useFloorEditorHistory>, floor, [table]));
        act(() => result.current.updateFloor({name: 'Terrace'}));
        act(() => result.current.update('t', {capacity: 6}));
        await act(async () => {await result.current.save();});
        expect(result.current.partial).toBe(true);
        expect(result.current.error).toBe('Permission denied');
        await act(async () => {await result.current.save();});
        expect(api.updateFloor).toHaveBeenCalledOnce();
        expect(result.current.dirty).toBe(false);
    });
});

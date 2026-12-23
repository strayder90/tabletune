import {act, renderHook} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';

import type {FloorMap, Table} from '@/types/firestore';
import {createSecondLevel, floorAtLevel, tablesAtLevel, type FloorLevel} from '@/utils/floorLevels';
import {useFloorDraft} from '@modules/floorEditor/hooks/useFloorDraft';
import type {useFloorEditorHistory} from '@modules/floorEditor/hooks/useFloorEditorHistory';

const floor: FloorMap = {id: 'f', venueId: 'v', organizationId: 'o', name: 'Main', activeMap: false,
    canvasWidth: 900, canvasHeight: 700, gridStep: 20, backgroundColor: '#333333', createdAt: '', updatedAt: ''};
const table: Table = {id: 't', venueId: 'v', floorMapId: 'f', label: 'T1', shape: 'round', capacity: 4,
    positionX: 50, positionY: 50, width: 80, height: 80, rotation: 0, createdAt: '', updatedAt: ''};

function backend() {
    return {create: vi.fn((_, callback: (id: string) => void) => callback('real-id')),
        update: vi.fn(), remove: vi.fn(), updateFloor: vi.fn(), verifyRemovals: vi.fn(), settle: vi.fn().mockResolvedValue(undefined)};
}

describe('floor draft', () => {
    it('adds, changes and removes objects in one undo step and saves references to new tables under their real IDs', async () => {
        const api = backend();
        const other = {...table, id: 'u', label: 'T2'};
        const {result} = renderHook(() => useFloorDraft(api as unknown as ReturnType<typeof useFloorEditorHistory>, floor, [table, other]));

        act(() => result.current.applyEdit({
            creates: [{id: 'draft-1', input: {venueId: 'v', floorMapId: 'f', label: 'T3', shape: 'round', capacity: 4}}],
            updates: [{id: 't', changes: {capacity: 6}}], removes: ['u'],
            floor: {objectGroups: [{id: 'g', keys: ['table:draft-1', 'table:t']}], lockedTableIds: ['draft-1']},
        }, 'Changed several'));
        expect(result.current.tables?.map(({id, capacity}) => [id, capacity])).toEqual([['t', 6], ['draft-1', 4]]);
        act(() => result.current.undo());
        expect(result.current.tables).toEqual([table, other]);
        expect(result.current.dirty).toBe(false);
        act(() => result.current.redo());
        await act(async () => {await result.current.save();});
        expect(api.verifyRemovals).toHaveBeenCalledWith(['u']);
        expect(api.updateFloor).toHaveBeenCalledWith({objectGroups: [{id: 'g', keys: ['table:real-id', 'table:t']}], lockedTableIds: ['real-id']});
    });

    it('writes nothing when a bulk deletion includes a reserved table', async () => {
        const api = backend();
        api.verifyRemovals.mockRejectedValue(new Error('Table T1 is referenced by a reservation'));
        const {result} = renderHook(() => useFloorDraft(api as unknown as ReturnType<typeof useFloorEditorHistory>, floor, [table]));

        act(() => result.current.applyEdit({updates: [{id: 't', changes: {capacity: 6}}], removes: ['t'], floor: {canvasWidth: 800}}, 'Deleted'));
        await act(async () => {await result.current.save();});
        expect(result.current.error).toContain('referenced by a reservation');
        expect(api.update).not.toHaveBeenCalled();
        expect(api.updateFloor).not.toHaveBeenCalled();
        expect(result.current.partial).toBe(false);
    });

    it('joins quick repeated nudges into one undo step but not separate ones', () => {
        const now = vi.spyOn(Date, 'now').mockReturnValue(10_000);
        const {result} = renderHook(() => useFloorDraft(backend() as unknown as ReturnType<typeof useFloorEditorHistory>, floor, [table]));
        const nudge = (x: number) => act(() => result.current.applyCanvasPositions([{key: 'table:t', x, y: 50}], 'Moved', 'nudge'));

        nudge(60);
        nudge(70);
        now.mockReturnValue(20_000);
        nudge(80);
        now.mockRestore();
        act(() => result.current.undo());
        expect(result.current.tables?.[0].positionX).toBe(70);
        act(() => result.current.undo());
        expect(result.current.tables?.[0].positionX).toBe(50);
        expect(result.current.canUndo).toBe(false);
    });

    it('isolates same-ID decorations across levels when arranging objects and discarding', () => {
        const api = backend();
        const chair = {id: 'chair', type: 'chair' as const, x: 25, y: 30, width: 20, height: 20, locked: false, rotation: 0};
        const map = {...floor, decorElements: [chair], secondLevel: {...createSecondLevel(floor), decorElements: [{...chair, x: 80}]}};
        const {result} = renderHook(() => useFloorDraft(api as unknown as ReturnType<typeof useFloorEditorHistory>, map, [table], 2));

        act(() => result.current.applyCanvasPositions([{key: 'decor:chair', x: 130, y: 45}], 'Moved chair'));
        expect(result.current.floor?.decorElements).toEqual([chair]);
        expect(result.current.floor?.secondLevel?.decorElements?.[0]).toMatchObject({x: 130, y: 45});
        act(() => result.current.discard());
        expect(result.current.floor).toEqual(map);
        expect(api.updateFloor).not.toHaveBeenCalled();
    });

    it('keeps both levels in one draft and resolves upstairs table references on save', async () => {
        const api = backend();
        const map = {...floor, secondLevel: createSecondLevel(floor)};
        const {result, rerender} = renderHook((level: FloorLevel) => useFloorDraft(
            api as unknown as ReturnType<typeof useFloorEditorHistory>, map, [table], level), {initialProps: 1 as FloorLevel});

        act(() => result.current.updateFloor({canvasWidth: 850}));
        rerender(2);
        act(() => result.current.create({venueId: 'v', floorMapId: 'f', shape: 'round', capacity: 4, label: 'T2'}));
        const upstairs = tablesAtLevel(result.current.tables!, 2);

        expect(upstairs.map(({label}) => label)).toEqual(['T2']);
        act(() => result.current.updateFloor({canvasWidth: 400, objectOrder: ['table:' + upstairs[0].id]}));
        rerender(1);
        expect(tablesAtLevel(result.current.tables!, 1)).toEqual([table]);
        expect(result.current.floor?.canvasWidth).toBe(850);
        expect(floorAtLevel(result.current.floor!, 2).canvasWidth).toBe(400);
        expect(api.create).not.toHaveBeenCalled();
        act(() => result.current.undo());
        expect(result.current.floor?.secondLevel?.canvasWidth).toBe(900);
        act(() => result.current.redo());
        await act(async () => {await result.current.save();});
        expect(api.create).toHaveBeenCalledWith(expect.objectContaining({level: 2, label: 'T2'}), expect.any(Function));
        expect(api.updateFloor).toHaveBeenLastCalledWith({secondLevel: {...map.secondLevel, canvasWidth: 400, objectOrder: ['table:real-id']}});
        expect(api.update).not.toHaveBeenCalled();
    });

    it('reports the floor each undone or redone change was made on, with the restored map', () => {
        const moved = vi.fn();
        const map = {...floor, secondLevel: createSecondLevel(floor)};
        const {result, rerender} = renderHook((level: FloorLevel) => useFloorDraft(
            backend() as unknown as ReturnType<typeof useFloorEditorHistory>, map, [table], level, moved), {initialProps: 1 as FloorLevel});

        act(() => result.current.updateFloor({canvasWidth: 850}));
        rerender(2);
        act(() => result.current.updateFloor({canvasWidth: 400}));
        rerender(1);
        act(() => result.current.undo());
        expect(moved).toHaveBeenLastCalledWith(2, expect.objectContaining({canvasWidth: 850, secondLevel: map.secondLevel}));
        act(() => result.current.undo());
        expect(moved).toHaveBeenLastCalledWith(1, map);
        act(() => result.current.redo());
        expect(moved).toHaveBeenLastCalledWith(1, expect.objectContaining({canvasWidth: 850}));
        act(() => result.current.redo());
        expect(moved).toHaveBeenLastCalledWith(2, expect.objectContaining({secondLevel: {...map.secondLevel, canvasWidth: 400}}));
    });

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

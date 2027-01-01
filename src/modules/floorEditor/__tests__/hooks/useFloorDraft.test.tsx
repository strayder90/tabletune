import {act, renderHook} from '@testing-library/react';
import {describe, expect, test, vi} from 'vitest';

import {RefusedError} from '@/services/errors';
import type {FloorMap, Table} from '@/types/firestore';
import {createSecondLevel, floorAtLevel, tablesAtLevel, type FloorLevel} from '@/utils/floorLevels';
import {useFloorDraft} from '@modules/floorEditor/hooks/useFloorDraft';

const floor: FloorMap = {id: 'f', venueId: 'v', organizationId: 'o', name: 'Main', activeMap: false,
    canvasWidth: 900, canvasHeight: 700, gridStep: 20, backgroundColor: '#333333', createdAt: '', updatedAt: ''};
const table: Table = {id: 't', venueId: 'v', floorMapId: 'f', label: 'T1', shape: 'round', capacity: 4,
    positionX: 50, positionY: 50, width: 80, height: 80, rotation: 0, createdAt: '', updatedAt: ''};

function backend() {
    return {save: vi.fn().mockResolvedValue(undefined)};
}

describe('floor draft', () => {
    test('adds, changes and removes objects in one undo step and saves the result against the original', async () => {
        const api = backend();
        const other = {...table, id: 'u', label: 'T2'};
        const {result} = renderHook(() => useFloorDraft(api, floor, [table, other]));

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
        expect(api.save).toHaveBeenCalledExactlyOnceWith({floor, tables: [table, other]}, expect.objectContaining({
            floor: {...floor, objectGroups: [{id: 'g', keys: ['table:draft-1', 'table:t']}], lockedTableIds: ['draft-1']},
            tables: [{...table, capacity: 6}, expect.objectContaining({id: 'draft-1', label: 'T3'})]}));
        expect(result.current.dirty).toBe(false);
    });

    test('keeps the whole draft when saving fails, so it can be corrected and saved again', async () => {
        const api = backend();
        api.save.mockRejectedValueOnce(new RefusedError('table/reserved', 'Table T1 is referenced by a reservation'));
        const {result} = renderHook(() => useFloorDraft(api, floor, [table]));

        act(() => result.current.applyEdit({removes: ['t'], floor: {canvasWidth: 800}}, 'Deleted'));
        await act(async () => {await result.current.save();});
        expect(result.current).toMatchObject({error: {title: 'This table has reservations', message: 'Table T1 is referenced by a reservation'}, dirty: true, busy: false, canUndo: true});
        expect(result.current.tables).toEqual([]);
        act(() => result.current.undo());
        act(() => result.current.updateFloor({name: 'Terrace'}));
        await act(async () => {await result.current.save();});
        expect(api.save).toHaveBeenLastCalledWith({floor, tables: [table]}, expect.objectContaining({floor: {...floor, name: 'Terrace'}, tables: [table]}));
        expect(result.current).toMatchObject({error: null, dirty: false, canUndo: false});
    });

    test('compares with the floor the draft started from, so a change made elsewhere is not reverted', async () => {
        const api = backend();
        const {result, rerender} = renderHook((tables: Table[]) => useFloorDraft(api, floor, tables), {initialProps: [table]});

        act(() => result.current.updateFloor({name: 'Terrace'}));
        rerender([{...table, positionX: 400}]);
        await act(async () => {await result.current.save();});
        const [before, after] = api.save.mock.calls[0];

        expect(after.tables[0]).toBe(before.tables[0]);
    });

    test('leaves tables that did not change as they were, so they are not drawn again', () => {
        const other = {...table, id: 'u'};
        const {result} = renderHook(() => useFloorDraft(backend(), floor, [table, other]));

        act(() => result.current.applyCanvasPositions([{key: 'table:t', x: 90, y: 50}], 'Moved'));
        expect(result.current.tables?.[0]).not.toBe(table);
        expect(result.current.tables?.[1]).toBe(other);
    });

    test('joins quick repeated nudges into one undo step but not separate ones', () => {
        const now = vi.spyOn(Date, 'now').mockReturnValue(10_000);
        const {result} = renderHook(() => useFloorDraft(backend(), floor, [table]));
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

    test('isolates same-ID decorations across levels when arranging objects and discarding', () => {
        const api = backend();
        const chair = {id: 'chair', type: 'chair' as const, x: 25, y: 30, width: 20, height: 20, locked: false, rotation: 0};
        const map = {...floor, decorElements: [chair], secondLevel: {...createSecondLevel(floor), decorElements: [{...chair, x: 80}]}};
        const {result} = renderHook(() => useFloorDraft(api, map, [table], 2));

        act(() => result.current.applyCanvasPositions([{key: 'decor:chair', x: 130, y: 45}], 'Moved chair'));
        expect(result.current.floor?.decorElements).toEqual([chair]);
        expect(result.current.floor?.secondLevel?.decorElements?.[0]).toMatchObject({x: 130, y: 45});
        act(() => result.current.discard());
        expect(result.current.floor).toEqual(map);
        expect(api.save).not.toHaveBeenCalled();
    });

    test('keeps both levels in one draft and saves them together', async () => {
        const api = backend();
        const map = {...floor, secondLevel: createSecondLevel(floor)};
        const {result, rerender} = renderHook((level: FloorLevel) => useFloorDraft(
            api, map, [table], level), {initialProps: 1 as FloorLevel});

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
        act(() => result.current.undo());
        expect(result.current.floor?.secondLevel?.canvasWidth).toBe(900);
        act(() => result.current.redo());
        await act(async () => {await result.current.save();});
        expect(api.save).toHaveBeenCalledExactlyOnceWith({floor: map, tables: [table]}, expect.objectContaining({
            floor: {...map, canvasWidth: 850, secondLevel: {...map.secondLevel, canvasWidth: 400, objectOrder: ['table:' + upstairs[0].id]}},
            tables: [table, expect.objectContaining({level: 2, label: 'T2'})]}));
    });

    test('reports the floor each undone or redone change was made on, with the restored map', () => {
        const moved = vi.fn();
        const map = {...floor, secondLevel: createSecondLevel(floor)};
        const {result, rerender} = renderHook((level: FloorLevel) => useFloorDraft(
            backend(), map, [table], level, moved), {initialProps: 1 as FloorLevel});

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

    test('moves a mixed selection in one undoable step and preserves IDs', () => {
        const decor = {id: 'd', type: 'shapeRectangle' as const, x: 100, y: 80, width: 30, height: 20, rotation: 0, locked: false};
        const {result} = renderHook(() => useFloorDraft(backend(),
            {...floor, decorElements: [decor]}, [table]));

        act(() => result.current.applyCanvasPositions([{key: 'table:t', x: 60, y: 70}, {key: 'decor:d', x: 110, y: 100}], 'Moved selection'));
        expect(result.current.tables?.[0]).toMatchObject({id: 't', positionX: 60, positionY: 70});
        expect(result.current.floor?.decorElements?.[0]).toMatchObject({id: 'd', x: 110, y: 100});
        expect(result.current.history).toEqual(['Moved selection']);
        act(() => result.current.undo());
        expect(result.current.tables?.[0]).toEqual(table);
        expect(result.current.floor?.decorElements?.[0]).toEqual(decor);
        act(() => result.current.redo());
        expect(result.current.tables?.[0]).toMatchObject({id: 't', positionX: 60, positionY: 70});
    });

    test('undoes a whole layout operation in one step and keeps original table IDs on renumber', () => {
        const second = {...table, id: 'u', label: 'T2'};
        const {result} = renderHook(() => useFloorDraft(backend(), floor, [table, second]));

        act(() => result.current.applyTableLayout({creates: [], labels: [{id: 't', label: 'T2'}, {id: 'u', label: 'T1'}]}));
        expect(result.current.tables?.map(({id, label}) => [id, label])).toEqual([['t', 'T2'], ['u', 'T1']]);
        expect(result.current.history).toHaveLength(1);
        act(() => result.current.undo());
        expect(result.current.tables?.map(({label}) => label)).toEqual(['T1', 'T2']);
    });

    test('stages all duplicate tables as one undoable step with distinct draft IDs', () => {
        const api = backend();
        const {result} = renderHook(() => useFloorDraft(api, floor, [table]));
        const input = {venueId: 'v', floorMapId: 'f', shape: 'round' as const, capacity: 4};

        act(() => result.current.applyTableLayout({creates: [{...input, label: 'T2'}, {...input, label: 'T3'}], labels: []}));
        expect(new Set(result.current.tables?.map(({id}) => id)).size).toBe(3);
        act(() => result.current.undo());
        expect(result.current.tables).toEqual([table]);
        expect(api.save).not.toHaveBeenCalled();
    });

    test('keeps edits local, supports undo and discard, and saves only on request', async () => {
        const api = backend();
        const {result} = renderHook(() => useFloorDraft(api, floor, [table]));
        act(() => result.current.updateFloor({name: 'Terrace'}));
        expect(result.current.floor?.name).toBe('Terrace');
        expect(api.save).not.toHaveBeenCalled();
        act(() => result.current.undo());
        expect(result.current.dirty).toBe(false);
        act(() => result.current.redo());
        await act(async () => {await result.current.save();});
        expect(api.save).toHaveBeenCalledOnce();
        expect(result.current.dirty).toBe(false);
        act(() => result.current.update('t', {capacity: 6}));
        expect(result.current.tables?.[0].capacity).toBe(6);
        act(() => result.current.discard());
        expect(api.save).toHaveBeenCalledOnce();
        expect(result.current.tables?.[0].capacity).toBe(4);
    });

    test('does nothing for an edit that holds nothing', () => {
        const {result} = renderHook(() => useFloorDraft(backend(), floor, [table]));

        act(() => {
            result.current.applyTableLayout({creates: [], labels: []});
            result.current.applyEdit({floor: {}}, 'Nothing');
            result.current.applyCanvasPositions([], 'Nothing');
            result.current.undo();
            result.current.redo();
        });
        expect(result.current.dirty).toBe(false);
        expect(result.current.history).toEqual([]);
    });

    test('moves one wall and one chair, and leaves the others in their place', () => {
        const wall = {id: 'w', type: 'wall' as const, x: 0, y: 0, width: 100, height: 10, rotation: 0, color: '#888888', layer: 1 as const, locked: false};
        const chair = {id: 'c', type: 'chair' as const, x: 200, y: 200, width: 30, height: 30, rotation: 0, locked: false};
        const full = {...floor, structureElements: [wall, {...wall, id: 'v'}], decorElements: [chair, {...chair, id: 'd'}]};
        const {result} = renderHook(() => useFloorDraft(backend(), full, [table]));

        act(() => result.current.applyCanvasPositions([{key: 'structure:w', x: 20, y: 30}, {key: 'decor:c', x: 220, y: 230}], 'Moved'));
        expect(result.current.floor?.structureElements?.map(({x, y}) => [x, y])).toEqual([[20, 30], [0, 0]]);
        expect(result.current.floor?.decorElements?.map(({x, y}) => [x, y])).toEqual([[220, 230], [200, 200]]);
        expect(result.current.tables).toEqual([table]);
    });

    test('takes no new edits, undo or second save while it is being saved', async () => {
        const api = backend();
        let finish = () => {};

        api.save.mockReturnValue(new Promise<void>((resolve) => {finish = resolve;}));
        const {result} = renderHook(() => useFloorDraft(api, floor, [table, {...table, id: 'u', label: 'T2'}]));
        const created = vi.fn();

        act(() => result.current.update('t', {label: 'Window'}));
        act(() => {void result.current.save();});
        expect(result.current.busy).toBe(true);
        act(() => {
            result.current.update('t', {label: 'Late'});
            result.current.create({venueId: 'v', floorMapId: 'f', label: 'T9', shape: 'round', capacity: 2}, created);
            result.current.undo();
            result.current.redo();
            result.current.discard();
            void result.current.save();
        });
        expect(result.current.tables?.map(({label}) => label)).toEqual(['Window', 'T2']);
        expect(created).not.toHaveBeenCalled();
        await act(async () => finish());
        expect(api.save).toHaveBeenCalledOnce();
        expect(result.current).toMatchObject({busy: false, dirty: false});
    });

    test('says something readable when saving fails without a reason', async () => {
        const api = backend();

        api.save.mockRejectedValue('offline');
        const {result} = renderHook(() => useFloorDraft(api, floor, [table]));

        act(() => result.current.updateFloor({name: 'Garden'}));
        await act(async () => {await result.current.save();});
        expect(result.current.error).toMatchObject({title: 'The floor wasn’t saved'});
        expect(result.current.floor?.name).toBe('Garden');
    });

    test('warns before the browser closes with unsaved changes, and not without them', () => {
        const {result} = renderHook(() => useFloorDraft(backend(), floor, [table]));
        const closes = () => window.dispatchEvent(new Event('beforeunload', {cancelable: true}));

        expect(closes()).toBe(true);
        act(() => result.current.update('t', {label: 'Window'}));
        expect(closes()).toBe(false);
        act(() => result.current.discard());
        expect(closes()).toBe(true);
    });
});

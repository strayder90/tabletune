/** Limits, locks and permissions of the edits that act on a selection; the editor tests cover the edits themselves. */
import {renderHook} from '@testing-library/react';
import {describe, expect, test, vi} from 'vitest';

import type {DecorElement, FloorMap, Table} from '@/types/firestore';
import {useSelectionActions} from '@modules/floorEditor/hooks/useSelectionActions';
import {canvasObjects, type CanvasKey} from '@modules/floorEditor/utils/canvasTools';
import {MAX_TABLES} from '@modules/floorEditor/utils/gridUtils';
import {makeStructure} from '@modules/floorEditor/utils/structureGeometry';

const table = (id: string, x: number, y = 40): Table => ({id, venueId: 'v', floorMapId: 'f', label: id, shape: 'rectangle', capacity: 4,
    positionX: x, positionY: y, width: 80, height: 40, rotation: 0, createdAt: '', updatedAt: ''});
const wall = {...makeStructure('wall', 40, 300, 20), id: 'wall'};
const zone: DecorElement = {id: 'terrace', type: 'zone', x: 0, y: 0, width: 400, height: 200, rotation: 0, locked: false,
    zone: {tableIds: ['a', 'b'], color: '#336699', visible: true}};
const everything = {createTable: true, deleteTable: true, updateFloor: true};

function setup({selection, decor = [], tables = [table('a', 40), table('b', 240), table('c', 340)], floor = {}, can = everything, roomWidth = 900, total}: {
    selection: CanvasKey[]; decor?: DecorElement[]; tables?: Table[]; floor?: Partial<FloorMap>; can?: typeof everything; roomWidth?: number; total?: number;
}) {
    const edits = {applyEdit: vi.fn(), applyCanvasPositions: vi.fn(), tables: Array.from({length: total ?? tables.length}, () => tables[0])};
    const onSelect = vi.fn();
    const onError = vi.fn();
    const {result} = renderHook(() => useSelectionActions({
        edits: edits as never, level: 1, floor: floor as FloorMap, tables, structures: [wall], decor,
        order: [...tables.map(({id}) => 'table:' + id), 'structure:wall'], selection, movable: canvasObjects(tables, [wall], decor, true),
        step: 20, roomWidth, roomHeight: 700, can, nextLabel: () => 'T9', onSelect, onError,
    }));

    return {actions: result.current, edits, onSelect, onError};
}

describe('what a selection may do', () => {
    test('deletes only what is unlocked and allowed', () => {
        const locked = setup({selection: ['table:a', 'table:b'], floor: {lockedTableIds: ['a']}});

        locked.actions.remove();
        expect(locked.edits.applyEdit).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({removes: ['b']}), 'Deleted table');
        const forbidden = setup({selection: ['table:a'], can: {...everything, deleteTable: false}});

        forbidden.actions.remove();
        expect(forbidden.edits.applyEdit).not.toHaveBeenCalled();
    });

    test('a deleted table also leaves its zone and its group', () => {
        const {actions, edits} = setup({selection: ['table:a'], decor: [zone], floor: {objectGroups: [{id: 'g', keys: ['table:a', 'table:b', 'table:c']}]}});

        actions.remove();
        expect(edits.applyEdit).toHaveBeenCalledExactlyOnceWith({removes: ['a'], floor: {
            decorElements: [{...zone, zone: {...zone.zone, tableIds: ['b']}}],
            objectGroups: [{id: 'g', keys: ['table:b', 'table:c']}],
        }}, 'Deleted table');
    });

    test('locks tables, walls and zones together, and unlocking a table keeps the other locks', () => {
        const {actions, edits} = setup({selection: [], decor: [zone], floor: {lockedTableIds: ['b']}});

        actions.setLocked(['table:a', 'structure:wall', 'decor:terrace'], true);
        expect(edits.applyEdit).toHaveBeenLastCalledWith({floor: {
            lockedTableIds: ['b', 'a'], structureElements: [{...wall, locked: true}], decorElements: [{...zone, locked: true}],
        }}, 'Locked 3 elements');
        actions.setLocked(['table:a'], false);
        expect(edits.applyEdit).toHaveBeenLastCalledWith({floor: {lockedTableIds: ['b']}}, 'Unlocked element');
    });

    test('copies only the kinds of object this user may add', () => {
        const noTables = setup({selection: ['table:a', 'structure:wall'], can: {...everything, createTable: false}});

        noTables.actions.duplicate();
        expect(noTables.edits.applyEdit.mock.calls[0]![0].creates).toEqual([]);
        expect(noTables.edits.applyEdit.mock.calls[0]![0].floor.structureElements).toHaveLength(2);
        const onlyTable = setup({selection: ['table:a'], can: {...everything, createTable: false}});

        onlyTable.actions.duplicate();
        expect(onlyTable.onError).toHaveBeenCalledWith('You do not have permission to add these elements.');
        expect(onlyTable.edits.applyEdit).not.toHaveBeenCalled();
    });

    test('refuses copies a full or small floor has no room for', () => {
        const full = setup({selection: ['table:a'], total: MAX_TABLES});

        full.actions.duplicate();
        expect(full.onError).toHaveBeenCalledWith('This floor plan cannot hold that many more elements.');
        const narrow = setup({selection: ['table:a'], roomWidth: 60});

        narrow.actions.duplicate();
        expect(narrow.onError).toHaveBeenCalledWith('These elements are too large for this floor.');
        expect([full, narrow].flatMap(({edits}) => edits.applyEdit.mock.calls)).toEqual([]);
    });

    test('does not lock, group or reorder without the right to change the floor', () => {
        const {actions, edits} = setup({selection: ['table:a', 'table:b'], can: {...everything, updateFloor: false}});

        actions.setLocked(['table:a'], true);
        actions.group();
        actions.reorder('front');
        actions.moveLayer('table:a', 2);
        expect(actions).toMatchObject({canGroup: false, canUngroup: false});
        expect(edits.applyEdit).not.toHaveBeenCalled();
    });

    test('spreads objects evenly, and says so when they do not fit side by side', () => {
        const wide = setup({selection: ['table:a', 'table:b', 'table:c']});

        wide.actions.arrange('horizontal');
        // The outer two stay, so the middle one moves halfway between them.
        expect(wide.edits.applyCanvasPositions).toHaveBeenCalledExactlyOnceWith([expect.objectContaining({key: 'table:b', x: 190})], 'Distributed selection');
        const tight = setup({selection: ['table:a', 'table:b', 'table:c'], tables: [table('a', 0), table('b', 20), table('c', 40)], roomWidth: 160});

        tight.actions.arrange('horizontal');
        expect(tight.onError).toHaveBeenCalledWith('There is not enough space to arrange the selected objects.');
        expect(tight.edits.applyCanvasPositions).not.toHaveBeenCalled();
    });

    test('leaves the history alone when nothing would change', () => {
        const {actions, edits, onError} = setup({selection: ['table:a', 'table:b']});

        actions.ungroup();
        actions.arrange('top');
        actions.moveFrom([], 'table:a', 500, 500);
        actions.paste();
        expect(edits.applyEdit).not.toHaveBeenCalled();
        expect(edits.applyCanvasPositions).not.toHaveBeenCalled();
        expect(onError).toHaveBeenLastCalledWith(null);
    });

    test('copies a group as a group, and each paste lands in another place', () => {
        const {actions, edits} = setup({selection: ['table:a', 'table:b'], floor: {objectGroups: [{id: 'g', keys: ['table:a', 'table:b']}]}});

        actions.copy();
        actions.paste();
        actions.paste();
        const [first, second] = edits.applyEdit.mock.calls.map(([edit]) => edit);

        expect(first.floor.objectGroups).toHaveLength(2);
        expect(first.floor.objectGroups[1].keys).toEqual(first.creates.map(({id}: {id: string}) => 'table:' + id));
        expect(second.creates).toHaveLength(2);
    });

    test('nothing that was copied before is lost when an empty selection is copied', () => {
        const {actions, edits} = setup({selection: []});

        actions.copy();
        actions.paste();
        expect(edits.applyEdit).not.toHaveBeenCalled();
    });

    test('someone who may only add and delete tables changes nothing else on the floor', () => {
        const can = {createTable: true, deleteTable: true, updateFloor: false};
        const {actions, edits} = setup({selection: ['table:a'], can, decor: [zone]});

        actions.duplicate();
        actions.remove();
        expect(edits.applyEdit.mock.calls.map(([edit]) => edit.floor)).toEqual([undefined, undefined]);
    });

    test('locks one of two walls and keeps the other as it is', () => {
        const other: DecorElement = {...zone, id: 'bar'};
        const {actions, edits} = setup({selection: [], decor: [zone, other]});

        actions.setLocked(['decor:bar'], true);
        expect(edits.applyEdit.mock.calls[0]![0].floor.decorElements.map(({locked}: DecorElement) => locked)).toEqual([false, true]);
    });

    test('a zone that is copied stays behind the objects inside it', () => {
        const {actions, edits} = setup({selection: ['decor:terrace', 'table:a'], decor: [zone]});

        actions.duplicate();
        const {floor, creates} = edits.applyEdit.mock.calls[0]![0];

        expect(floor.decorElements).toHaveLength(2);
        expect(floor.objectOrder).toContain('table:' + creates[0].id);
        expect(floor.objectOrder).not.toContain('decor:' + floor.decorElements[1].id);
    });
});

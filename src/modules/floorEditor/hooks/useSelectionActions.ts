import {useRef} from 'react';

import type {DecorElement, FloorMap, ObjectGroup, StructureElement, Table, UpdateFloorMapInput} from '@/types/firestore';
import type {FloorLevel} from '@/utils/floorLevels';
import {moveInStack, moveToEnd} from '@/utils/floorOrder';
import {dissolveGroups, expandGroups, joinGroup, leaveGroups} from '@/utils/objectGroups';
import {isAreaType} from '@/utils/floorAreas';
import {groupTranslation, layoutPositions, type CanvasKey, type CanvasObject, type LayoutAction} from '@modules/floorEditor/utils/canvasTools';
import {clipObjects, clipSize, cloneObjects, copyOffset, type CanvasClip} from '@modules/floorEditor/utils/cloneObjects';
import {solidObjects} from '@modules/floorEditor/utils/collisions';
import {detachOpenings, MAX_STRUCTURES} from '@modules/floorEditor/utils/structureGeometry';
import {MAX_DECOR, MAX_TABLES} from '@modules/floorEditor/utils/gridUtils';

import type {useFloorDraft} from './useFloorDraft';

interface Options {
    edits: ReturnType<typeof useFloorDraft>;
    level: FloorLevel;
    floor: FloorMap | null;
    tables: Table[];
    structures: StructureElement[];
    decor: DecorElement[];
    /** Back to front, including objects the saved order does not list yet. */
    order: string[];
    /** The selected objects, whether that is one or several. */
    selection: CanvasKey[];
    /** Objects this user may move. */
    movable: CanvasObject[];
    step: number;
    roomWidth: number;
    roomHeight: number;
    can: {createTable: boolean; deleteTable: boolean; updateFloor: boolean};
    nextLabel: () => string;
    onSelect: (keys: CanvasKey[]) => void;
    onError: (message: string | null) => void;
}

const NO_GROUPS: ObjectGroup[] = [];
const count = (size: number) => size === 1 ? 'element' : `${size} elements`;

/** Edits that act on the current selection. Each one is a single undo step. */
export function useSelectionActions({
    edits, level, floor, tables, structures, decor, order, selection, movable, step, roomWidth, roomHeight, can, nextLabel, onSelect, onError,
}: Options) {
    const clipboard = useRef<{clip: CanvasClip; level: FloorLevel; pasted: number} | null>(null);
    const groups = floor?.objectGroups ?? NO_GROUPS;
    const lockedTables = floor?.lockedTableIds ?? [];
    const selectedKeys = new Set(selection);
    const selected = movable.filter(({key}) => selectedKeys.has(key));
    const source: CanvasClip = {tables, structures, decor, groups, order};

    function isLocked(key: string): boolean {
        const id = key.slice(key.indexOf(':') + 1);

        return key.startsWith('table:') ? lockedTables.includes(id) :
            !![...structures, ...decor].find((item) => item.id === id)?.locked;
    }

    /** What a drag or an arrow key moves: the selection, or the group the object belongs to. */
    function movingWith(keys: CanvasKey[]): CanvasObject[] {
        const all = new Set(expandGroups(keys, groups));

        return movable.filter(({key}) => all.has(key));
    }

    function moveObjects(objects: CanvasObject[], x: number, y: number, label: string, mergeKey?: string) {
        const {dx, dy} = groupTranslation(objects, x, y, roomWidth, roomHeight);

        if (!dx && !dy) return;
        edits.applyCanvasPositions(objects.map((item) => ({key: item.key, x: item.x + dx, y: item.y + dy})), label, mergeKey);
    }

    function nudge(x: number, y: number) {
        const objects = movingWith(selection);

        moveObjects(objects, x, y, 'Moved ' + count(objects.length), [level, ...objects.map(({key}) => key)].join());
    }

    function arrange(action: LayoutAction) {
        const positions = layoutPositions(selected, action, roomWidth, roomHeight);

        if (!positions.length) {
            onError('There is not enough space to arrange the selected objects.');

            return;
        }
        const changed = positions.filter((item) => {
            const original = selected.find(({key}) => key === item.key);

            return original && (Math.abs(original.x - item.x) > 0.01 || Math.abs(original.y - item.y) > 0.01);
        });

        if (changed.length) edits.applyCanvasPositions(changed, action === 'horizontal' || action === 'vertical' ? 'Distributed selection' : 'Aligned selection');
        onError(null);
    }

    function setLocked(keys: string[], locked: boolean) {
        if (!can.updateFloor || !keys.length) return;
        const has = new Set(keys);
        const tableIds = keys.flatMap((key) => key.startsWith('table:') ? [key.slice(6)] : []);
        const changes: UpdateFloorMapInput = {};

        if (tableIds.length) changes.lockedTableIds = [...lockedTables.filter((id) => !tableIds.includes(id)), ...(locked ? tableIds : [])];

        if (structures.some(({id}) => has.has('structure:' + id))) {
            changes.structureElements = structures.map((item) => has.has('structure:' + item.id) ? {...item, locked} : item);
        }

        if (decor.some(({id}) => has.has('decor:' + id))) {
            changes.decorElements = decor.map((item) => has.has('decor:' + item.id) ? {...item, locked} : item);
        }
        edits.applyEdit({floor: changes}, `${locked ? 'Locked' : 'Unlocked'} ${count(keys.length)}`);
    }

    function group() {
        if (!can.updateFloor || selected.length < 2) return;
        edits.applyEdit({floor: {objectGroups: joinGroup(groups, selected.map(({key}) => key), crypto.randomUUID())}}, 'Grouped ' + count(selected.length));
    }

    function ungroup() {
        const next = dissolveGroups(groups, selection);

        if (can.updateFloor && next.length !== groups.length) edits.applyEdit({floor: {objectGroups: next}}, 'Ungrouped elements');
    }

    function remove(keys: CanvasKey[] = selection) {
        const removing = keys.filter((key) => !isLocked(key) && (key.startsWith('table:') ? can.deleteTable : can.updateFloor));

        if (!removing.length) return;
        const gone = new Set<string>(removing);
        const goneTables = removing.flatMap((key) => key.startsWith('table:') ? [key.slice(6)] : []);
        const goneStructures = structures.filter(({id}) => gone.has('structure:' + id));
        const changes: UpdateFloorMapInput = {};

        if (goneStructures.length) {
            changes.structureElements = goneStructures.reduce((items, {id}) => detachOpenings(items, id),
                structures.filter(({id}) => !gone.has('structure:' + id)));
        }

        if (decor.some(({id, zone}) => gone.has('decor:' + id) || zone?.tableIds.some((tableId) => goneTables.includes(tableId)))) {
            changes.decorElements = decor.filter(({id}) => !gone.has('decor:' + id)).map((item) => item.zone
                ? {...item, zone: {...item.zone, tableIds: item.zone.tableIds.filter((id) => !goneTables.includes(id))}} : item);
        }

        if (groups.some((item) => item.keys.some((key) => gone.has(key)))) changes.objectGroups = leaveGroups(groups, removing);
        edits.applyEdit({removes: goneTables, floor: can.updateFloor ? changes : undefined},
            removing.length === 1 && goneTables.length ? 'Deleted table' : 'Deleted ' + count(removing.length));
        onSelect([]);
    }

    function insert(clip: CanvasClip, attempt: number, verb: string) {
        const allowed = clipObjects([
            ...(can.createTable ? clip.tables.map(({id}) => `table:${id}` as const) : []),
            ...(can.updateFloor ? [...clip.structures.map(({id}) => `structure:${id}` as const), ...clip.decor.map(({id}) => `decor:${id}` as const)] : []),
        ], clip);
        const size = clipSize(allowed);

        if (!size) {
            onError('You do not have permission to add these elements.');

            return false;
        }

        if ((edits.tables?.length ?? 0) + allowed.tables.length > MAX_TABLES || structures.length + allowed.structures.length > MAX_STRUCTURES ||
            decor.length + allowed.decor.length > MAX_DECOR) {
            onError('This floor plan cannot hold that many more elements.');

            return false;
        }
        const offset = copyOffset(allowed, solidObjects(tables, structures, decor).map(({box}) => box), {step, attempt, roomWidth, roomHeight});

        if (!offset) {
            onError('These elements are too large for this floor.');

            return false;
        }
        const copy = cloneObjects(allowed, {...offset, structures, nextLabel});
        const areas = new Set(copy.decor.filter(({type}) => isAreaType(type)).map(({id}) => 'decor:' + id));

        onError(null);
        edits.applyEdit({creates: copy.creates, floor: can.updateFloor ? {
            ...(copy.structures.length ? {structureElements: [...structures, ...copy.structures]} : {}),
            ...(copy.decor.length ? {decorElements: [...decor, ...copy.decor]} : {}),
            ...(copy.groups.length ? {objectGroups: [...groups, ...copy.groups]} : {}),
            // A zone that is not listed stays behind the objects inside it.
            objectOrder: [...order, ...copy.order.filter((key) => !areas.has(key))],
        } : undefined}, `${verb} ${count(size)}`);
        onSelect(copy.keys);

        return true;
    }

    function copy() {
        const clip = clipObjects(selection, source);

        if (clipSize(clip)) clipboard.current = {clip, level, pasted: 0};
    }

    function paste() {
        const content = clipboard.current;

        // Copies on the same floor start one step away from the original instead of on top of it.
        if (content && insert(content.clip, content.pasted + (content.level === level ? 1 : 0), 'Pasted')) content.pasted++;
    }

    function reorder(end: 'front' | 'back') {
        if (can.updateFloor && selection.length) edits.applyEdit({floor: {objectOrder: moveToEnd(order, selection, end)}}, 'Reordered elements');
    }

    return {
        selected, isLocked, movingWith, nudge, arrange, setLocked, group, ungroup, remove, copy, paste, reorder,
        moveFrom: (objects: CanvasObject[], key: CanvasKey, x: number, y: number) => {
            const anchor = objects.find((item) => item.key === key);

            if (anchor) moveObjects(objects, x - anchor.x, y - anchor.y, 'Moved selection');
        },
        duplicate: () => {insert(clipObjects(selection, source), 1, 'Duplicated');},
        moveLayer: (key: string, destination: number) => {
            if (can.updateFloor) edits.applyEdit({floor: {objectOrder: moveInStack(order, key, destination)}}, 'Reordered elements');
        },
        canGroup: can.updateFloor && selected.length > 1 &&
            !groups.some(({keys}) => keys.length === selected.length && selected.every(({key}) => keys.includes(key))),
        canUngroup: can.updateFloor && dissolveGroups(groups, selection).length !== groups.length,
    };
}

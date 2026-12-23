import type {CreateTableInput, DecorElement, ObjectGroup, StructureElement, Table} from '@/types/firestore';
import {isAreaType} from '@/utils/floorAreas';
import {canvasObjects, groupTranslation, type CanvasKey} from '@modules/floorEditor/utils/canvasTools';
import {boxesOverlap, unionBox, type GuideBox} from '@modules/floorEditor/utils/smartGuides';
import {attachToWall} from '@modules/floorEditor/utils/structureGeometry';
import {zoneData} from '@modules/floorEditor/utils/zoneGeometry';

/** Objects taken from a floor, ordered back to front. */
export interface CanvasClip {
    tables: Table[];
    structures: StructureElement[];
    decor: DecorElement[];
    groups: ObjectGroup[];
    order: string[];
}

/** Room for the seats of two neighbouring tables. */
const COPY_GAP = 28;
const SEARCH_STEPS = 50;

export function clipObjects(keys: CanvasKey[], source: CanvasClip): CanvasClip {
    const has = (key: string) => keys.includes(key as CanvasKey);

    return {
        tables: source.tables.filter(({id}) => has('table:' + id)),
        structures: source.structures.filter(({id}) => has('structure:' + id)),
        decor: source.decor.filter(({id}) => has('decor:' + id)),
        groups: source.groups.filter((group) => group.keys.every(has)),
        order: source.order.filter(has),
    };
}

export function clipSize({tables, structures, decor}: CanvasClip): number {
    return tables.length + structures.length + decor.length;
}

/**
 * Where to put a copy, relative to the original. Tables look for free space beside the original;
 * anything else is offset by one step per copy. Null when the copy does not fit on the floor.
 */
export function copyOffset(clip: CanvasClip, obstacles: GuideBox[], {step, attempt, roomWidth, roomHeight}: {
    step: number; attempt: number; roomWidth: number; roomHeight: number;
}): {dx: number; dy: number} | null {
    const objects = canvasObjects(clip.tables, clip.structures, clip.decor, true);

    if (!objects.length) return {dx: 0, dy: 0};
    const bounds = unionBox(objects);

    if (bounds.width > roomWidth || bounds.height > roomHeight) return null;
    const cascade = groupTranslation(objects, step * attempt, step * attempt, roomWidth, roomHeight);

    if (!clip.tables.length) return cascade;
    const free = (dx: number, dy: number, gap: number) => bounds.left + dx >= 0 && bounds.top + dy >= 0 &&
        bounds.left + bounds.width + dx <= roomWidth && bounds.top + bounds.height + dy <= roomHeight &&
        objects.every((item) => obstacles.every((other) => !boxesOverlap({...item, left: item.left + dx, top: item.top + dy},
            {left: other.left - gap, top: other.top - gap, width: other.width + gap * 2, height: other.height + gap * 2})));

    if (free(0, 0, 0)) return {dx: 0, dy: 0};
    const stride = (size: number) => Math.ceil((size + COPY_GAP) / step) * step;
    const right = stride(bounds.width);
    const down = stride(bounds.height);
    const beside = [[right, 0], [0, down], [-right, 0], [0, -down]].find(([dx, dy]) => free(dx, dy, COPY_GAP));

    if (beside) return {dx: beside[0], dy: beside[1]};
    // Then the nearest free spot anywhere in the room, in grid steps that keep the search small on a large floor.
    const spacing = Math.ceil(Math.max(roomWidth, roomHeight) / SEARCH_STEPS / step) * step;
    const offsets = Array.from({length: SEARCH_STEPS * 2 + 1}, (_, index) => (index - SEARCH_STEPS) * spacing);
    const places = offsets.flatMap((dx) => offsets.map((dy) => ({dx, dy})))
        .sort((a, b) => Math.hypot(a.dx, a.dy) - Math.hypot(b.dx, b.dy));
    // In a crowded room, standing close to something is still better than overlapping it.
    const nearest = places.find(({dx, dy}) => free(dx, dy, COPY_GAP)) ?? places.find(({dx, dy}) => free(dx, dy, 0));

    if (nearest) return nearest;

    return groupTranslation(objects, step * Math.max(1, attempt), step * Math.max(1, attempt), roomWidth, roomHeight);
}

/** Copies with fresh IDs. References between the copied objects are kept, all others are dropped. */
export function cloneObjects(clip: CanvasClip, {dx, dy, structures, nextLabel}: {
    dx: number; dy: number; structures: StructureElement[]; nextLabel: () => string;
}) {
    const keys = new Map<string, CanvasKey>([
        ...clip.tables.map(({id}) => ['table:' + id, `table:draft-${crypto.randomUUID()}`] as const),
        ...clip.structures.map(({id}) => ['structure:' + id, `structure:${crypto.randomUUID()}`] as const),
        ...clip.decor.map(({id}) => ['decor:' + id, `decor:${crypto.randomUUID()}`] as const),
    ]);
    const newId = (key: string) => keys.get(key)!.slice(key.indexOf(':') + 1);
    const topLayer = Math.max(0, ...structures.map(({layer}) => layer));

    const creates = clip.tables.map((table): {id: string; input: CreateTableInput} => ({
        id: newId('table:' + table.id),
        input: {venueId: table.venueId, floorMapId: table.floorMapId, label: nextLabel(), shape: table.shape, capacity: table.capacity,
            width: table.width, height: table.height, rotation: table.rotation,
            ...(table.diameter ? {diameter: table.diameter} : {}),
            positionX: (table.positionX ?? 0) + dx, positionY: (table.positionY ?? 0) + dy},
    }));
    const moved = clip.structures.map((item, index): StructureElement => {
        const {wallId, ...copy} = {...item, id: newId('structure:' + item.id), x: item.x + dx, y: item.y + dy,
            locked: false, layer: topLayer + index + 1};
        const wall = wallId && keys.has('structure:' + wallId) ? newId('structure:' + wallId) : undefined;

        return wall ? {...copy, wallId: wall} : copy;
    });

    return {
        creates,
        structures: moved.map((item) => item.wallId ? item : attachToWall(item, structures)),
        decor: clip.decor.map((item): DecorElement => ({...item, id: newId('decor:' + item.id), x: item.x + dx, y: item.y + dy, locked: false,
            ...(isAreaType(item.type) ? {zone: {...zoneData(item), tableIds: zoneData(item).tableIds
                .flatMap((id) => keys.has('table:' + id) ? [newId('table:' + id)] : [])}} : {})})),
        groups: clip.groups.map((group) => ({id: crypto.randomUUID(), keys: group.keys.map((key) => keys.get(key)!)})),
        order: clip.order.map((key) => keys.get(key)!),
        keys: [...keys.values()],
    };
}

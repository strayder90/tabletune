import {z} from 'zod';

import {DECOR_TYPES, type FloorMap, type FloorLevelLayout, type Table} from '@/types/firestore';
import {floorOrder, portableOrder} from '@/utils/floorOrder';
import {leaveGroups, remapTableKeys} from '@/utils/objectGroups';
import {isAreaType} from '@/utils/floorAreas';
import {downloadFile} from '@/utils/download';
import {MAX_DECOR, MAX_GRID_POINTS, MAX_TABLES, MIN_GRID_STEP} from '@modules/floorEditor/utils/gridUtils';
import {MAX_STRUCTURES} from '@modules/floorEditor/utils/structureGeometry';
import {RefusedError} from '@/services/errors';

export const FILE_FORMAT = 'tabletune-floor-plan';
/** Raise this when an older app could no longer read the file, and add an upgrade step to `readPlan`. */
export const FILE_VERSION = 2;
const UNREADABLE = 'floor/unreadable-file';
const MAX_FILE_BYTES = 1024 * 1024;

const dimension = z.number().int().min(1).max(100000);
const coordinate = z.number().min(-100000).max(100000).nullable();
const elementGeometry = {
    x: coordinate.unwrap(), y: coordinate.unwrap(),
    width: dimension, height: dimension,
    rotation: z.number().min(-360).max(360),
    locked: z.boolean(),
};
export const tableSchema = z.object({
    level: z.union([z.literal(1), z.literal(2)]).optional(),
    label: z.string().trim().min(1).max(100),
    shape: z.enum(['round', 'square', 'rectangle', 'vip_booth']),
    capacity: z.number().int().min(1).max(100),
    positionX: coordinate, positionY: coordinate,
    width: dimension.nullable(), height: dimension.nullable(), diameter: dimension.nullable().optional(),
    rotation: z.number().min(-360).max(360).nullable(),
}).strict();

export const structureSchema = z.object({
    id: z.string().min(1).max(100),
    type: z.enum(['wall', 'door', 'window', 'column', 'divider', 'stairs', 'entrance', 'exit']),
    ...elementGeometry,
    color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    layer: z.number().int().min(-10000).max(10000),
    wallId: z.string().min(1).max(100).optional(),
    hinge: z.enum(['left', 'right']).optional(),
    swing: z.enum(['up', 'down']).optional(),
}).strict();

export const decorSchema = z.object({
    id: z.string().min(1).max(100), type: z.enum(DECOR_TYPES),
    name: z.string().trim().min(1).max(80).optional(),
    style: z.object({
        fill: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
        stroke: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
        strokeWidth: z.number().min(0).max(30).optional(),
        opacity: z.number().min(0).max(1).optional(),
        cornerRadius: z.number().min(0).max(1000).optional(),
        fontSize: z.number().min(6).max(300).optional(),
        fontWeight: z.union([z.literal(400), z.literal(500), z.literal(600), z.literal(700)]).optional(),
        textAlign: z.enum(['left', 'center', 'right']).optional(),
    }).strict().optional(),
    points: z.array(z.number().min(0).max(100)).min(6).max(24).refine((points) => points.length % 2 === 0).optional(),
    zone: z.object({tableIds: z.array(z.string().min(1).max(100)).max(200),
        color: z.string().regex(/^#[0-9a-fA-F]{6}$/), visible: z.boolean(),
        labelPosition: z.enum(['top-left', 'top-center', 'top-right', 'center']).optional(),
        boundsMode: z.literal('drawn').optional()}).strict().optional(),
    ...elementGeometry,
}).strict();

const floorSchema = z.object({
    name: z.string().trim().min(1).max(100),
    canvasWidth: dimension, canvasHeight: dimension, gridStep: dimension,
    backgroundColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
});

const layoutSchema = floorSchema.omit({name: true}).extend({
    structureElements: z.array(structureSchema).max(MAX_STRUCTURES),
    decorElements: z.array(decorSchema).max(MAX_DECOR).optional(),
    objectOrder: z.array(z.string().max(110)).max(800).optional(),
    objectGroups: z.array(z.object({id: z.string().min(1).max(100),
        keys: z.array(z.string().max(110)).min(2).max(800)}).strict()).max(400).optional(),
    lockedTableIds: z.array(z.string().max(110)).max(200).optional(),
}).strict();

const headerSchema = z.object({format: z.literal(FILE_FORMAT), version: z.number().int().min(1)});

const planSchema = z.object({
    format: z.literal(FILE_FORMAT),
    version: z.literal(FILE_VERSION),
    floor: layoutSchema.extend({name: floorSchema.shape.name, secondLevel: layoutSchema.optional()}),
    tables: z.array(tableSchema).max(MAX_TABLES),
}).strict();

const legacyPlanSchema = z.object({
    format: z.literal(FILE_FORMAT),
    version: z.literal(1),
    floor: floorSchema.strict(),
    tables: z.array(tableSchema).max(MAX_TABLES),
}).strict();

export type FloorPlanFile = z.infer<typeof planSchema>;

/** Reads any supported version and upgrades it to the current one. */
function readPlan(json: unknown): FloorPlanFile {
    const header = headerSchema.safeParse(json);

    if (!header.success) throw new RefusedError(UNREADABLE, 'This file is not a TableTune floor plan.');
    const {version} = header.data;

    if (version > FILE_VERSION) {
        throw new RefusedError(UNREADABLE, `This floor plan was made with a newer version of TableTune (file version ${version}). Update the app and try again.`);
    }

    if (version === 1) {
        const {floor, tables} = readWith(legacyPlanSchema, json);

        return {format: FILE_FORMAT, version: FILE_VERSION, floor: {...floor, structureElements: []}, tables};
    }

    return readWith(planSchema, json);
}

function readWith<T>(schema: z.ZodType<T>, json: unknown): T {
    const result = schema.safeParse(json);

    if (result.success) return result.data;
    const {path, message} = result.error.issues[0];

    throw new RefusedError(UNREADABLE, `This floor plan file is damaged or was edited. Problem ${path.length ? 'at ' + path.join(' › ') : 'in the file'}: ${message}`);
}

export async function readFloorPlanFile(file: File): Promise<FloorPlanFile> {
    if (file.size > MAX_FILE_BYTES) throw new RefusedError(UNREADABLE, 'The floor plan file must be smaller than 1 MB.');

    return parseFloorPlanFile(await file.text());
}

export function parseFloorPlanFile(text: string): FloorPlanFile {
    let json: unknown;

    try {
        json = JSON.parse(text);
    } catch {
        throw new RefusedError(UNREADABLE, 'The selected file is not valid JSON.');
    }

    const plan = readPlan(json);
    const labels = new Set<string>();

    for (const table of plan.tables) {
        const label = table.label.toLowerCase();

        if (labels.has(label)) throw new RefusedError(UNREADABLE, 'Table labels must be unique.');
        labels.add(label);

        if ((table.positionX === null) !== (table.positionY === null)) throw new RefusedError(UNREADABLE, 'Table positions must include both coordinates.');
    }

    if (!plan.floor.secondLevel && plan.tables.some(({level}) => level === 2)) {
        throw new RefusedError(UNREADABLE, 'A table references a missing second floor.');
    }
    validateLayout(plan.floor, plan.tables, 1);

    if (plan.floor.secondLevel) validateLayout(plan.floor.secondLevel, plan.tables, 2);

    return plan;
}

function validateLayout(layout: z.infer<typeof layoutSchema>, tables: FloorPlanFile['tables'], level: 1 | 2) {
    const step = Math.max(MIN_GRID_STEP, layout.gridStep);
    const points = Math.ceil(layout.canvasWidth / step) * Math.ceil(layout.canvasHeight / step);

    if (points > MAX_GRID_POINTS) throw new RefusedError(UNREADABLE, 'The floor grid is too dense. Increase the grid step or reduce the floor size.');

    const ids = new Set<string>();

    for (const element of layout.structureElements) {
        if (ids.has(element.id)) throw new RefusedError(UNREADABLE, 'Floor structure IDs must be unique.');
        ids.add(element.id);
    }

    const decorIds = new Set<string>();
    const assignedTables = new Set<string>();
    const indexes = new Set(tables.flatMap((table, i) => (table.level ?? 1) === level ? [String(i)] : []));

    for (const element of layout.decorElements ?? []) {
        if (decorIds.has(element.id)) throw new RefusedError(UNREADABLE, 'Floor furniture IDs must be unique.');
        decorIds.add(element.id);

        if (element.zone && !isAreaType(element.type)) throw new RefusedError(UNREADABLE, 'Only zones can contain tables.');

        for (const id of element.zone?.tableIds ?? []) {
            if (!id.startsWith('table:') || !indexes.has(id.slice(6))) {
                throw new RefusedError(UNREADABLE, 'A zone references a missing table.');
            }

            if (assignedTables.has(id)) throw new RefusedError(UNREADABLE, 'A table cannot belong to multiple zones.');
            assignedTables.add(id);
        }
    }

    for (const element of layout.structureElements) {
        if (element.wallId && (!ids.has(element.wallId) || !layout.structureElements.some((wall) =>
            wall.id === element.wallId && wall.type === 'wall'))) {
            throw new RefusedError(UNREADABLE, 'A door or window references a missing wall.');
        }
    }

    const {objectOrder, structureElements} = layout;
    const objects = new Set(floorOrder(structureElements, indexes, [], layout.decorElements));
    const grouped = (layout.objectGroups ?? []).flatMap(({keys}) => keys);

    if (grouped.some((key) => !objects.has(key))) throw new RefusedError(UNREADABLE, 'A group references a missing object.');

    if (new Set(grouped).size !== grouped.length) throw new RefusedError(UNREADABLE, 'An object cannot belong to multiple groups.');

    if (layout.lockedTableIds?.some((key) => !key.startsWith('table:') || !indexes.has(key.slice(6)))) {
        throw new RefusedError(UNREADABLE, 'A lock references a missing table.');
    }

    if (objectOrder) {
        const valid = floorOrder(structureElements, indexes, objectOrder, layout.decorElements);

        if (valid.length !== objectOrder.length || valid.some((key, i) => key !== objectOrder[i])) {
            throw new RefusedError(UNREADABLE, 'The layer order must reference each floor object exactly once.');
        }
    }
}

export function serializeFloorPlan(floor: FloorMap, tables: Table[]): FloorPlanFile {
    const layout = (map: FloorLevelLayout, level: 1 | 2) => {
        const indexes = new Map(tables.flatMap((table, index) => (table.level ?? 1) === level ? [[table.id, 'table:' + index] as const] : []));
        const decor = map.decorElements?.map((element) => element.zone ? {...element, zone: {...element.zone,
            tableIds: element.zone.tableIds.flatMap((id) => indexes.has(id) ? [indexes.get(id)!] : [])}} : element);

        const order = floorOrder(map.structureElements ?? [], indexes.keys(), [], map.decorElements);
        const stale = (map.objectGroups ?? []).flatMap(({keys}) => keys).filter((key) => !order.includes(key));
        const groups = remapTableKeys(leaveGroups(map.objectGroups, stale), (id) => indexes.get(id)!.slice(6));
        const locked = (map.lockedTableIds ?? []).flatMap((id) => indexes.has(id) ? [indexes.get(id)!] : []);

        return {canvasWidth: map.canvasWidth ?? 900, canvasHeight: map.canvasHeight ?? 1305,
            gridStep: map.gridStep ?? 20, backgroundColor: map.backgroundColor || '#333333',
            structureElements: map.structureElements ?? [],
            ...(decor?.length ? {decorElements: decor} : {}),
            ...(groups.length ? {objectGroups: groups} : {}),
            ...(locked.length ? {lockedTableIds: locked} : {}),
            ...portableOrder(map.structureElements ?? [], tables, map.objectOrder, map.decorElements, level)};
    };

    return {
        format: FILE_FORMAT, version: FILE_VERSION,
        floor: {name: floor.name || 'Floor plan', ...layout(floor, 1),
            ...(floor.secondLevel ? {secondLevel: layout(floor.secondLevel, 2)} : {})},
        tables: tables.map(({label, shape, capacity, positionX, positionY, width, height, rotation, diameter, level}) =>
            ({...(level === 2 ? {level} : {}), label, shape, capacity, positionX: positionX ?? null, positionY: positionY ?? null,
                width: width ?? null, height: height ?? null, rotation: rotation ?? null, diameter: diameter ?? null})),
    };
}

export function downloadFloorPlan(floor: FloorMap, tables: Table[]): void {
    // An export that could not be imported again would be useless, so it goes through the same checks.
    const content = parseFloorPlanFile(JSON.stringify(serializeFloorPlan(floor, tables)));

    downloadFile(new Blob([JSON.stringify(content)], {type: 'application/json'}), content.floor.name, 'json');
}

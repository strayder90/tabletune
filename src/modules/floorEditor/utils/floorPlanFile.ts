import {z} from 'zod';

import {DECOR_TYPES, type CreateTableInput, type FloorMap, type Table} from '@/types/firestore';
import {floorOrder, portableOrder} from '@/utils/floorOrder';
import {isAreaType} from '@/utils/floorAreas';
import {MAX_GRID_POINTS, MIN_GRID_STEP} from '@modules/floorEditor/utils/gridUtils';

const dimension = z.number().finite().int().min(1).max(100000);
const coordinate = z.number().finite().min(-100000).max(100000).nullable();
const elementGeometry = {
    x: coordinate.unwrap(), y: coordinate.unwrap(),
    width: dimension, height: dimension,
    rotation: z.number().finite().min(-360).max(360),
    locked: z.boolean(),
};
export const tableSchema = z.object({
    label: z.string().trim().min(1).max(100),
    shape: z.enum(['round', 'square', 'rectangle', 'vip_booth']),
    capacity: z.number().int().min(1).max(100),
    positionX: coordinate, positionY: coordinate,
    width: dimension.nullable(), height: dimension.nullable(), diameter: dimension.nullable().optional(),
    rotation: z.number().finite().min(-360).max(360).nullable(),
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
        strokeWidth: z.number().finite().min(0).max(30).optional(),
        opacity: z.number().finite().min(0).max(1).optional(),
        cornerRadius: z.number().finite().min(0).max(1000).optional(),
        fontSize: z.number().finite().min(6).max(300).optional(),
        fontWeight: z.union([z.literal(400), z.literal(500), z.literal(600), z.literal(700)]).optional(),
        textAlign: z.enum(['left', 'center', 'right']).optional(),
    }).strict().optional(),
    points: z.array(z.number().finite().min(0).max(100)).min(6).max(24).refine((points) => points.length % 2 === 0).optional(),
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

const planSchema = z.object({
    format: z.literal('tabletune-floor-plan'),
    version: z.literal(2),
    floor: floorSchema.extend({structureElements: z.array(structureSchema).max(300),
        decorElements: z.array(decorSchema).max(300).optional(),
        objectOrder: z.array(z.string().max(110)).max(800).optional()}).strict(),
    tables: z.array(tableSchema).max(200),
}).strict();

const legacyPlanSchema = z.object({
    format: z.literal('tabletune-floor-plan'),
    version: z.literal(1),
    floor: floorSchema.strict(),
    tables: z.array(tableSchema).max(200),
}).strict();

export type FloorPlanFile = z.infer<typeof planSchema>;

export function parseFloorPlanFile(text: string): FloorPlanFile {
    let json: unknown;

    try {
        json = JSON.parse(text);
    } catch {
        throw new Error('The selected file is not valid JSON.');
    }

    const parsed = planSchema.safeParse(json);
    const legacy = parsed.success ? null : legacyPlanSchema.safeParse(json);

    if (!parsed.success && !legacy?.success) throw new Error('This file is not a valid TableTune floor plan.');

    let plan: FloorPlanFile;

    if (parsed.success) plan = parsed.data;
    else if (legacy?.success) plan = {format: legacy.data.format, version: 2,
        floor: {...legacy.data.floor, structureElements: []}, tables: legacy.data.tables};
    else throw new Error('This file is not a valid TableTune floor plan.');

    const step = Math.max(MIN_GRID_STEP, plan.floor.gridStep);
    const points = Math.ceil(plan.floor.canvasWidth / step) * Math.ceil(plan.floor.canvasHeight / step);

    if (points > MAX_GRID_POINTS) throw new Error('The floor grid is too dense. Increase the grid step or reduce the floor size.');

    const labels = new Set<string>();

    for (const table of plan.tables) {
        const label = table.label.toLowerCase();

        if (labels.has(label)) throw new Error('Table labels must be unique.');
        labels.add(label);

        if ((table.positionX === null) !== (table.positionY === null)) throw new Error('Table positions must include both coordinates.');
    }

    const ids = new Set<string>();

    for (const element of plan.floor.structureElements) {
        if (ids.has(element.id)) throw new Error('Floor structure IDs must be unique.');
        ids.add(element.id);
    }

    const decorIds = new Set<string>();
    const assignedTables = new Set<string>();

    for (const element of plan.floor.decorElements ?? []) {
        if (decorIds.has(element.id)) throw new Error('Floor furniture IDs must be unique.');
        decorIds.add(element.id);

        if (element.zone && !isAreaType(element.type)) throw new Error('Only zones can contain tables.');

        for (const id of element.zone?.tableIds ?? []) {
            if (!/^table:(0|[1-9]\d*)$/.test(id) || Number(id.slice(6)) >= plan.tables.length) {
                throw new Error('A zone references a missing table.');
            }

            if (assignedTables.has(id)) throw new Error('A table cannot belong to multiple zones.');
            assignedTables.add(id);
        }
    }

    for (const element of plan.floor.structureElements) {
        if (element.wallId && (!ids.has(element.wallId) || !plan.floor.structureElements.some((wall) =>
            wall.id === element.wallId && wall.type === 'wall'))) {
            throw new Error('A door or window references a missing wall.');
        }
    }

    const {objectOrder, structureElements} = plan.floor;

    if (objectOrder) {
        const valid = floorOrder(structureElements, plan.tables.map((_, i) => String(i)), objectOrder, plan.floor.decorElements);

        if (valid.length !== objectOrder.length || valid.some((key, i) => key !== objectOrder[i])) {
            throw new Error('The layer order must reference each floor object exactly once.');
        }
    }

    return plan;
}

export function serializeFloorPlan(floor: FloorMap, tables: Table[]): FloorPlanFile {
    const tableIndexes = new Map(tables.map(({id}, index) => [id, 'table:' + index]));
    const decor = floor.decorElements?.map((element) => element.zone ? {...element, zone: {...element.zone,
        tableIds: element.zone.tableIds.flatMap((id) => tableIndexes.has(id) ? [tableIndexes.get(id)!] : [])}} : element);

    return {
        format: 'tabletune-floor-plan', version: 2,
        floor: {name: floor.name || 'Floor plan', canvasWidth: floor.canvasWidth ?? 900, canvasHeight: floor.canvasHeight ?? 1305,
            gridStep: floor.gridStep ?? 20, backgroundColor: floor.backgroundColor || '#333333',
            structureElements: floor.structureElements ?? [],
            ...(decor?.length ? {decorElements: decor} : {}),
            ...portableOrder(floor.structureElements ?? [], tables, floor.objectOrder, floor.decorElements)},
        tables: tables.map(({label, shape, capacity, positionX, positionY, width, height, rotation, diameter}) =>
            ({label, shape, capacity, positionX: positionX ?? null, positionY: positionY ?? null,
                width: width ?? null, height: height ?? null, rotation: rotation ?? null, diameter: diameter ?? null})),
    };
}

export function downloadFloorPlan(floor: FloorMap, tables: Table[]): void {
    const content = parseFloorPlanFile(JSON.stringify(serializeFloorPlan(floor, tables)));
    const blob = new Blob([JSON.stringify(content, null, 2)], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.download = `${content.floor.name.replace(/[^a-zA-Z0-9_-]+/g, '-') || 'floor-plan'}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
}

export type ImportedTable = Omit<CreateTableInput, 'venueId' | 'floorMapId'>;

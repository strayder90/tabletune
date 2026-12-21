import {z} from 'zod';

import type {CreateTableInput, FloorMap, Table} from '@/types/firestore';
import {MAX_GRID_POINTS, MIN_GRID_STEP} from '@modules/floorEditor/utils/gridUtils';

const dimension = z.number().finite().int().min(1).max(100000);
const coordinate = z.number().finite().min(-100000).max(100000).nullable();
const tableSchema = z.object({
    label: z.string().trim().min(1).max(100),
    shape: z.enum(['round', 'square', 'rectangle', 'vip_booth']),
    capacity: z.number().int().min(1).max(100),
    positionX: coordinate, positionY: coordinate,
    width: dimension.nullable(), height: dimension.nullable(), diameter: dimension.nullable().optional(),
    rotation: z.number().finite().min(-360).max(360).nullable(),
}).strict();

const planSchema = z.object({
    format: z.literal('tabletune-floor-plan'),
    version: z.literal(1),
    floor: z.object({
        name: z.string().trim().min(1).max(100),
        canvasWidth: dimension, canvasHeight: dimension, gridStep: dimension,
        backgroundColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    }).strict(),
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

    if (!parsed.success) throw new Error('This file is not a valid TableTune floor plan.');

    const step = Math.max(MIN_GRID_STEP, parsed.data.floor.gridStep);
    const points = Math.ceil(parsed.data.floor.canvasWidth / step) * Math.ceil(parsed.data.floor.canvasHeight / step);

    if (points > MAX_GRID_POINTS) throw new Error('The floor grid is too dense. Increase the grid step or reduce the floor size.');

    const labels = new Set<string>();

    for (const table of parsed.data.tables) {
        const label = table.label.toLowerCase();

        if (labels.has(label)) throw new Error('Table labels must be unique.');
        labels.add(label);

        if ((table.positionX === null) !== (table.positionY === null)) throw new Error('Table positions must include both coordinates.');
    }

    return parsed.data;
}

export function serializeFloorPlan(floor: FloorMap, tables: Table[]): FloorPlanFile {
    return {
        format: 'tabletune-floor-plan', version: 1,
        floor: {name: floor.name || 'Floor plan', canvasWidth: floor.canvasWidth ?? 900, canvasHeight: floor.canvasHeight ?? 1305,
            gridStep: floor.gridStep ?? 20, backgroundColor: floor.backgroundColor || '#333333'},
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

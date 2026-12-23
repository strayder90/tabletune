import {z} from 'zod';

import type {Table} from '@/types/firestore';
import {isAreaType} from '@/utils/floorAreas';
import {decorSchema, structureSchema, tableSchema} from '@modules/floorEditor/utils/floorPlanFile';

const layoutSchema = z.object({
    canvasWidth: z.number().positive(), canvasHeight: z.number().positive(), gridStep: z.number().positive(),
    backgroundColor: z.string().regex(/^#[0-9a-f]{6}$/i),
    structureElements: z.array(structureSchema).default([]),
    decorElements: z.array(decorSchema).default([]),
    objectOrder: z.array(z.string()).optional(),
});

const snapshotSchema = layoutSchema.extend({
    secondLevel: layoutSchema.optional(),
    tables: z.array(tableSchema.extend({id: z.string().min(1)})),
});

/** Older snapshots have no source table IDs and continue through the legacy floor resolution. */
export function readEventZoneSnapshot(json: string | undefined, venueId: string, floorMapId: string | null | undefined) {
    if (!json) return null;
    let data: unknown;

    try { data = JSON.parse(json); } catch { return null; }
    const parsed = snapshotSchema.safeParse(data);

    if (!parsed.success || (!parsed.data.secondLevel && !parsed.data.decorElements.some(({type}) => isAreaType(type)))) return null;
    const snapshot = parsed.data;
    const ids = snapshot.tables.map(({id}) => id);

    if (new Set(ids).size !== ids.length) return null;
    const tables: Table[] = snapshot.tables.map((table) => ({...table, venueId, floorMapId: floorMapId ?? null,
        createdAt: '', updatedAt: ''}));
    const restoreOrder = (order?: string[]) => order?.map((key) => key.startsWith('table:') && /^table:\d+$/.test(key)
        ? 'table:' + ids[Number(key.slice(6))] : key);

    return {...snapshot, tables, objectOrder: restoreOrder(snapshot.objectOrder),
        secondLevel: snapshot.secondLevel && {...snapshot.secondLevel, objectOrder: restoreOrder(snapshot.secondLevel.objectOrder)}};
}

import {collection, doc, serverTimestamp, writeBatch} from 'firebase/firestore';

import {db} from '@/firebase/firebase';
import {FirestoreServiceError, mapToFirestoreServiceError, RefusedError} from '@/services/errors';
import {confirmWrite} from '@/services/timedReads';
import {getFloorMap} from '@/services/floorMaps';
import {getTablesByFloorMap} from '@/services/tables';
import {onBothLevels, remapLayoutTables, withFreshIds} from '@/utils/floorLayout';
import type {CreateFloorMapInput, CreateTableInput, FloorLevelLayout, FloorMap, Table, UpdateFloorMapInput, UpdateTableInput} from '@/types/firestore';

/** What a floor draft changed. New tables carry a temporary ID, which the floor may refer to. */
export interface FloorPlanChanges {
    floor?: UpdateFloorMapInput;
    creates: {id: string; input: CreateTableInput}[];
    updates: {id: string; changes: UpdateTableInput}[];
    removes: string[];
}

type TableLayout = Omit<CreateTableInput, 'venueId' | 'floorMapId'>;

const MAX_TABLES = 200;
const LAYOUT_FIELDS = ['canvasWidth', 'canvasHeight', 'gridStep', 'backgroundColor', 'structureElements', 'decorElements',
    'objectOrder', 'objectGroups', 'lockedTableIds'] as const satisfies readonly (keyof FloorLevelLayout)[];
/** Firestore's limit for one commit. */
const MAX_BATCH_WRITES = 500;
/** A document can hold 1 MiB. The margin covers field names and types that JSON does not count. */
const MAX_LAYOUT_BYTES = 900_000;

function assertLayoutSize(floor: object): void {
    if (new TextEncoder().encode(JSON.stringify(floor)).length > MAX_LAYOUT_BYTES) {
        throw new RefusedError('floor-too-large', 'This floor plan is too large to save. Remove some objects and try again.');
    }
}

/**
 * The ids of new tables whose save has not been confirmed. It may have arrived all the same: saving again then writes the same tables
 * instead of a second set.
 */
const storedIds = new Map<string, string>();

function storedIdOf(draftId: string): string {
    const id = storedIds.get(draftId) ?? doc(collection(db, 'tables')).id;

    storedIds.set(draftId, id);

    return id;
}

/**
 * Writes a whole draft in one commit, so a floor is never saved half way.
 *
 * Returns the stored ID of every new table by its temporary ID.
 */
export async function saveFloorPlan(floorMapId: string, {floor, creates, updates, removes}: FloorPlanChanges): Promise<Map<string, string>> {
    if (creates.length + updates.length + removes.length + 1 > MAX_BATCH_WRITES) {
        throw new RefusedError('too-many-changes', 'Too many tables changed at once. Undo some changes and save in smaller steps.');
    }

    const batch = writeBatch(db);
    const refs = new Map(creates.map(({id}) => [id, doc(db, 'tables', storedIdOf(id))]));
    const ids = new Map([...refs].map(([id, ref]) => [id, ref.id]));

    for (const {id, input} of creates) {
        batch.set(refs.get(id)!, {...input, createdAt: serverTimestamp(), updatedAt: serverTimestamp()});
    }

    for (const {id, changes} of updates) batch.update(doc(db, 'tables', id), {...changes, updatedAt: serverTimestamp()});

    for (const id of removes) batch.delete(doc(db, 'tables', id));

    if (floor) {
        const removed = new Set(removes);
        const next = onBothLevels(floor, (layout) => remapLayoutTables(layout, (id) => removed.has(id) ? undefined : ids.get(id) ?? id));

        assertLayoutSize(next);
        batch.update(doc(db, 'floorMaps', floorMapId), {...next, updatedAt: serverTimestamp()});
    }

    try {
        await confirmWrite(batch.commit());
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, 'Nothing was saved');
    }

    for (const {id} of creates) storedIds.delete(id);

    return ids;
}

/** Creates an inactive floor and its tables with fresh IDs in one commit. `keyOf` is how the layout refers to a table. */
async function createFloorPlan<T extends TableLayout>(floor: CreateFloorMapInput, tables: T[],
    keyOf: (_table: T, _index: number) => string, context: string): Promise<string> {
    if (tables.length > MAX_TABLES) throw new RefusedError('too-many-tables', `A floor plan can contain at most ${MAX_TABLES} tables.`);

    const floorRef = doc(collection(db, 'floorMaps'));
    const refs = tables.map(() => doc(collection(db, 'tables')));
    const ids = new Map(tables.map((table, index) => [keyOf(table, index), refs[index].id]));
    const layout = onBothLevels(floor, (level) => withFreshIds(remapLayoutTables(level, (id) => ids.get(id.replace('table:', '')))));
    const batch = writeBatch(db);

    assertLayoutSize(layout);
    batch.set(floorRef, {...layout, activeMap: false, createdAt: serverTimestamp(), updatedAt: serverTimestamp()});

    for (const [index, table] of tables.entries()) {
        batch.set(refs[index], {...tableLayout(table), venueId: floor.venueId, floorMapId: floorRef.id,
            createdAt: serverTimestamp(), updatedAt: serverTimestamp()});
    }

    try {
        await confirmWrite(batch.commit());
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, context);
    }

    return floorRef.id;
}

/** Only layout is copied. Anything else a table document might hold stays behind. */
function tableLayout({level, label, shape, capacity, positionX, positionY, width, height, rotation, diameter}: TableLayout) {
    return {...(level === 2 ? {level} : {}), label, shape, capacity, positionX: positionX ?? null, positionY: positionY ?? null,
        width: width ?? null, height: height ?? null, rotation: rotation ?? null, diameter: diameter ?? null};
}

function floorLayout(floor: FloorLevelLayout): FloorLevelLayout {
    return Object.fromEntries(LAYOUT_FIELDS.flatMap((field) => floor[field] === undefined ? [] : [[field, floor[field]]])) as unknown as FloorLevelLayout;
}

/** Creates an inactive copy of an imported plan, whose layout refers to tables by index. */
export function importFloorPlan(floor: CreateFloorMapInput, tables: TableLayout[]): Promise<string> {
    return createFloorPlan(floor, tables, (_table, index) => String(index), 'Failed to import floor plan');
}

/** Copies a floor map with both floors and all tables. The copy is inactive and has no reservations. */
export async function duplicateFloorMap(mapId: string, name: string, createdBy?: string): Promise<string> {
    const source: FloorMap | null = await getFloorMap(mapId);

    if (!source) throw new FirestoreServiceError('not-found', 'This floor map no longer exists.');
    const tables: Table[] = await getTablesByFloorMap(source.venueId, mapId);

    return createFloorPlan({name, venueId: source.venueId, organizationId: source.organizationId, ...(createdBy ? {createdBy} : {}), ...floorLayout(source),
        ...(source.secondLevel ? {secondLevel: floorLayout(source.secondLevel)} : {})},
    tables, ({id}) => id, 'Failed to duplicate floor map');
}

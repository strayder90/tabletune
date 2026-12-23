import {collection, doc, runTransaction, serverTimestamp, Timestamp, writeBatch} from 'firebase/firestore';

import {db} from '@/firebase/firebase';
import {mapToFirestoreServiceError} from '@/services/errors';
import type {CreateFloorMapInput, CreateTableInput, Table} from '@/types/firestore';

export async function restoreFloorTable(table: Table): Promise<void> {
    const ref = doc(db, 'tables', table.id);
    const created = new Date(table.createdAt);

    try {
        await runTransaction(db, async (transaction) => {
            const existing = await transaction.get(ref);

            if (existing.exists()) throw new Error('A table with this ID already exists.');
            transaction.set(ref, {
                venueId: table.venueId, floorMapId: table.floorMapId, label: table.label,
                capacity: table.capacity, shape: table.shape, positionX: table.positionX ?? null,
                positionY: table.positionY ?? null, width: table.width ?? null, height: table.height ?? null,
                rotation: table.rotation ?? null, diameter: table.diameter ?? null,
                createdAt: Number.isNaN(created.getTime()) ? serverTimestamp() : Timestamp.fromDate(created),
                updatedAt: serverTimestamp(),
            });
        });
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, 'Failed to restore table');
    }
}

/** Creates an inactive copy with fresh IDs in one commit. No reservations are copied. */
export async function importFloorPlan(floor: CreateFloorMapInput, tables: Omit<CreateTableInput, 'venueId' | 'floorMapId'>[]): Promise<string> {
    if (tables.length > 200) throw new Error('A floor plan can contain at most 200 tables.');

    const floorRef = doc(collection(db, 'floorMaps'));
    const batch = writeBatch(db);

    const refs = tables.map(() => doc(collection(db, 'tables')));
    const order = floor.objectOrder?.map((key) => key.startsWith('table:')
        ? 'table:' + refs[Number(key.slice('table:'.length))].id : key);
    const decor = floor.decorElements?.map((element) => element.zone ? {...element, zone: {...element.zone,
        tableIds: element.zone.tableIds.map((key) => refs[Number(key.slice(6))].id)}} : element);

    batch.set(floorRef, {...floor, ...(decor ? {decorElements: decor} : {}), ...(order ? {objectOrder: order} : {}), activeMap: false,
        createdAt: serverTimestamp(), updatedAt: serverTimestamp()});

    for (const [i, table] of tables.entries()) {
        batch.set(refs[i], {...table, venueId: floor.venueId, floorMapId: floorRef.id,
            createdAt: serverTimestamp(), updatedAt: serverTimestamp()});
    }

    try {
        await batch.commit();
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, 'Failed to import floor plan');
    }

    return floorRef.id;
}

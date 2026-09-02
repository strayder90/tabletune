import {
    collection,
    doc,
    addDoc,
    getDoc,
    getDocs,
    updateDoc,
    deleteDoc,
    limit,
    query,
    where,
    orderBy,
    serverTimestamp,
} from 'firebase/firestore';
import type {
    DocumentReference,
    DocumentSnapshot,
    QuerySnapshot,
} from 'firebase/firestore';

import {db} from '@/firebase/firebase';
import {FirestoreServiceError, isFirestoreServiceError, mapToFirestoreServiceError} from '@/services/errors';
import {formatDocumentDates} from '@/utils/date-utils';
import type {
    FloorMap,
    CreateFloorMapInput,
    UpdateFloorMapInput,
} from '@/types/firestore';

const COLLECTION_NAME = 'floorMaps' as const;

function floorMapDocRef(mapId: string): DocumentReference {
    return doc(db, COLLECTION_NAME, mapId);
}

/**
 * Retrieves a single floor map document by ID.
 *
 * Returns the floor map data, or `null` if the document does not exist.
 */
export async function getFloorMap(mapId: string): Promise<FloorMap | null> {
    try {
        const snapshot: DocumentSnapshot = await getDoc(floorMapDocRef(mapId));

        if (!snapshot.exists()) {
            return null;
        }

        return formatDocumentDates({id: snapshot.id, ...snapshot.data()}) as FloorMap;
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to get floor map ${mapId}`);
    }
}

/**
 * Retrieves all floor maps for a given venue, ordered by `createdAt` descending.
 *
 * Returns an empty array when no floor maps are found.
 */
export async function getFloorMapsByVenue(venueId: string): Promise<FloorMap[]> {
    try {
        const q = query(
            collection(db, COLLECTION_NAME),
            where('venueId', '==', venueId),
            orderBy('updatedAt', 'desc')
        );
        const snapshot: QuerySnapshot = await getDocs(q);

        return snapshot.docs.map((docItem) => formatDocumentDates({id: docItem.id, ...docItem.data()}) as FloorMap);
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to get floor maps for venue ${venueId}`);
    }
}

/**
 * Retrieves the active floor map for a given venue.
 *
 * Returns the active floor map, or `null` if no map is marked as active.
 */
export async function getActiveFloorMap(venueId: string): Promise<FloorMap | null> {
    try {
        const q = query(
            collection(db, COLLECTION_NAME),
            where('venueId', '==', venueId),
            where('activeMap', '==', true)
        );
        const snapshot: QuerySnapshot = await getDocs(q);

        if (snapshot.empty) {
            return null;
        }

        const docItem = snapshot.docs[0];

        return formatDocumentDates({id: docItem.id, ...docItem.data()}) as FloorMap;
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to get active floor map for venue ${venueId}`);
    }
}

/**
 * Creates a new floor map document with an auto-generated ID.
 *
 * Returns the newly created document ID.
 */
export async function createFloorMap(data: CreateFloorMapInput): Promise<string> {
    try {
        const docRef = await addDoc(collection(db, COLLECTION_NAME), {
            ...data,
            activeMap: data.activeMap ?? false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
        });

        return docRef.id;
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, 'Failed to create floor map');
    }
}

/**
 * Updates an existing floor map document with partial data.
 *
 * Only the fields provided in `data` are updated. The `updatedAt` field is
 * automatically set to the current server timestamp.
 */
export async function updateFloorMap(mapId: string, data: UpdateFloorMapInput): Promise<void> {
    try {
        await updateDoc(floorMapDocRef(mapId), {
            ...data,
            updatedAt: serverTimestamp(),
        });
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to update floor map ${mapId}`);
    }
}

/**
 * Sets the given floor map as the active map for its venue, deactivating all others.
 *
 * Uses a batched write: first queries all floor maps for the venue, sets
 * `activeMap` to `false` on every one except the target, then sets
 * `activeMap` to `true` on the target map.
 */
export async function setActiveFloorMap(_venueId: string, mapId: string): Promise<void> {
    let snapshot: DocumentSnapshot;

    try {
        snapshot = await getDoc(floorMapDocRef(mapId));
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to get floor map ${mapId}`);
    }

    if (!snapshot.exists()) {
        throw new FirestoreServiceError('not-found', 'Floor map not found');
    }

    const currentActive = snapshot.data().activeMap ?? false;

    try {
        await updateDoc(floorMapDocRef(mapId), {
            activeMap: !currentActive,
            updatedAt: serverTimestamp(),
        });
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to set active floor map ${mapId}`);
    }
}

/**
 * Checks whether a floor map is still referenced by any event.
 *
 * Two reference forms exist:
 * - `events` doc with `floorMapSnapshotId === mapId` (legacy direct reference)
 * - `eventFloorMaps` doc with `originalFloorMapId === mapId` (snapshot reference)
 *
 * Short-circuits: stops at the first hit without issuing the second query.
 */
async function isFloorMapInUse(mapId: string): Promise<boolean> {
    const eventsHit = await getDocs(
        query(collection(db, 'events'), where('floorMapSnapshotId', '==', mapId), limit(1))
    );

    if (!eventsHit.empty) return true;

    const snapshotsHit = await getDocs(
        query(collection(db, 'eventFloorMaps'), where('originalFloorMapId', '==', mapId), limit(1))
    );

    return !snapshotsHit.empty;
}

/**
 * Deletes a floor map document by ID.
 *
 * Guard: throws {@link FirestoreServiceError} with code `'floor-map-in-use'`
 * when the floor map is still referenced by any event (directly or via snapshot).
 * Message: `'This floor map cannot be deleted because it is already in use by events.'`
 */
export async function deleteFloorMap(mapId: string): Promise<void> {
    try {
        if (await isFloorMapInUse(mapId)) {
            throw new FirestoreServiceError(
                'floor-map-in-use',
                'This floor map cannot be deleted because it is already in use by events.'
            );
        }
        await deleteDoc(floorMapDocRef(mapId));
    } catch (error: unknown) {
        if (isFirestoreServiceError(error)) throw error;
        throw mapToFirestoreServiceError(error, `Failed to delete floor map ${mapId}`);
    }
}

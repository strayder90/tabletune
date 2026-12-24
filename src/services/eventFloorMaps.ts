import {
    collection,
    addDoc,
    doc,
    getDoc,
    getDocs,
    deleteDoc,
    query,
    where,
    writeBatch,
    serverTimestamp,
} from 'firebase/firestore';
import type {DocumentReference, DocumentSnapshot, QuerySnapshot} from 'firebase/firestore';

import {db} from '@/firebase/firebase';
import {readFormattedDocuments} from '@/services/formattedReads';
import {mapToFirestoreServiceError} from '@/services/errors';
import {getFloorMap} from '@/services/floorMaps';
import {getTablesByFloorMap} from '@/services/tables';
import {formatDocumentDates} from '@/utils/date-utils';
import {portableOrder} from '@/utils/floorOrder';
import {isAreaType} from '@/utils/floorAreas';
import type {
    EventFloorMap,
    CreateEventInput,
    CreateEventFloorMapInput,
    Table,
} from '@/types/firestore';

const COLLECTION_NAME = 'eventFloorMaps' as const;

function eventFloorMapDocRef(snapshotId: string): DocumentReference {
    return doc(db, COLLECTION_NAME, snapshotId);
}

/**
 * Retrieves a single event floor map snapshot by ID.
 *
 * Returns the snapshot data, or `null` if the document does not exist.
 */
export async function getEventFloorMap(snapshotId: string): Promise<EventFloorMap | null> {
    try {
        const snapshot: DocumentSnapshot = await getDoc(eventFloorMapDocRef(snapshotId));

        if (!snapshot.exists()) {
            return null;
        }

        return formatDocumentDates({id: snapshot.id, ...snapshot.data()}) as EventFloorMap;
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to get event floor map ${snapshotId}`);
    }
}

/**
 * Retrieves all event floor map snapshots for a given event.
 *
 * The `organizationId` filter is MANDATORY — the security rules gate reads on
 * `resource.data.organizationId`, so list queries must constrain it or
 * Firestore denies the query (cross-tenant isolation contract).
 *
 * Returns an empty array when no snapshots are found.
 */
export async function getEventFloorMapsByEvent(eventId: string, organizationId: string): Promise<EventFloorMap[]> {
    try {
        const q = query(
            collection(db, COLLECTION_NAME),
            where('organizationId', '==', organizationId),
            where('eventId', '==', eventId)
        );
        const snapshot: QuerySnapshot = await getDocs(q);

        return snapshot.docs.map((docItem) => formatDocumentDates({id: docItem.id, ...docItem.data()}) as EventFloorMap);
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to get event floor maps for event ${eventId}`);
    }
}

/**
 * Retrieves all event floor map snapshots for a given venue.
 *
 * The `organizationId` filter is MANDATORY — the security rules gate reads on
 * `resource.data.organizationId`, so list queries must constrain it or
 * Firestore denies the query (cross-tenant isolation contract).
 *
 * Returns an empty array when no snapshots are found.
 */
export async function getEventFloorMapsByVenue(venueId: string, organizationId: string): Promise<EventFloorMap[]> {
    return readFormattedDocuments<EventFloorMap>(
        () => query(
            collection(db, COLLECTION_NAME),
            where('organizationId', '==', organizationId),
            where('venueId', '==', venueId)
        ),
        `Failed to get event floor maps for venue ${venueId}`
    );
}

/**
 * Creates a new event floor map snapshot document with an auto-generated ID.
 *
 * Returns the newly created document ID.
 * The `createdAt` field is set to the Firestore server timestamp.
 */
export async function createEventFloorMap(data: CreateEventFloorMapInput): Promise<string> {
    try {
        const docRef = await addDoc(collection(db, COLLECTION_NAME), {
            ...data,
            createdAt: serverTimestamp(),
        });

        return docRef.id;
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, 'Failed to create event floor map');
    }
}

/**
 * Deletes an event floor map snapshot document by ID.
 *
 * Only admin cleanup should call this — snapshots are immutable by design.
 */
export async function deleteEventFloorMap(snapshotId: string): Promise<void> {
    try {
        await deleteDoc(eventFloorMapDocRef(snapshotId));
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to delete event floor map ${snapshotId}`);
    }
}

/**
 * Creates an Event and automatically creates an EventFloorMap snapshot
 * from the given FloorMap in a single batch write.
 *
 * This is the RECOMMENDED way to create events — it guarantees
 * the snapshot is created atomically with the event.
 *
 * Steps:
 * 1. Reads the FloorMap document to get canvas configuration
 * 2. Creates Event document with auto-ID
 * 3. Creates EventFloorMap snapshot with copied canvas data
 * 4. Updates Event with floorMapSnapshotId
 * 5. Commits the batch
 *
 * Throws if the FloorMap is not found.
 *
 * @returns The new Event document ID.
 */
export async function createEventWithSnapshot(
    eventData: CreateEventInput,
    floorMapId: string
): Promise<string> {
    try {
        // 1. Read the floor map document
        const floorMap = await getFloorMap(floorMapId);

        if (!floorMap) {
            throw new Error(`FloorMap ${floorMapId} not found`);
        }

        // 2. Fetch all tables for this floor map (the snapshot data).
        //    Scoped by venueId — tables queries must constrain venueId
        //    (rules gate on venue → org lookup).
        const tables = await getTablesByFloorMap(floorMap.venueId, floorMapId);

        const batch = writeBatch(db);

        const eventsCollectionRef = collection(db, 'events');
        const eventDocRef = doc(eventsCollectionRef);

        // 3. Build snapshot canvasData: canvas metadata + full table definitions
        const hasZones = floorMap.decorElements?.some(({type}) => isAreaType(type)) ?? false;
        const tableSnapshots = tables.map((table: Table) => ({
            ...(hasZones || floorMap.secondLevel ? {id: table.id} : {}),
            ...(table.level === 2 ? {level: 2} : {}),
            label: table.label,
            capacity: table.capacity,
            shape: table.shape,
            positionX: table.positionX,
            positionY: table.positionY,
            width: table.width,
            height: table.height,
            rotation: table.rotation,
            diameter: table.diameter,
        }));

        const canvasData = JSON.stringify({
            canvasWidth: floorMap.canvasWidth,
            canvasHeight: floorMap.canvasHeight,
            gridStep: floorMap.gridStep,
            backgroundColor: floorMap.backgroundColor,
            structureElements: floorMap.structureElements ?? [],
            ...(floorMap.decorElements?.length ? {decorElements: floorMap.decorElements} : {}),
            ...portableOrder(floorMap.structureElements ?? [], tables, floorMap.objectOrder, floorMap.decorElements),
            ...(floorMap.secondLevel ? {secondLevel: {...floorMap.secondLevel,
                ...portableOrder(floorMap.secondLevel.structureElements ?? [], tables,
                    floorMap.secondLevel.objectOrder, floorMap.secondLevel.decorElements, 2)}} : {}),
            tables: tableSnapshots,
        });

        // 4. Create Event document with auto-ID
        batch.set(eventDocRef, {
            organizationId: eventData.organizationId,
            venueId: eventData.venueId,
            name: eventData.name,
            description: eventData.description ?? '',
            startDate: eventData.startDate,
            endDate: eventData.endDate,
            entryPrice: eventData.entryPrice ?? 0,
            coverImageUrl: eventData.coverImageUrl ?? null,
            floorMapSnapshotId: null,
            floorMapName: floorMap.name,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
        });

        // 5. Create EventFloorMap snapshot
        const snapshotsCollectionRef = collection(db, COLLECTION_NAME);
        const snapshotDocRef = doc(snapshotsCollectionRef);

        batch.set(snapshotDocRef, {
            eventId: eventDocRef.id,
            venueId: floorMap.venueId,
            organizationId: floorMap.organizationId,
            originalFloorMapId: floorMapId,
            originalFloorMapVersion: Date.now(),
            canvasData,
            createdAt: serverTimestamp(),
        } satisfies CreateEventFloorMapInput & {createdAt: ReturnType<typeof serverTimestamp>});

        // 6. Update Event with floorMapSnapshotId
        batch.update(eventDocRef, {
            floorMapSnapshotId: snapshotDocRef.id,
            updatedAt: serverTimestamp(),
        });

        // 7. Commit the batch
        await batch.commit();

        return eventDocRef.id;
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, 'Failed to create event with snapshot');
    }
}

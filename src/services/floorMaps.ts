import {
    collection,
    doc,
    addDoc,
    updateDoc,
    limit,
    query,
    where,
    orderBy,
    runTransaction,
    serverTimestamp,
    writeBatch,
} from 'firebase/firestore';
import type {
    DocumentReference,
    DocumentSnapshot,
    Query,
    QuerySnapshot,
} from 'firebase/firestore';

import {db} from '@/firebase/firebase';
import {readFirstFormattedDocument, readFormattedDocument, readFormattedDocuments} from '@/services/formattedReads';
import {mapWatch, watchFormattedDocument, watchFormattedDocuments} from '@/services/liveReads';
import type {Watch} from '@/services/liveReads';
import {getDoc, getDocs} from '@/services/timedReads';
import {FirestoreServiceError, isFirestoreServiceError, mapToFirestoreServiceError} from '@/services/errors';
import {findReservedTable} from '@/services/reservations';
import {getTablesByFloorMap} from '@/services/tables';
import type {
    FloorMap,
    CreateFloorMapInput,
    UpdateFloorMapInput,
    FloorMapUsageEvent,
    Table,
} from '@/types/firestore';

const COLLECTION_NAME = 'floorMaps' as const;

function floorMapDocRef(mapId: string): DocumentReference {
    return doc(db, COLLECTION_NAME, mapId);
}

function venueFloorMapsQuery(venueId: string, organizationId: string): Query {
    return query(
        collection(db, COLLECTION_NAME),
        where('organizationId', '==', organizationId),
        where('venueId', '==', venueId),
        orderBy('updatedAt', 'desc')
    );
}

function activeFloorMapQuery(venueId: string, organizationId: string): Query {
    return query(
        collection(db, COLLECTION_NAME),
        where('organizationId', '==', organizationId),
        where('venueId', '==', venueId),
        where('activeMap', '==', true)
    );
}

/**
 * Retrieves a single floor map document by ID.
 *
 * Returns the floor map data, or `null` if the document does not exist.
 */
export async function getFloorMap(mapId: string): Promise<FloorMap | null> {
    return readFormattedDocument<FloorMap>(() => floorMapDocRef(mapId), `Failed to get floor map ${mapId}`);
}

/** Follows what `getFloorMap` reads. */
export function watchFloorMap(mapId: string): Watch<FloorMap | null> {
    return watchFormattedDocument<FloorMap>(() => floorMapDocRef(mapId), `Failed to follow floor map ${mapId}`);
}

/**
 * Retrieves all floor maps for a given venue, ordered by `updatedAt` descending.
 *
 * The `organizationId` filter is MANDATORY — the security rules gate floor map
 * reads on `resource.data.organizationId`, so list queries must constrain it or
 * Firestore denies the query (cross-tenant isolation contract).
 *
 * Returns an empty array when no floor maps are found.
 */
export async function getFloorMapsByVenue(venueId: string, organizationId: string): Promise<FloorMap[]> {
    return readFormattedDocuments<FloorMap>(() => venueFloorMapsQuery(venueId, organizationId), `Failed to get floor maps for venue ${venueId}`);
}

/** Follows what `getFloorMapsByVenue` reads. */
export function watchFloorMapsByVenue(venueId: string, organizationId: string): Watch<FloorMap[]> {
    return watchFormattedDocuments<FloorMap>(() => venueFloorMapsQuery(venueId, organizationId), `Failed to follow floor maps for venue ${venueId}`);
}

/**
 * Retrieves the active floor map for a given venue.
 *
 * The `organizationId` filter is MANDATORY — the security rules gate floor map
 * reads on `resource.data.organizationId`, so list queries must constrain it or
 * Firestore denies the query (cross-tenant isolation contract).
 *
 * Returns the active floor map, or `null` if no map is marked as active.
 */
export async function getActiveFloorMap(venueId: string, organizationId: string): Promise<FloorMap | null> {
    return readFirstFormattedDocument<FloorMap>(() => activeFloorMapQuery(venueId, organizationId), `Failed to get active floor map for venue ${venueId}`);
}

/** Follows what `getActiveFloorMap` reads. */
export function watchActiveFloorMap(venueId: string, organizationId: string): Watch<FloorMap | null> {
    return mapWatch(
        watchFormattedDocuments<FloorMap>(() => activeFloorMapQuery(venueId, organizationId), `Failed to follow active floor map for venue ${venueId}`),
        ([first]) => first ?? null
    );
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

/** Upgrade from map settings only. A stale form must never replace a newly drawn upstairs layout. */
export async function addSecondFloor(mapId: string, data: UpdateFloorMapInput): Promise<void> {
    const ref = floorMapDocRef(mapId);

    try {
        await runTransaction(db, async (transaction) => {
            const snapshot = await transaction.get(ref);

            if (!snapshot.exists()) throw new FirestoreServiceError('not-found', 'Floor map no longer exists.');

            if (snapshot.data().secondLevel) throw new FirestoreServiceError('already-exists', 'Floor 2 already exists. Refresh to see the latest changes.');
            transaction.update(ref, {...data, updatedAt: serverTimestamp()});
        });
    } catch (error: unknown) {
        if (isFirestoreServiceError(error)) throw error;
        throw mapToFirestoreServiceError(error, 'Failed to add Floor 2');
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
export async function setActiveFloorMap(venueId: string, mapId: string): Promise<void> {
    let snapshot: DocumentSnapshot;

    try {
        snapshot = await getDoc(floorMapDocRef(mapId));
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to get floor map ${mapId}`);
    }

    if (!snapshot.exists()) {
        throw new FirestoreServiceError('not-found', 'Floor map not found');
    }

    const {activeMap: currentActive = false, organizationId} = snapshot.data();

    try {
        const batch = writeBatch(db);

        // The day-to-day service and the events share one floor, so a new main floor replaces the old one.
        if (!currentActive && organizationId) {
            const others = await getDocs(query(
                collection(db, COLLECTION_NAME),
                where('organizationId', '==', organizationId),
                where('venueId', '==', venueId),
                where('activeMap', '==', true)
            ));

            for (const other of others.docs) {
                if (other.id !== mapId) batch.update(other.ref, {activeMap: false, updatedAt: serverTimestamp()});
            }
        }

        batch.update(floorMapDocRef(mapId), {activeMap: !currentActive, updatedAt: serverTimestamp()});
        await batch.commit();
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
 * Both queries are scoped by the map's own `organizationId` — reference
 * queries cannot run unscoped because the security rules gate event /
 * eventFloorMaps reads on `resource.data.organizationId`.
 *
 * Short-circuits: stops at the first hit without issuing the second query.
 */
async function isFloorMapInUse(map: FloorMap): Promise<boolean> {
    const mapId = map.id;
    // Legacy onboarding maps (ownerId only) carry no organizationId — the
    // reference queries then run unscoped. They predate the org model and are
    // never referenced by events/snapshots (both are org-scoped collections),
    // so an unscoped query is safe here; it simply returns nothing under the
    // hardened rules for a user who is not in the map's org.
    const eventsRef = collection(db, 'events');
    const snapshotsRef = collection(db, 'eventFloorMaps');
    const eventsQuery = map.organizationId
        ? query(
              eventsRef,
              where('organizationId', '==', map.organizationId),
              where('floorMapSnapshotId', '==', mapId),
              limit(1)
          )
        : query(eventsRef, where('floorMapSnapshotId', '==', mapId), limit(1));

    const eventsHit = await getDocs(eventsQuery);

    if (!eventsHit.empty) return true;

    const snapshotsQuery = map.organizationId
        ? query(
              snapshotsRef,
              where('organizationId', '==', map.organizationId),
              where('originalFloorMapId', '==', mapId)
          )
        : query(snapshotsRef, where('originalFloorMapId', '==', mapId));

    const snapshots = await getDocs(snapshotsQuery);
    // The saved floor of an event that was deleted can stay behind. It holds nothing any more.
    const eventIds = [...new Set(snapshots.docs.map((snapshot) => snapshot.data().eventId as string))];
    const events = await Promise.all(eventIds.map((eventId) => getDoc(doc(db, 'events', eventId))));

    return events.some((event) => event.exists());
}

/** The tables that go with the floor map. Refuses when an event uses the floor map or a table was ever reserved. */
async function getTablesToDelete(map: FloorMap): Promise<Table[]> {
    if (await isFloorMapInUse(map)) {
        throw new FirestoreServiceError(
            'floor-map-in-use',
            'This floor map cannot be deleted because it is already in use by events.'
        );
    }

    // Legacy onboarding maps carry no venue or organization, and so have no tables to look up.
    const tables = map.venueId && map.organizationId ? await getTablesByFloorMap(map.venueId, map.id) : [];
    const reservedId = await findReservedTable(tables.map(({id}) => id), map.organizationId);

    if (reservedId) {
        const label = tables.find(({id}) => id === reservedId)?.label ?? '';

        throw new FirestoreServiceError('floor-map-reserved',
            `This floor map cannot be deleted because table ${label} has a current or past reservation.`);
    }

    return tables;
}

/**
 * Deletes a floor map together with its tables, in one commit.
 *
 * Guard: throws {@link FirestoreServiceError} with code `'floor-map-in-use'`
 * when the floor map is still referenced by any event (directly or via snapshot).
 * Message: `'This floor map cannot be deleted because it is already in use by events.'`
 * Throws `'floor-map-reserved'` when any reservation, past or current, refers to one of its tables.
 */
export async function deleteFloorMap(mapId: string): Promise<void> {
    try {
        const map = await getFloorMap(mapId);

        if (!map) return;

        const tables = await getTablesToDelete(map);
        const batch = writeBatch(db);

        tables.forEach(({id}) => batch.delete(doc(db, 'tables', id)));
        batch.delete(floorMapDocRef(mapId));
        await batch.commit();
    } catch (error: unknown) {
        if (isFirestoreServiceError(error)) throw error;
        throw mapToFirestoreServiceError(error, `Failed to delete floor map ${mapId}`);
    }
}

/**
 * Lists events referencing a floor map (direct references + immutable snapshots).
 *
 * Used to surface used-by information in the delete dialog when deletion is
 * blocked by the `floor-map-in-use` guard. Two reference forms are queried in
 * parallel (no limit):
 * - `events` docs with `floorMapSnapshotId === mapId` → direct references
 * - `eventFloorMaps` docs with `originalFloorMapId === mapId` → snapshots
 *
 * Snapshot event names are resolved with a raw `getDoc` on the `events`
 * collection — deliberately NOT the events service (it imports floor-map
 * helpers, so using it here would create an import cycle). A missing or
 * rejected event doc degrades to a best-effort orphan entry rather than
 * failing the whole call; a partial list beats a full failure.
 *
 * Entries are deduped by eventId (priority direct > snapshot > orphan) and
 * sorted by event name ascending. Returns `[]` when no references exist.
 */
export async function getFloorMapUsage(mapId: string): Promise<FloorMapUsageEvent[]> {
    let directSnapshot: QuerySnapshot;
    let snapshotRefsSnapshot: QuerySnapshot;

    try {
        // Org scope for the reference queries comes from the map itself —
        // event / eventFloorMaps reads are gated on organizationId by the
        // security rules, so references must be resolved within the map's org.
        const map = await getFloorMap(mapId);

        // Map no longer exists → there is nothing to list usage for.
        if (!map) {
            return [];
        }

        const directBase = collection(db, 'events');
        const snapshotRefsBase = collection(db, 'eventFloorMaps');
        // Legacy onboarding maps (ownerId only) have no organizationId — fall
        // back to an unscoped reference query (see isFloorMapInUse rationale).
        const directQuery = map.organizationId
            ? query(
                  directBase,
                  where('organizationId', '==', map.organizationId),
                  where('floorMapSnapshotId', '==', mapId)
              )
            : query(directBase, where('floorMapSnapshotId', '==', mapId));
        const snapshotRefsQuery = map.organizationId
            ? query(
                  snapshotRefsBase,
                  where('organizationId', '==', map.organizationId),
                  where('originalFloorMapId', '==', mapId)
              )
            : query(snapshotRefsBase, where('originalFloorMapId', '==', mapId));

        [directSnapshot, snapshotRefsSnapshot] = await Promise.all([
            getDocs(directQuery),
            getDocs(snapshotRefsQuery),
        ]);
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to get floor map usage for ${mapId}`);
    }

    const usageByEvent = new Map<string, FloorMapUsageEvent>();

    // Direct references first — they hold dedupe priority over snapshots.
    for (const eventDoc of directSnapshot.docs) {
        usageByEvent.set(eventDoc.id, {
            eventId: eventDoc.id,
            eventName: eventDoc.data().name,
            referenceType: 'direct',
            isOrphan: false,
        });
    }

    // Snapshot references — resolve the owning event name via raw getDoc.
    // Batch by distinct eventId and resolve all names in parallel.
    const unresolvedSnapshotEventIds: string[] = [];

    for (const snapshotDoc of snapshotRefsSnapshot.docs) {
        const eventId: string = snapshotDoc.data().eventId;
        const existing = usageByEvent.get(eventId);

        if (existing === undefined || existing.isOrphan || existing.unreadable) {
            // Collect unique eventIds that need resolution.
            if (!unresolvedSnapshotEventIds.includes(eventId)) {
                unresolvedSnapshotEventIds.push(eventId);
            }
        }
    }

    const resolvedEntries = await Promise.all(
        unresolvedSnapshotEventIds.map((eventId) => snapshotUsageEntry(eventId))
    );

    // Insert resolved entries back into the map. The dedupe semantics mirror
    // the previous sequential loop: only overwrite when the map has no entry
    // for this eventId (or the existing entry is orphaned/unreadable).
    for (const resolvedEntry of resolvedEntries) {
        const existing = usageByEvent.get(resolvedEntry.eventId);

        if (existing === undefined || existing.isOrphan || existing.unreadable) {
            usageByEvent.set(resolvedEntry.eventId, resolvedEntry);
        }
    }

    return [...usageByEvent.values()].sort((a, b) => a.eventName.localeCompare(b.eventName));
}

/**
 * Resolves the used-by entry for a snapshot reference, fetching the owning
 * event name with a raw `getDoc` on the `events` collection.
 *
 * A missing event doc degrades to an orphan entry (event genuinely deleted);
 * a rejected read degrades to an unreadable entry (transient/permission error).
 * Both cases keep the delete-dialog list as complete as possible.
 */
async function snapshotUsageEntry(eventId: string): Promise<FloorMapUsageEvent> {
    try {
        const eventSnapshot: DocumentSnapshot = await getDoc(doc(db, 'events', eventId));

        if (!eventSnapshot.exists()) {
            return {eventId, eventName: 'Deleted event', referenceType: 'snapshot', isOrphan: true};
        }

        return {
            eventId,
            eventName: eventSnapshot.data().name,
            referenceType: 'snapshot',
            isOrphan: false,
        };
    } catch {
        // The event doc could not be read (permissions, offline, transient
        // failure). Mark as unreadable so the dialog shows a distinct badge
        // instead of mislabeling it as a deleted event.
        return {eventId, eventName: 'Unavailable', referenceType: 'snapshot', isOrphan: false, unreadable: true};
    }
}

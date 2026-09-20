import {
    collection,
    addDoc,
    doc,
    getDoc,
    getDocs,
    updateDoc,
    deleteDoc,
    query,
    where,
    serverTimestamp,
    writeBatch,
} from 'firebase/firestore';
import type {DocumentReference, DocumentSnapshot, QuerySnapshot} from 'firebase/firestore';

import {db} from '@/firebase/firebase';
import {FirestoreServiceError, mapToFirestoreServiceError} from '@/services/errors';
import {formatDocumentDates} from '@/utils/date-utils';
import type {Event, CreateEventInput, UpdateEventInput} from '@/types/firestore';

export {createEventWithSnapshot} from '@/services/eventFloorMaps';

const COLLECTION_NAME = 'events' as const;

function eventDocRef(eventId: string): DocumentReference {
    return doc(db, COLLECTION_NAME, eventId);
}

/**
 * Retrieves a single event document by ID.
 *
 * Returns the event data, or `null` if the document does not exist.
 */
export async function getEvent(eventId: string): Promise<Event | null> {
    try {
        const snapshot: DocumentSnapshot = await getDoc(eventDocRef(eventId));

        if (!snapshot.exists()) {
            return null;
        }

        return formatDocumentDates({id: snapshot.id, ...snapshot.data()}) as Event;
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to get event ${eventId}`);
    }
}

/**
 * Retrieves all events for a given venue within an organization.
 *
 * The `organizationId` filter is MANDATORY — the security rules gate event
 * reads on `resource.data.organizationId`, so list queries must constrain it
 * or Firestore denies the query (cross-tenant isolation contract).
 *
 * Returns an empty array when no events are found.
 */
export async function getEventsByVenue(venueId: string, organizationId: string): Promise<Event[]> {
    try {
        const q = query(
            collection(db, COLLECTION_NAME),
            where('organizationId', '==', organizationId),
            where('venueId', '==', venueId)
        );
        const snapshot: QuerySnapshot = await getDocs(q);

        return snapshot.docs.map((docItem) => formatDocumentDates({id: docItem.id, ...docItem.data()}) as Event);
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to get events for venue ${venueId}`);
    }
}

/**
 * Retrieves all events for a given organization.
 *
 * Returns an empty array when no events are found.
 */
export async function getEventsByOrganization(orgId: string): Promise<Event[]> {
    try {
        const q = query(
            collection(db, COLLECTION_NAME),
            where('organizationId', '==', orgId)
        );
        const snapshot: QuerySnapshot = await getDocs(q);

        return snapshot.docs.map((docItem) => formatDocumentDates({id: docItem.id, ...docItem.data()}) as Event);
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to get events for organization ${orgId}`);
    }
}

/**
 * Creates a new event document with an auto-generated ID.
 *
 * Returns the newly created document ID.
 * The `createdAt` and `updatedAt` fields are set to the Firestore server timestamp.
 */
export async function createEvent(data: CreateEventInput): Promise<string> {
    const firestoreData: Record<string, unknown> = {
        organizationId: data.organizationId,
        venueId: data.venueId,
        name: data.name,
        description: data.description ?? '',
        startDate: data.startDate,
        endDate: data.endDate,
        status: data.status ?? 'draft',
        category: data.category ?? '',
        capacity: data.capacity ?? null,
        coverImageUrl: data.coverImageUrl ?? null,
        floorMapSnapshotId: data.floorMapSnapshotId ?? null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
    };

    try {
        const docRef = await addDoc(collection(db, COLLECTION_NAME), firestoreData);

        return docRef.id;
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, 'Failed to create event');
    }
}

/**
 * Updates an existing event document with partial data.
 *
 * Only the fields provided in `data` are updated. The `updatedAt` field is
 * automatically set to the current server timestamp.
 */
export async function updateEvent(eventId: string, data: UpdateEventInput): Promise<void> {
    try {
        await updateDoc(eventDocRef(eventId), {
            ...data,
            updatedAt: serverTimestamp(),
        });
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to update event ${eventId}`);
    }
}

/**
 * Deletes an event document by ID.
 */
export async function deleteEvent(eventId: string): Promise<void> {
    try {
        await deleteDoc(eventDocRef(eventId));
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to delete event ${eventId}`);
    }
}

export async function setActiveEvent(_venueId: string, eventId: string): Promise<void> {
    let targetSnap: DocumentSnapshot;

    try {
        targetSnap = await getDoc(eventDocRef(eventId));
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to get event ${eventId}`);
    }

    if (!targetSnap.exists()) {
        throw new FirestoreServiceError('not-found', 'Event not found');
    }

    const targetData = targetSnap.data();
    const isCurrentlyActive = targetData.isActive ?? false;

    if (!isCurrentlyActive) {
        // ── ACTIVATING ──

        // Past event check
        const startDate: string | undefined = targetData.startDate;
        const today = new Date().toISOString().split('T')[0];
        const eventDay = startDate?.split('T')[0] ?? today;

        if (eventDay < today) {
            throw new FirestoreServiceError('invalid-argument', 'Cannot activate past events');
        }

        // Use batch for atomic multi-document update
        const batch = writeBatch(db);

        // Find and deactivate any currently active event for this venue.
        // Scoped by the target event's organizationId — event list queries
        // must constrain organizationId (rules gate on it).
        try {
            const allEventsSnap = await getDocs(
                query(
                    collection(db, COLLECTION_NAME),
                    where('organizationId', '==', targetData.organizationId),
                    where('venueId', '==', _venueId)
                )
            );

            for (const doc of allEventsSnap.docs) {
                const data = doc.data();

                if (data.isActive === true && doc.id !== eventId) {
                    batch.update(doc.ref, {
                        isActive: false,
                        status: data.previousStatus || 'draft',
                        previousStatus: null,
                        updatedAt: serverTimestamp(),
                    });
                }
            }
        } catch (error: unknown) {
            throw mapToFirestoreServiceError(error, 'Failed to query events for deactivation');
        }

        // Activate target event
        batch.update(eventDocRef(eventId), {
            isActive: true,
            previousStatus: targetData.status || 'draft',
            status: 'confirmed',
            updatedAt: serverTimestamp(),
        });

        try {
            await batch.commit();
        } catch (error: unknown) {
            throw mapToFirestoreServiceError(error, 'Failed to activate event');
        }
    } else {
        // ── DEACTIVATING ──
        try {
            await updateDoc(eventDocRef(eventId), {
                isActive: false,
                status: targetData.previousStatus || 'draft',
                previousStatus: null,
                updatedAt: serverTimestamp(),
            });
        } catch (error: unknown) {
            throw mapToFirestoreServiceError(error, 'Failed to deactivate event');
        }
    }
}

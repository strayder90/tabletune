import {
    collection,
    addDoc,
    doc,
    updateDoc,
    query,
    where,
    serverTimestamp,
} from 'firebase/firestore';
import type {DocumentReference, Query} from 'firebase/firestore';

import {db} from '@/firebase/firebase';
import {deleteEventWithContents} from '@/services/cascadeDelete';
import {readFormattedDocument, readFormattedDocuments} from '@/services/formattedReads';
import {watchFormattedDocument, watchFormattedDocuments} from '@/services/liveReads';
import type {Watch} from '@/services/liveReads';
import {mapToFirestoreServiceError} from '@/services/errors';
import {getDoc} from '@/services/timedReads';
import type {Event, EventStatus, CreateEventInput, UpdateEventInput} from '@/types/firestore';

export {createEventWithSnapshot} from '@/services/eventFloorMaps';

const COLLECTION_NAME = 'events' as const;

function eventDocRef(eventId: string): DocumentReference {
    return doc(db, COLLECTION_NAME, eventId);
}

function venueEventsQuery(venueId: string, organizationId: string): Query {
    return query(
        collection(db, COLLECTION_NAME),
        where('organizationId', '==', organizationId),
        where('venueId', '==', venueId)
    );
}

/** Every status with a say in what a venue does now or next. A draft is not announced yet, and a completed event is over. */
const OPERATIONAL_STATUSES: EventStatus[] = ['confirmed', 'cancelled'];

/** Only equality filters, so it runs on the indexes that exist. */
function operationalEventsQuery(venueId: string, organizationId: string): Query {
    return query(venueEventsQuery(venueId, organizationId), where('status', 'in', OPERATIONAL_STATUSES));
}

/**
 * Retrieves a single event document by ID.
 *
 * Returns the event data, or `null` if the document does not exist.
 */
export async function getEvent(eventId: string): Promise<Event | null> {
    return readFormattedDocument<Event>(() => eventDocRef(eventId), `Failed to get event ${eventId}`);
}

/** Follows what `getEvent` reads. */
export function watchEvent(eventId: string): Watch<Event | null> {
    return watchFormattedDocument<Event>(() => eventDocRef(eventId), `Failed to follow event ${eventId}`);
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
    return readFormattedDocuments<Event>(() => venueEventsQuery(venueId, organizationId), `Failed to get events for venue ${venueId}`);
}

/** Follows what `getEventsByVenue` reads. */
export function watchEventsByVenue(venueId: string, organizationId: string): Watch<Event[]> {
    return watchFormattedDocuments<Event>(() => venueEventsQuery(venueId, organizationId), `Failed to follow events for venue ${venueId}`);
}

/** The events that decide what the venue does now, see `useReservationMode`. A venue keeps years of others. */
export async function getOperationalEvents(venueId: string, organizationId: string): Promise<Event[]> {
    return readFormattedDocuments<Event>(() => operationalEventsQuery(venueId, organizationId), `Failed to get current events for venue ${venueId}`);
}

/** Follows what `getOperationalEvents` reads. */
export function watchOperationalEvents(venueId: string, organizationId: string): Watch<Event[]> {
    return watchFormattedDocuments<Event>(() => operationalEventsQuery(venueId, organizationId), `Failed to follow current events for venue ${venueId}`);
}

/**
 * Retrieves all events for a given organization.
 *
 * Returns an empty array when no events are found.
 */
export async function getEventsByOrganization(orgId: string): Promise<Event[]> {
    return readFormattedDocuments<Event>(() => query(
            collection(db, COLLECTION_NAME),
            where('organizationId', '==', orgId)
        ), `Failed to get events for organization ${orgId}`);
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
        entryPrice: data.entryPrice ?? 0,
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

/** Deletes an event with everything that belongs to it, see `deleteEventWithContents`. */
export async function deleteEvent(eventId: string): Promise<void> {
    try {
        const event = await getDoc(eventDocRef(eventId));

        if (event.exists()) await deleteEventWithContents(eventDocRef(eventId), event.data().organizationId);
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to delete event ${eventId}`);
    }
}

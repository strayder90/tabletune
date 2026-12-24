import {
    collection,
    doc,
    getDoc,
    getDocs,
    limit,
    query,
    where,
} from 'firebase/firestore';
import type {
    DocumentReference,
    DocumentSnapshot,
} from 'firebase/firestore';

import {db} from '@/firebase/firebase';
import {readFormattedDocuments} from '@/services/formattedReads';
import {FirestoreServiceError, mapToFirestoreServiceError} from '@/services/errors';
import {formatDocumentDates} from '@/utils/date-utils';
import {writeReservationAtomically} from '@/services/reservation-transactions';
import {ACTIVE_RESERVATION_STATUSES} from '@/services/reservation-availability';
import type {
    Reservation,
    CreateReservationInput,
    UpdateReservationInput,
    ReservationStatus,
    ExtraReservationUpdates,
    ServiceReservation,
    ScheduleReservation,
    CreateServiceReservationInput,
    UpdateServiceReservationInput,
} from '@/types/firestore';

const COLLECTION_NAME = 'reservations' as const;

export {ACTIVE_RESERVATION_STATUSES};

/**
 * Validates that a table doesn't already have an active reservation for the given event.
 * Throws FirestoreServiceError if duplicate found.
 * Scoped by `organizationId` — reservation list queries must constrain it
 * (rules gate on `resource.data.organizationId`).
 * Structured for future multi-table reservation validation.
 */
async function validateNoDuplicateReservation(
    eventId: string,
    tableId: string,
    organizationId: string
): Promise<void> {
    const reservationsRef = collection(db, 'reservations');
    const q = query(
        reservationsRef,
        where('organizationId', '==', organizationId),
        where('eventId', '==', eventId),
        where('tableId', '==', tableId),
        where('status', 'in', ACTIVE_RESERVATION_STATUSES)
    );
    const snapshot = await getDocs(q);

    if (!snapshot.empty) {
        throw new FirestoreServiceError(
            'reservation/duplicate-table',
            'Table already has an active reservation for this event'
        );
    }
}

function reservationDocRef(reservationId: string): DocumentReference {
    return doc(db, COLLECTION_NAME, reservationId);
}

/**
 * Retrieves a single reservation document by ID.
 *
 * Returns the reservation data, or `null` if the document does not exist.
 */
export async function getReservation(reservationId: string): Promise<Reservation | null> {
    try {
        const snapshot: DocumentSnapshot = await getDoc(reservationDocRef(reservationId));

        if (!snapshot.exists()) {
            return null;
        }

        return formatDocumentDates({id: snapshot.id, ...snapshot.data()}) as Reservation;
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to get reservation ${reservationId}`);
    }
}

/**
 * Retrieves all reservations for a given event.
 *
 * The `organizationId` filter is MANDATORY — the security rules gate reads on
 * `resource.data.organizationId`, so list queries must constrain it or
 * Firestore denies the query (cross-tenant isolation contract).
 *
 * Returns an empty array when no reservations are found.
 */
export async function getReservationsByEvent(eventId: string, organizationId: string): Promise<Reservation[]> {
    return readFormattedDocuments<Reservation>(
        () => query(
            collection(db, COLLECTION_NAME),
            where('organizationId', '==', organizationId),
            where('eventId', '==', eventId)
        ),
        `Failed to get reservations for event ${eventId}`
    );
}

/**
 * Retrieves all reservations for a given event filtered by status.
 *
 * The `organizationId` filter is MANDATORY — the security rules gate reads on
 * `resource.data.organizationId`, so list queries must constrain it or
 * Firestore denies the query (cross-tenant isolation contract).
 *
 * Returns an empty array when no reservations are found.
 */
export async function getReservationsByEventWithStatus(
    eventId: string,
    status: ReservationStatus,
    organizationId: string
): Promise<Reservation[]> {
    return readFormattedDocuments<Reservation>(
        () => query(
            collection(db, COLLECTION_NAME),
            where('organizationId', '==', organizationId),
            where('eventId', '==', eventId),
            where('status', '==', status)
        ),
        `Failed to get reservations for event ${eventId} with status ${status}`
    );
}

/**
 * Retrieves all reservations for a given venue.
 *
 * The `organizationId` filter is MANDATORY — the security rules gate reads on
 * `resource.data.organizationId`, so list queries must constrain it or
 * Firestore denies the query (cross-tenant isolation contract).
 *
 * Returns an empty array when no reservations are found.
 */
async function getVenueBookings(venueId: string, organizationId: string): Promise<ScheduleReservation[]> {
    return readFormattedDocuments<ScheduleReservation>(
        () => query(
            collection(db, COLLECTION_NAME),
            where('organizationId', '==', organizationId),
            where('venueId', '==', venueId)
        ),
        `Failed to get reservations for venue ${venueId}`
    );

}

/** Firestore accepts at most 30 values in one `in` filter. */
const MAX_IN_VALUES = 30;

/** Returns one of the given tables that any reservation refers to, or `null`. Reads at most one document per 30 tables. */
export async function findReservedTable(tableIds: string[], organizationId: string): Promise<string | null> {
    const chunks = Array.from({length: Math.ceil(tableIds.length / MAX_IN_VALUES)},
        (_, index) => tableIds.slice(index * MAX_IN_VALUES, (index + 1) * MAX_IN_VALUES));

    try {
        const results = await Promise.all(chunks.map((ids) => getDocs(query(
            collection(db, COLLECTION_NAME),
            where('organizationId', '==', organizationId),
            where('tableId', 'in', ids),
            limit(1)
        ))));

        return results.flatMap(({docs}) => docs.map((item) => item.data().tableId as string))[0] ?? null;
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, 'Failed to check reservations');
    }
}

export async function getReservationsByVenue(venueId: string, organizationId: string): Promise<Reservation[]> {
    const reservations = await getVenueBookings(venueId, organizationId);

    return reservations.filter((item): item is Reservation => item.bookingType !== 'service');
}

export async function getServiceReservationsByVenue(venueId: string, organizationId: string): Promise<ServiceReservation[]> {
    const reservations = await getVenueBookings(venueId, organizationId);

    return reservations.filter((item): item is ServiceReservation => item.bookingType === 'service');
}

/**
 * Retrieves all reservations for a given guest profile.
 *
 * The `organizationId` filter is MANDATORY — the security rules gate reads on
 * `resource.data.organizationId`, so list queries must constrain it or
 * Firestore denies the query (cross-tenant isolation contract).
 *
 * Returns an empty array when no reservations are found.
 */
export async function getReservationsByGuest(guestId: string, organizationId: string): Promise<Reservation[]> {
    return readFormattedDocuments<Reservation>(
        () => query(
            collection(db, COLLECTION_NAME),
            where('organizationId', '==', organizationId),
            where('guestId', '==', guestId)
        ),
        `Failed to get reservations for guest ${guestId}`
    );
}

/**
 * Creates a new reservation document with an auto-generated ID.
 *
 * Returns the newly created document ID.
 * The `createdAt` and `updatedAt` fields are set to the Firestore server timestamp.
 */
export async function createReservation(data: CreateReservationInput): Promise<string> {
    try {
        return await writeReservationAtomically({create: data});
    } catch (error: unknown) {
        if (error instanceof FirestoreServiceError && error.code === 'reservation/table-conflict') throw error;

        throw mapToFirestoreServiceError(error, 'Failed to create reservation');
    }
}

/**
 * Updates an existing reservation document with partial data.
 *
 * Only the fields provided in `data` are updated. The `updatedAt` field is
 * automatically set to the current server timestamp.
 */
export async function updateReservation(
    reservationId: string,
    data: UpdateReservationInput
): Promise<void> {
    try {
        await writeReservationAtomically({id: reservationId, changes: data});
    } catch (error: unknown) {
        if (error instanceof FirestoreServiceError && error.code === 'reservation/table-conflict') throw error;

        throw mapToFirestoreServiceError(
            error,
            `Failed to update reservation ${reservationId}`
        );
    }
}

/**
 * Moves a reservation to the waiting list, fully detaching it from its table.
 *
 * Hardcodes BOTH `status: 'waiting'` AND `tableId: null` so the bug-state (a
 * waiting reservation still holding a tableId → table stays reserved via
 * `deriveTableStatusMap`) is structurally unwritable. Takes a raw
 * `reservationId` (not `UpdateReservationInput`) so callers can't inject
 * partial data.
 *
 * `extraUpdates` carries the non-lifecycle fields from an edit form (guests,
 * notes, date, time, tag, reservedBy) so the detach becomes a SINGLE
 * reservation write instead of move + follow-up update. The
 * `ExtraReservationUpdates` type excludes `status` and `tableId`, so the
 * hardcoded detach values always win.
 */
export async function moveReservationToWaitingList(
    reservationId: string,
    extraUpdates?: ExtraReservationUpdates
): Promise<void> {
    try {
        await writeReservationAtomically({id: reservationId, changes: {
            status: 'waiting',
            tableId: null,
            ...extraUpdates,
        }});
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(
            error,
            `Failed to move reservation ${reservationId} to waiting list`
        );
    }
}

/**
 * Deletes a reservation document by ID.
 */
export async function deleteReservation(reservationId: string): Promise<void> {
    try {
        await writeReservationAtomically({id: reservationId, remove: true});
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(
            error,
            `Failed to delete reservation ${reservationId}`
        );
    }
}

export async function getServiceReservations(
    organizationId: string, venueId: string, fromServiceDate: string, throughServiceDate: string
): Promise<ServiceReservation[]> {
    try {
        return await getServiceReservationsIndexed(organizationId, venueId, fromServiceDate, throughServiceDate);
    } catch (error) {
        if (!(error instanceof FirestoreServiceError) || !['failed-precondition', 'firestore/failed-precondition'].includes(error.code)) {
            throw error;
        }

        const records = await getScheduleReservationsWithoutDateIndex(organizationId, venueId, fromServiceDate, throughServiceDate);

        return records.filter((record): record is ServiceReservation => record.bookingType === 'service');
    }
}

async function getServiceReservationsIndexed(
    organizationId: string, venueId: string, fromServiceDate: string, throughServiceDate: string
): Promise<ServiceReservation[]> {
    const records = await readFormattedDocuments<ServiceReservation>(() => query(
        collection(db, COLLECTION_NAME),
        where('organizationId', '==', organizationId),
        where('venueId', '==', venueId),
        where('serviceDate', '>=', fromServiceDate),
        where('serviceDate', '<=', throughServiceDate)
    ), 'Failed to get service reservations');

    return records.filter((record) => record.bookingType === 'service');
}

/** Includes legacy event bookings for display; their duration is unknown. */
export async function getScheduleReservations(
    organizationId: string, venueId: string, fromServiceDate: string, throughServiceDate: string
): Promise<ScheduleReservation[]> {
    try {
        const [service, events] = await Promise.all([
            getServiceReservationsIndexed(organizationId, venueId, fromServiceDate, throughServiceDate),
            readFormattedDocuments<ScheduleReservation>(() => query(
                collection(db, COLLECTION_NAME),
                where('organizationId', '==', organizationId),
                where('venueId', '==', venueId),
                where('date', '>=', fromServiceDate),
                where('date', '<=', throughServiceDate)
            ), 'Failed to get event reservations for the schedule'),
        ]);

        return [...service, ...events.filter((booking) => booking.bookingType !== 'service')];
    } catch (error) {
        // Composite indexes can be unavailable until the Firestore deployment finishes.
        // Keep the tenant constraint on every fallback query.
        if (!(error instanceof FirestoreServiceError) || !['failed-precondition', 'firestore/failed-precondition'].includes(error.code)) {
            throw error;
        }

        return getScheduleReservationsWithoutDateIndex(organizationId, venueId, fromServiceDate, throughServiceDate);
    }
}

async function getScheduleReservationsWithoutDateIndex(
    organizationId: string, venueId: string, fromDate: string, throughDate: string
): Promise<ScheduleReservation[]> {
    let records: ScheduleReservation[];
    const read = (includeVenue: boolean) => readFormattedDocuments<ScheduleReservation>(() => query(
        collection(db, COLLECTION_NAME),
        where('organizationId', '==', organizationId),
        ...(includeVenue ? [where('venueId', '==', venueId)] : [])
    ), 'Failed to get reservations for the schedule');

    try {
        records = await read(true);
    } catch (error) {
        if (!(error instanceof FirestoreServiceError) || !['failed-precondition', 'firestore/failed-precondition'].includes(error.code)) {
            throw error;
        }

        records = await read(false);
    }

    return records.filter((booking) => {
        const date = booking.bookingType === 'service' ? booking.serviceDate : booking.date;

        return booking.organizationId === organizationId && booking.venueId === venueId &&
            typeof date === 'string' && date.slice(0, 10) >= fromDate && date.slice(0, 10) <= throughDate;
    });
}

export async function createServiceReservation(data: CreateServiceReservationInput): Promise<string> {
    try {
        return await writeReservationAtomically({create: data});
    } catch (error) {
        if (error instanceof FirestoreServiceError && error.code === 'reservation/table-conflict') throw error;

        throw mapToFirestoreServiceError(error, 'Failed to create service reservation');
    }
}

export async function updateServiceReservation(
    id: string, data: UpdateServiceReservationInput, assignScheduled?: {organizationId: string; venueId: string},
    assignExisting?: {organizationId: string; venueId: string; originalTableId: string | null}
): Promise<void> {
    try {
        await writeReservationAtomically({id, changes: data, ...(assignScheduled ? {assignScheduled} : {}), ...(assignExisting ? {assignExisting} : {})});
    } catch (error) {
        if (error instanceof FirestoreServiceError && error.code === 'reservation/table-conflict') throw error;

        throw mapToFirestoreServiceError(error, 'Failed to update service reservation');
    }
}

/**
 * Creates a reservation and assigns a table.
 *
 * Table status for an event is derived from reservation documents,
 * not from table document fields. This function only creates the
 * reservation record.
 *
 * Returns the new Reservation document ID.
 */
export async function createReservationWithTableAssignment(
    data: CreateReservationInput
): Promise<string> {
    if (data.tableId) {
        await validateNoDuplicateReservation(data.eventId, data.tableId, data.organizationId);
    }

    return createReservation(data);
}

/**
 * Updates a reservation's status.
 *
 * Table status for an event is derived from reservation documents,
 * not from table document fields. This function only updates the
 * reservation record.
 */
export async function updateReservationWithTableSync(
    reservationId: string,
    newStatus: ReservationStatus
): Promise<void> {
    return updateReservation(reservationId, {status: newStatus});
}

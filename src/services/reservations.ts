import {
    collection,
    doc,
    limit,
    query,
    where,
} from 'firebase/firestore';
import type {DocumentReference, Query, QueryConstraint} from 'firebase/firestore';

import {db} from '@/firebase/firebase';
import {readFormattedDocument, readFormattedDocuments, splitForInFilter} from '@/services/formattedReads';
import {mapWatch, watchBoth, watchFormattedDocument, watchFormattedDocuments} from '@/services/liveReads';
import type {Watch} from '@/services/liveReads';
import {getDocs} from '@/services/timedReads';
import {FirestoreServiceError, mapToFirestoreServiceError} from '@/services/errors';
import {writeReservationAtomically} from '@/services/reservation-transactions';
import type {AssignScheduledScope} from '@/services/reservation-transactions';
import {ACTIVE_RESERVATION_STATUSES, withoutUnclaimedTable} from '@/services/reservation-availability';
import {timestampToDateString} from '@/utils/date-utils';
import {addLocalDays, getStartOfDay, resolveVenueTimeZone} from '@/utils/venue-time';
import type {
    GuestName,
    ReportBooking,
    Reservation,
    VenueDays,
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

function reservationDocRef(reservationId: string): DocumentReference {
    return doc(db, COLLECTION_NAME, reservationId);
}

function eventReservationsQuery(eventId: string, organizationId: string): Query {
    return query(
        collection(db, COLLECTION_NAME),
        where('organizationId', '==', organizationId),
        where('eventId', '==', eventId)
    );
}

/** Restaurant bookings carry their day in `serviceDate`, event bookings in `date`. */
function venueDaysQuery(dayField: 'serviceDate' | 'date', organizationId: string, venueId: string, from: string, through: string): Query {
    return query(
        collection(db, COLLECTION_NAME),
        where('organizationId', '==', organizationId),
        where('venueId', '==', venueId),
        where(dayField, '>=', from),
        where(dayField, '<=', through)
    );
}

const isServiceBooking = (record: ScheduleReservation): record is ServiceReservation => record.bookingType === 'service';
const isEventBooking = (record: ScheduleReservation): record is Reservation => record.bookingType !== 'service';

/**
 * Retrieves a single reservation document by ID.
 *
 * Returns the reservation data, or `null` if the document does not exist.
 */
export async function getReservation(reservationId: string): Promise<Reservation | null> {
    return readFormattedDocument<Reservation>(() => reservationDocRef(reservationId), `Failed to get reservation ${reservationId}`);
}

/** Follows what `getReservation` reads. */
export function watchReservation(reservationId: string): Watch<Reservation | null> {
    return watchFormattedDocument<Reservation>(() => reservationDocRef(reservationId), `Failed to follow reservation ${reservationId}`);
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
        () => eventReservationsQuery(eventId, organizationId),
        `Failed to get reservations for event ${eventId}`
    );
}

/** Follows what `getReservationsByEvent` reads. */
export function watchReservationsByEvent(eventId: string, organizationId: string): Watch<Reservation[]> {
    return watchFormattedDocuments<Reservation>(
        () => eventReservationsQuery(eventId, organizationId),
        `Failed to follow reservations for event ${eventId}`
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

/** Returns one of the given tables that any reservation refers to, or `null`. Reads at most one document per 30 tables. */
export async function findReservedTable(tableIds: string[], organizationId: string): Promise<string | null> {
    try {
        const results = await Promise.all(splitForInFilter(tableIds).map((ids) => getDocs(query(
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

/**
 * Event bookings of a venue that were made on the given days. Restaurant bookings have no event, so the database leaves
 * them out: a busy restaurant has hundreds of thousands a year, and no report counts them.
 *
 * The `organizationId` filter is MANDATORY: the security rules deny a list without it.
 */
export async function getReservationsByVenue(venueId: string, organizationId: string, created: VenueDays): Promise<ReportBooking[]> {
    const {timeZone} = resolveVenueTimeZone(created.timeZone);
    const from = new Date(getStartOfDay(created.start, timeZone));
    const until = new Date(getStartOfDay(addLocalDays(created.end, 1), timeZone));
    const madeInPeriod = [where('createdAt', '>=', from), where('createdAt', '<', until)];
    const read = async (...filters: QueryConstraint[]): Promise<ReportBooking[]> => {
        try {
            const snapshot = await getDocs(query(
                collection(db, COLLECTION_NAME),
                where('organizationId', '==', organizationId),
                where('venueId', '==', venueId),
                ...filters
            ));
            const result: ReportBooking[] = [];

            // Project at the read boundary, without allocating full formatted bookings for a year of history.
            for (const item of snapshot.docs) {
                const row = item.data();

                if (row.bookingType === 'service') continue;
                const createdAt = timestampToDateString(row.createdAt);

                if (!filters.length) {
                    const made = createdAt && new Date(createdAt);

                    if (!made || !(made >= from && made < until)) continue;
                }

                const {eventId, guestId, guestName, reservedBy} = row;

                result.push({id: item.id, eventId, guestId, guestName, reservedBy, createdAt: createdAt ?? undefined,
                    updatedAt: timestampToDateString(row.updatedAt) ?? undefined} as ReportBooking);
            }

            return result;
        } catch (error: unknown) {
            throw mapToFirestoreServiceError(error, `Failed to get reservations for venue ${venueId}`);
        }
    };

    return read(...madeInPeriod, where('eventId', '>=', ''))
        .catch(onlyWithoutIndex(() => read(...madeInPeriod)))
        .catch(onlyWithoutIndex(() => read()));
}

/** A second way to ask, for when the first one has no index yet. Every other error stays one. */
function onlyWithoutIndex<T>(askAgain: () => Promise<T>): (error: unknown) => Promise<T> {
    return async (error) => {
        if (!isMissingIndex(error)) throw error;

        return askAgain();
    };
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
 * Writes a new name on the other bookings of a guest, from the evening before on; older ones keep the name they had.
 * A booking that cannot be changed stays as it is: the profile holds the name that counts. So does one whose guests are
 * late and lost their table, because any write would also store that.
 *
 * One after the other, because bookings of one table share a lock and would push each other out.
 */
export async function renameGuestOnBookings(guestId: string, organizationId: string, guestName: GuestName, exceptId?: string): Promise<void> {
    const since = addLocalDays(new Date().toISOString().slice(0, 10), -1);
    const bookings: ScheduleReservation[] = await getReservationsByGuest(guestId, organizationId);

    const outdated = bookings.filter((item) => item.id !== exceptId && (item.bookingType === 'service' ? item.serviceDate : item.date) >= since &&
        (item.guestName?.firstName !== guestName.firstName || item.guestName?.lastName !== guestName.lastName) &&
        withoutUnclaimedTable(item, Date.now()) === item);

    for (const {id} of outdated) {
        try {
            await writeReservationAtomically({id, changes: {guestName}});
        } catch { /* The others still get the name. */ }
    }
}

/** Composite indexes are unavailable until the Firestore deployment finishes. */
function isMissingIndex(error: unknown): boolean {
    return error instanceof FirestoreServiceError && ['failed-precondition', 'firestore/failed-precondition'].includes(error.code);
}

/** Refusals whose own message already tells staff what is wrong. */
function isExplainedRefusal(error: unknown): boolean {
    return error instanceof FirestoreServiceError &&
        ['reservation/table-conflict', 'reservation/not-available', 'reservation/capacity'].includes(error.code);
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
        if (isExplainedRefusal(error)) throw error;

        throw mapToFirestoreServiceError(error, 'Failed to create reservation');
    }
}

/**
 * Updates an existing reservation document with partial data.
 *
 * Only the fields provided in `data` are updated. The `updatedAt` field is
 * automatically set to the current server timestamp. With `assignScheduled` the write
 * is refused when the booking got a table in the meantime.
 */
export async function updateReservation(
    reservationId: string,
    data: UpdateReservationInput,
    assignScheduled?: AssignScheduledScope
): Promise<void> {
    try {
        await writeReservationAtomically({id: reservationId, changes: data, ...(assignScheduled ? {assignScheduled} : {})});
    } catch (error: unknown) {
        if (isExplainedRefusal(error)) throw error;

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

/** Takes a booking off its table: guests who were there have left, all others go back to the waiting list. */
export async function freeTable(reservationId: string): Promise<void> {
    try {
        await writeReservationAtomically({id: reservationId, free: true});
    } catch (error: unknown) {
        if (isExplainedRefusal(error)) throw error;

        throw mapToFirestoreServiceError(error, 'Failed to free the table');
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
        if (!isMissingIndex(error)) {
            throw error;
        }

        const records = await getScheduleReservationsWithoutDateIndex(organizationId, venueId, fromServiceDate, throughServiceDate);

        return records.filter(isServiceBooking);
    }
}

async function getServiceReservationsIndexed(
    organizationId: string, venueId: string, fromServiceDate: string, throughServiceDate: string
): Promise<ServiceReservation[]> {
    const records = await readFormattedDocuments<ScheduleReservation>(
        () => venueDaysQuery('serviceDate', organizationId, venueId, fromServiceDate, throughServiceDate),
        'Failed to get service reservations'
    );

    return records.filter(isServiceBooking);
}

/** Follows what `getServiceReservations` reads. */
export function watchServiceReservations(
    organizationId: string, venueId: string, fromServiceDate: string, throughServiceDate: string
): Watch<ServiceReservation[]> {
    return mapWatch(watchFormattedDocuments<ScheduleReservation>(
        () => venueDaysQuery('serviceDate', organizationId, venueId, fromServiceDate, throughServiceDate),
        'Failed to follow service reservations'
    ), (records) => records.filter(isServiceBooking));
}

/** Includes legacy event bookings for display; their duration is unknown. */
export async function getScheduleReservations(
    organizationId: string, venueId: string, fromServiceDate: string, throughServiceDate: string
): Promise<ScheduleReservation[]> {
    try {
        const [service, events] = await Promise.all([
            getServiceReservationsIndexed(organizationId, venueId, fromServiceDate, throughServiceDate),
            readFormattedDocuments<ScheduleReservation>(
                () => venueDaysQuery('date', organizationId, venueId, fromServiceDate, throughServiceDate),
                'Failed to get event reservations for the schedule'
            ),
        ]);

        return [...service, ...events.filter(isEventBooking)];
    } catch (error) {
        // Composite indexes can be unavailable until the Firestore deployment finishes.
        // Keep the tenant constraint on every fallback query.
        if (!isMissingIndex(error)) {
            throw error;
        }

        return getScheduleReservationsWithoutDateIndex(organizationId, venueId, fromServiceDate, throughServiceDate);
    }
}

/** Follows what `getScheduleReservations` reads. */
export function watchScheduleReservations(
    organizationId: string, venueId: string, fromServiceDate: string, throughServiceDate: string
): Watch<ScheduleReservation[]> {
    const events = watchFormattedDocuments<ScheduleReservation>(
        () => venueDaysQuery('date', organizationId, venueId, fromServiceDate, throughServiceDate),
        'Failed to follow event reservations for the schedule'
    );

    return watchBoth(
        watchServiceReservations(organizationId, venueId, fromServiceDate, throughServiceDate),
        mapWatch(events, (records) => records.filter(isEventBooking))
    );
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
        if (!isMissingIndex(error)) {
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
        if (isExplainedRefusal(error)) throw error;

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
        if (isExplainedRefusal(error)) throw error;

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

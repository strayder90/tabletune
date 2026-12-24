import {collection, doc, query, runTransaction, serverTimestamp, Timestamp, where} from 'firebase/firestore';

import {db} from '@/firebase/firebase';
import {getDocs} from '@/services/timedReads';
import type {CreateReservationInput, CreateServiceReservationInput, Event, ScheduleReservation, UpdateReservationInput, UpdateServiceReservationInput, Venue} from '@/types/firestore';
import {formatDocumentDates} from '@/utils/date-utils';
import {
    ACTIVE_RESERVATION_STATUSES, bookingInterval, holdsSameTime, isTableTaken, keepsTable, requestedInterval, type TableBookingInterval,
} from '@/services/reservation-availability';
import {FirestoreServiceError} from '@/services/errors';

type Changes = UpdateReservationInput | UpdateServiceReservationInput;
type CreateData = CreateReservationInput | CreateServiceReservationInput;
interface TableLock {
    organizationId: string;
    venueId: string;
    revision: number;
    lastReservationId: string;
    entries: Record<string, TableBookingInterval>;
}

function storedFields(data: CreateData | Changes): Record<string, unknown> {
    const result: Record<string, unknown> = {...data};

    for (const key of ['startsAt', 'endsAt'] as const) {
        if (key in result) {
            if (key === 'endsAt' && (result[key] === null || result[key] === undefined)) {
                result[key] = null;
                continue;
            }
            const date = new Date(String(result[key]));

            if (!Number.isFinite(date.getTime())) throw new FirestoreServiceError('reservation/invalid-time', 'Invalid booking time');
            result[key] = Timestamp.fromDate(date);
        }
    }

    return result;
}

function validateServiceBooking(reservation: ScheduleReservation): void {
    if (reservation.bookingType !== 'service') return;
    const start = Date.parse(reservation.startsAt);
    const end = reservation.endsAt ? Date.parse(reservation.endsAt) : null;

    if (!/^\d{4}-\d{2}-\d{2}$/.test(reservation.serviceDate) || !Number.isFinite(start) || (end !== null && (!Number.isFinite(end) || end <= start))) {
        throw new FirestoreServiceError('reservation/invalid-time', 'A valid service date and booking interval are required');
    }

    if (!Number.isInteger(reservation.guestsCount) || reservation.guestsCount < 1) {
        throw new FirestoreServiceError('reservation/invalid-guests', 'Guest count must be at least one');
    }
}

/** Gives a table to a booking that has none yet: of this event, or of the restaurant without an `eventId`. */
export interface AssignScheduledScope {
    organizationId: string;
    venueId: string;
    eventId?: string;
}

/**
 * All table assignments share a lock document. Transactions serialize concurrent
 * changes to the same table, including changes made by the event workflow.
 */
export async function writeReservationAtomically(
    request: {create: CreateData} | {id: string; changes: Changes; assignScheduled?: AssignScheduledScope;
        assignExisting?: {organizationId: string; venueId: string; originalTableId: string | null}} | {id: string; remove: true}
): Promise<string> {
    const ref = 'create' in request ? doc(collection(db, 'reservations')) : doc(db, 'reservations', request.id);

    return runTransaction(db, async (transaction) => {
        let operation = request;
        const snapshot = 'create' in operation ? null : await transaction.get(ref);

        if (snapshot && !snapshot.exists()) throw new FirestoreServiceError('reservation/not-found', 'Reservation not found');
        const before = snapshot?.exists()
            ? formatDocumentDates({id: ref.id, ...snapshot.data()}) as ScheduleReservation : null;

        // Completing a restaurant booking releases only its own table assignment.
        if ('create' in operation && 'serviceDate' in operation.create && operation.create.status === 'completed') {
            operation = {...operation, create: {...operation.create, tableId: null}};
        } else if ('changes' in operation && before?.bookingType === 'service' && operation.changes.status === 'completed') {
            operation = {...operation, changes: {...operation.changes, tableId: null}};
        }

        if ('changes' in operation && operation.assignScheduled) {
            const scope = operation.assignScheduled;

            const isExpectedKind = before?.bookingType === 'service' ? !scope.eventId : Boolean(scope.eventId) && before?.eventId === scope.eventId;

            if (!before || !isExpectedKind || before.organizationId !== scope.organizationId ||
                before.venueId !== scope.venueId || before.tableId ||
                !ACTIVE_RESERVATION_STATUSES.includes(before.status)) {
                throw new FirestoreServiceError('reservation/not-available', 'This scheduled reservation is no longer available for assignment.');
            }
        }

        if ('changes' in operation && operation.assignExisting) {
            const scope = operation.assignExisting;

            if (!before || before.bookingType !== 'service' || before.organizationId !== scope.organizationId ||
                before.venueId !== scope.venueId || (before.tableId ?? null) !== scope.originalTableId ||
                !ACTIVE_RESERVATION_STATUSES.includes(before.status)) {
                throw new FirestoreServiceError('reservation/not-available', 'This reservation is no longer available for assignment.');
            }
        }

        const after = 'remove' in operation ? null : {
            ...before,
            ...('create' in operation ? {status: 'pending'} : {}),
            ...('create' in operation ? operation.create : operation.changes),
            ...('create' in operation && 'serviceDate' in operation.create ? {bookingType: 'service'} : {}),
            id: ref.id,
        } as ScheduleReservation;

        if (after) validateServiceBooking(after);
        const scope = after ?? before;

        if (!scope?.organizationId || !scope.venueId) throw new FirestoreServiceError('reservation/invalid-scope', 'Venue and organization are required');
        const tableIds = [...new Set([before?.tableId, after?.tableId].filter((id): id is string => !!id))];
        const locks = new Map<string, TableLock>();
        const bookingsByTable = new Map<string, ScheduleReservation[]>();
        const now = Date.now();
        let venue: Venue | null = null;

        if (tableIds.length) {
            const venueSnapshot = await transaction.get(doc(db, 'venues', scope.venueId));

            if (!venueSnapshot.exists() || venueSnapshot.data().organizationId !== scope.organizationId) {
                throw new FirestoreServiceError('reservation/invalid-scope', 'Venue does not belong to this organization');
            }
            venue = {id: venueSnapshot.id, ...venueSnapshot.data()} as Venue;
        }

        // An event booking keeps its table for as long as its event runs, so the event itself decides.
        const events = new Map<string, Event | null>();
        const eventOf = (booking: ScheduleReservation) => booking.bookingType === 'service' ? null : events.get(booking.eventId);
        const intervalOf = async (booking: ScheduleReservation): Promise<TableBookingInterval | null> => {
            const eventId = booking.bookingType === 'service' ? null : booking.eventId;

            if (eventId && !events.has(eventId)) {
                const eventSnapshot = await transaction.get(doc(db, 'events', eventId));
                events.set(eventId, eventSnapshot.exists() ? formatDocumentDates({id: eventId, ...eventSnapshot.data()}) as Event : null);
            }

            return bookingInterval(booking, venue!, eventOf(booking));
        };

        for (const tableId of tableIds) {
            const table = await transaction.get(doc(db, 'tables', tableId));

            if (!table.exists() || table.data().venueId !== scope.venueId) {
                throw new FirestoreServiceError('reservation/invalid-table', 'Table does not belong to this venue');
            }

            if (after?.bookingType === 'service' && after.tableId === tableId && after.guestsCount > table.data().capacity) {
                throw new FirestoreServiceError('reservation/capacity', 'Guest count exceeds table capacity');
            }
            const lockSnapshot = await transaction.get(doc(db, 'reservationTableLocks', tableId));

            if (lockSnapshot.exists()) {
                const lock = lockSnapshot.data() as TableLock;

                if (lock.organizationId !== scope.organizationId || lock.venueId !== scope.venueId) {
                    throw new FirestoreServiceError('reservation/invalid-scope', 'Table lock scope mismatch');
                }
                // Older locks lack service dates and status. Rebuild entries from their
                // authoritative documents so release and occupancy remain accurate.
                const bookings: ScheduleReservation[] = [];

                for (const id of Object.keys(lock.entries)) {
                    const bookingSnapshot = await transaction.get(doc(db, 'reservations', id));

                    if (!bookingSnapshot.exists()) continue;
                    const booking = formatDocumentDates({id, ...bookingSnapshot.data()}) as ScheduleReservation;

                    if (booking.tableId === tableId && await intervalOf(booking)) bookings.push(booking);
                }
                bookingsByTable.set(tableId, bookings);
                locks.set(tableId, {...lock, entries: {...lock.entries}});
            } else {
                // Seed once from legacy records. A concurrent new writer also reads
                // this missing lock, so the transaction retries if it creates it.
                const existing = await getDocs(query(collection(db, 'reservations'),
                    where('organizationId', '==', scope.organizationId), where('venueId', '==', scope.venueId)));
                const entries: Record<string, TableBookingInterval> = {};
                const bookings: ScheduleReservation[] = [];

                for (const item of existing.docs) {
                    const booking = formatDocumentDates({id: item.id, ...item.data()}) as ScheduleReservation;

                    if (booking.tableId !== tableId) continue;
                    const interval = await intervalOf(booking);

                    if (interval) {
                        entries[item.id] = interval;
                        bookings.push(booking);
                    }
                }
                locks.set(tableId, {organizationId: scope.organizationId, venueId: scope.venueId, revision: 0, lastReservationId: ref.id, entries});
                bookingsByTable.set(tableId, bookings);
            }
        }

        for (const [tableId, lock] of locks) {
            delete lock.entries[ref.id];

            if (after?.tableId === tableId) {
                const interval = await intervalOf(after);

                if (interval) {
                    const others = (bookingsByTable.get(tableId) ?? []).filter((other) => other.id !== ref.id);
                    // A booking that keeps its table and time takes nothing new. Checking in must work even when
                    // it already overlaps another one, for instance after the event moved. Guests who come after
                    // their table was given up have to ask for it again.
                    const held = before?.tableId === tableId ? await intervalOf(before) : null;
                    const isUnchanged = held !== null && holdsSameTime(held, interval) && keepsTable(before!, venue!, now, eventOf(before!));
                    const wanted = requestedInterval(after, venue!, now, eventOf(after)) ?? interval;

                    if (!isUnchanged && others.some((other) => isTableTaken(other, wanted, venue!, now, eventOf(other)))) {
                        throw new FirestoreServiceError('reservation/table-conflict', 'This table is already reserved during that time.');
                    }

                    lock.entries[ref.id] = interval;
                }
            }
        }

        // All transaction reads precede writes.
        for (const [tableId, lock] of locks) {
            transaction.set(doc(db, 'reservationTableLocks', tableId), {...lock, revision: lock.revision + 1, lastReservationId: ref.id});
        }

        if ('create' in operation) {
            const fields = storedFields(operation.create);
            fields.status ??= 'pending';

            if ('serviceDate' in operation.create) fields.bookingType = 'service';
            transaction.set(ref, {...fields, createdAt: serverTimestamp(), updatedAt: serverTimestamp()});
        } else if ('remove' in operation) {
            transaction.delete(ref);
        } else {
            transaction.update(ref, {...storedFields(operation.changes), updatedAt: serverTimestamp()});
        }

        return ref.id;
    });
}

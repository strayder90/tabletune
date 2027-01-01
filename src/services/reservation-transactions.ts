import {collection, doc, query, runTransaction, serverTimestamp, Timestamp, where} from 'firebase/firestore';
import type {DocumentReference} from 'firebase/firestore';

import {db} from '@/firebase/firebase';
import {getDoc, getDocs} from '@/services/timedReads';
import type {CreateReservationInput, CreateServiceReservationInput, Event, ScheduleReservation, UpdateReservationInput, UpdateServiceReservationInput, Venue} from '@/types/firestore';
import {formatDocumentDates} from '@/utils/date-utils';
import {
    ACTIVE_RESERVATION_STATUSES, bookingInterval, holdsSameTime, isTableTaken, keepsTable, requestedInterval, withoutUnclaimedTable,
    type TableBookingInterval,
} from '@/services/reservation-availability';
import {ownChanges} from '@/services/ownChanges';
import {FirestoreServiceError, isConnectionError, isPermissionDeniedError, mapToFirestoreServiceError, UNCONFIRMED_CODE} from '@/services/errors';
import {getEventWindow, isGuestPresent} from '@/utils/operations';

type Changes = UpdateReservationInput | UpdateServiceReservationInput;
type CreateData = CreateReservationInput | CreateServiceReservationInput;
interface TableLock {
    organizationId: string;
    venueId: string;
    revision: number;
    lastReservationId: string;
    entries: Record<string, TableBookingInterval>;
}

/** Nobody keeps a table longer than until the next opening, so days later a booking no longer matters to anyone. */
const LONG_OVER_MS = 3 * 24 * 3_600_000;

const toReservation = (id: string, data: object) => formatDocumentDates({...data, id}) as ScheduleReservation;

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

/** What to write to a booking whose guests did not come in time, so that the stored one also leaves its table. */
function changesOfUnclaimed(stored: ScheduleReservation, changes: Changes, seen?: ScheduleReservation): Changes {
    // The form was opened before the guests were too late, and still shows their table.
    if (seen?.tableId && seen.tableId === stored.tableId) return {tableId: stored.tableId, status: stored.status, ...changes};

    // Guests who come after all ask for the table they had.
    if (isGuestPresent(changes) && changes.tableId === undefined) return {...changes, tableId: stored.tableId};

    // Back at the same table a pending booking stays pending, which means the same: whoever only assigns tables may not change more.
    if (changes.tableId === stored.tableId && changes.status === 'confirmed' && stored.status === 'pending') return {...changes, status: 'pending'};

    return {tableId: null, status: 'waiting', ...changes};
}

/** Leaves out what was not changed in the form, see `ownChanges`. Guests who are to sit down need the table the form shows. */
function changesOfForm(changes: Changes, seen: ScheduleReservation, stored: ScheduleReservation, before: ScheduleReservation): Changes {
    const {status} = changes;
    const needsTable = status !== undefined && status !== seen.status && status !== 'waiting' && ACTIVE_RESERVATION_STATUSES.includes(status);

    return ownChanges(changes, seen, [stored, before], needsTable && changes.tableId && !stored.tableId ? ['tableId'] : []);
}

/** Gives a table to a booking that has none yet: of this event, or of the restaurant without an `eventId`. */
export interface AssignScheduledScope {
    organizationId: string;
    venueId: string;
    eventId?: string;
}

/** A booking before and after a save. `null` where there is none: before it was made, and after it was deleted. */
export interface SavedReservation {
    id: string;
    before: ScheduleReservation | null;
    after: ScheduleReservation | null;
}

const observers = new Set<(saved: SavedReservation) => void>();

/**
 * Tells about every booking that the database has accepted from this device, before the save itself returns. Hears only of saves
 * that start from now on: one of somebody who has just signed out is not for the next person. Returns how to stop.
 */
export function observeSavedReservations(observer: (saved: SavedReservation) => void): () => void {
    observers.add(observer);

    return () => { observers.delete(observer); };
}

type WriteRequest = {create: CreateData} | {id: string; changes: Changes; assignScheduled?: AssignScheduledScope;
    /** The booking as the form showed it. With it, what a colleague saved meanwhile is kept. */
    seen?: ScheduleReservation;
    assignExisting?: {organizationId: string; venueId: string; originalTableId: string | null}} | {id: string; free: true} | {id: string; remove: true};

const isRefusal = (error: unknown) => isPermissionDeniedError(mapToFirestoreServiceError(error, ''));

/** How often a table is looked at again when others keep booking it at the same moment. */
const MAX_ATTEMPTS = 5;

/** Whether somebody else wrote to one of these tables since. A table that cannot be read counts as unchanged. */
async function hasChangedSince(revisions: ReadonlyMap<string, number>): Promise<boolean> {
    try {
        const locks = await Promise.all([...revisions.keys()].map((tableId) => getDoc(doc(db, 'reservationTableLocks', tableId))));

        return locks.some((lock) => (lock.data()?.revision ?? 0) !== revisions.get(lock.id));
    } catch {
        return false;
    }
}

/** A new booking that the database may or may not have. Its id tells them apart later, see `findUnconfirmedReservation`. */
export class UnconfirmedReservationError extends FirestoreServiceError {
    public readonly reservationId: string;

    public constructor(reservationId: string) {
        super(UNCONFIRMED_CODE, 'The database did not confirm the new reservation.');
        this.reservationId = reservationId;
    }
}

/** Asks the database whether it has this new booking. Whoever may not see it did not make it. Without an answer it fails. */
async function findCreated(ref: DocumentReference): Promise<SavedReservation | null> {
    try {
        const snapshot = await getDoc(ref);

        return snapshot.exists() ? {id: ref.id, before: null, after: toReservation(ref.id, snapshot.data())} : null;
    } catch (error: unknown) {
        if (isPermissionDeniedError(mapToFirestoreServiceError(error, ''))) return null;

        throw new UnconfirmedReservationError(ref.id);
    }
}

/**
 * A line that breaks right after the database took a change looks like a failure. For a new booking, trying again would book twice,
 * so the database is asked once whether it has it. Firestore's own second try can also end in a refusal then, because it changes a
 * booking that somebody may only create. Nothing is in doubt as long as the change was not sent.
 */
async function settleFailure(
    ref: DocumentReference, request: WriteRequest, error: unknown, isSent: boolean, wasSentBefore: boolean
): Promise<SavedReservation> {
    const isLost = isConnectionError(mapToFirestoreServiceError(error, ''));

    if ('create' in request && (wasSentBefore || (isSent && (isLost || isRefusal(error))))) {
        const created = await findCreated(ref);

        if (created) return created;
    } else if (isSent && isLost) {
        throw new FirestoreServiceError(UNCONFIRMED_CODE, 'The database did not confirm the change of the reservation.');
    }

    throw error;
}

function report(saved: SavedReservation, listening: Iterable<(saved: SavedReservation) => void>): void {
    for (const observer of listening) {
        try {
            observer(saved);
        } catch { /* The booking is made. Reported as failed, it would be made a second time. */ }
    }
}

/** Looks again for a new booking that the database did not confirm. True when it is there after all. */
export async function findUnconfirmedReservation(reservationId: string): Promise<boolean> {
    const created = await findCreated(doc(db, 'reservations', reservationId));

    if (created) report(created, observers);

    return created !== null;
}

/**
 * All table assignments share a lock document. Transactions serialize concurrent
 * changes to the same table, including changes made by the event workflow.
 *
 * When two people take one table at the same moment, the rules refuse the second write, because it counts on from a lock
 * that is no longer the latest. That says nothing about their permissions: a second look finds the booking of the other
 * one, or that the table is still free at this time.
 */
export async function writeReservationAtomically(request: WriteRequest): Promise<string> {
    const ref = 'create' in request ? doc(collection(db, 'reservations')) : doc(db, 'reservations', request.id);
    const listening = [...observers];

    // A booking of an earlier attempt can be there after all, whatever the last one says.
    let wasSent = false;

    for (let attempt = 1; ; attempt += 1) {
        const progress: Progress = {revisions: new Map(), isSent: false};

        let saved: SavedReservation;

        try {
            saved = await writeOnce(ref, request, progress);
        } catch (error: unknown) {
            if (isRefusal(error) && attempt < MAX_ATTEMPTS && await hasChangedSince(progress.revisions)) {
                wasSent ||= progress.isSent;
                continue;
            }

            saved = await settleFailure(ref, request, error, progress.isSent, wasSent);
        }

        report(saved, listening);

        return saved.id;
    }
}

/** What an attempt takes down while it runs. */
interface Progress {
    /** Which version of each table it counted on. */
    revisions: Map<string, number>;
    /** The change went out to the database, so from now on a lost answer leaves it open whether it was saved. */
    isSent: boolean;
}

async function writeOnce(ref: DocumentReference, request: WriteRequest, progress: Progress): Promise<SavedReservation> {
    return runTransaction(db, async (transaction) => {
        const snapshot = 'create' in request ? null : await transaction.get(ref);

        if (snapshot && !snapshot.exists()) throw new FirestoreServiceError('reservation/not-found', 'Reservation not found');
        const now = Date.now();
        const stored = snapshot?.exists() ? toReservation(ref.id, snapshot.data()) : null;
        // Guests who did not come have lost their table, although nobody wrote that down yet.
        const before = stored && withoutUnclaimedTable(stored, now);

        if ('free' in request && !ACTIVE_RESERVATION_STATUSES.includes(before!.status)) {
            throw new FirestoreServiceError('reservation/not-available', 'This reservation no longer has a table.');
        }

        // Free: guests who sat there have left, all others go back to the waiting list. Decided on what is stored now.
        let operation = !('free' in request) ? request : {id: request.id, changes: isGuestPresent(before!)
            ? {status: 'completed' as const} : {status: 'waiting' as const, tableId: null}};

        const seen = 'changes' in request ? request.seen : undefined;

        if (seen && 'changes' in operation) {
            operation = {...operation, changes: changesOfForm(operation.changes, seen, stored!, before!)};
        }

        if (before !== stored && 'changes' in operation) {
            operation = {...operation, changes: changesOfUnclaimed(stored!, operation.changes, seen)};
        }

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
        const tableIds = [...new Set([stored?.tableId, after?.tableId].filter((id): id is string => !!id))];
        const locks = new Map<string, TableLock>();
        const bookingsByTable = new Map<string, ScheduleReservation[]>();
        let venue: Venue | null = null;
        // None of these needs the answer of another one, so they are asked for together. Below they are looked at in order, and
        // the first problem is the one that is reported: a later one must not turn up as an unhandled error meanwhile.
        const ask = (path: string, id: string) => {
            const answer = transaction.get(doc(db, path, id));

            answer.catch(() => undefined);

            return answer;
        };
        const venueRead = tableIds.length ? ask('venues', scope.venueId) : null;
        const tableReads = tableIds.map((tableId) => ({tableId, tableRead: ask('tables', tableId), lockRead: ask('reservationTableLocks', tableId)}));
        // An event booking keeps its table for as long as its event runs, so the event itself decides.
        const events = new Map<string, Event | null>();
        const loadEvents = async (bookings: readonly {eventId?: string | null}[]) => {
            const missing = [...new Set(bookings.map(({eventId}) => eventId))].filter((id): id is string => Boolean(id) && !events.has(id!));

            await Promise.all(missing.map(async (id) => {
                const eventSnapshot = await ask('events', id);
                events.set(id, eventSnapshot.exists() ? formatDocumentDates({id, ...eventSnapshot.data()}) as Event : null);
            }));
        };
        const ownEvents = loadEvents([before, after].filter((booking) => booking?.tableId).map((booking) => ({eventId: booking?.eventId})));

        ownEvents.catch(() => undefined);

        if (venueRead) {
            const venueSnapshot = await venueRead;

            if (!venueSnapshot.exists() || venueSnapshot.data().organizationId !== scope.organizationId) {
                throw new FirestoreServiceError('reservation/invalid-scope', 'Venue does not belong to this organization');
            }
            venue = {id: venueSnapshot.id, ...venueSnapshot.data()} as Venue;
        }

        const eventOf = (booking: ScheduleReservation) => booking.bookingType === 'service' ? null : events.get(booking.eventId);
        const intervalOf = (booking: ScheduleReservation) => bookingInterval(booking, venue!, eventOf(booking));
        /**
         * Bookings that nobody closed stay in the lock forever. Reading them all again would make every new booking of a
         * busy table slower than the last. A day-to-day entry is as new as its booking; an event may have moved since.
         */
        const isLongOver = ({kind, eventId, end, serviceDate}: TableBookingInterval): boolean => {
            const event = eventId ? events.get(eventId) : null;
            const lastEnd = event ? getEventWindow(event, venue!)?.end ?? null : end;

            return (kind === 'event' || Boolean(serviceDate)) && lastEnd !== null && lastEnd < now - LONG_OVER_MS;
        };

        await ownEvents;

        for (const {tableId, tableRead, lockRead} of tableReads) {
            const table = await tableRead;

            if (!table.exists() || table.data().venueId !== scope.venueId) {
                throw new FirestoreServiceError('reservation/invalid-table', 'Table does not belong to this venue');
            }

            if (after?.bookingType === 'service' && after.tableId === tableId && after.guestsCount > table.data().capacity) {
                throw new FirestoreServiceError('reservation/capacity', 'Guest count exceeds table capacity');
            }
            const lockSnapshot = await lockRead;

            if (lockSnapshot.exists()) {
                const lock = lockSnapshot.data() as TableLock;

                if (lock.organizationId !== scope.organizationId || lock.venueId !== scope.venueId) {
                    throw new FirestoreServiceError('reservation/invalid-scope', 'Table lock scope mismatch');
                }
                await loadEvents(Object.values(lock.entries));
                // Older locks lack service dates and status. Rebuild entries from their
                // authoritative documents so release and occupancy remain accurate.
                const open = Object.keys(lock.entries).filter((id) => !isLongOver(lock.entries[id]!));
                const snapshots = await Promise.all(open.map((id) => transaction.get(doc(db, 'reservations', id))));
                const bookings = snapshots.filter((item) => item.exists())
                    .map((item) => toReservation(item.id, item.data()))
                    .filter((booking) => booking.tableId === tableId);

                await loadEvents(bookings);
                bookingsByTable.set(tableId, bookings.filter(intervalOf));
                locks.set(tableId, {...lock, entries: {...lock.entries}});
            } else {
                // Seed once from legacy records. A concurrent new writer also reads
                // this missing lock, so the transaction retries if it creates it.
                const existing = await getDocs(query(collection(db, 'reservations'),
                    where('organizationId', '==', scope.organizationId), where('venueId', '==', scope.venueId), where('tableId', '==', tableId)));
                const entries: Record<string, TableBookingInterval> = {};
                const bookings: ScheduleReservation[] = [];
                const records = existing.docs.map((item) => toReservation(item.id, item.data()));

                await loadEvents(records);

                for (const booking of records) {
                    const interval = intervalOf(booking);

                    if (interval && !isLongOver(interval)) {
                        entries[booking.id] = interval;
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
                const interval = intervalOf(after);

                if (interval) {
                    const others = (bookingsByTable.get(tableId) ?? []).filter((other) => other.id !== ref.id);
                    // A booking that keeps its table and time takes nothing new. Checking in must work even when
                    // it already overlaps another one, for instance after the event moved. Guests who come after
                    // their table was given up have to ask for it again.
                    const held = before?.tableId === tableId ? intervalOf(before) : null;
                    const isUnchanged = held !== null && holdsSameTime(held, interval) && keepsTable(before!, venue!, now, eventOf(before!));
                    const wanted = requestedInterval(after, venue!, now, eventOf(after)) ?? interval;

                    if (!isUnchanged && others.some((other) => isTableTaken(other, wanted, venue!, now, eventOf(other)))) {
                        throw new FirestoreServiceError('reservation/table-conflict', 'This table is already reserved during that time.');
                    }

                    lock.entries[ref.id] = interval;
                }
            }
        }

        const {revisions} = progress;

        revisions.clear();

        // All transaction reads precede writes.
        for (const [tableId, lock] of locks) {
            revisions.set(tableId, lock.revision);
            transaction.set(doc(db, 'reservationTableLocks', tableId), {...lock, revision: lock.revision + 1, lastReservationId: ref.id});
        }

        progress.isSent = true;

        if ('remove' in operation) {
            transaction.delete(ref);

            return {id: ref.id, before: stored, after: null};
        }

        const fields = storedFields('create' in operation ? operation.create : operation.changes);
        // The server gives the new version its time and does not tell it. Until somebody reads the booking, this is about when it was.
        const about = new Date(now).toISOString();

        if ('create' in operation) {
            fields.status ??= 'pending';

            if ('serviceDate' in operation.create) fields.bookingType = 'service';
            transaction.set(ref, {...fields, createdAt: serverTimestamp(), updatedAt: serverTimestamp()});
        } else {
            transaction.update(ref, {...fields, updatedAt: serverTimestamp()});
        }

        return {id: ref.id, before: stored, after: toReservation(ref.id, {createdAt: about, ...stored, ...fields, updatedAt: about})};
    });
}

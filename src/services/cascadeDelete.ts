import {collection, doc, limit, query, startAfter, where, writeBatch} from 'firebase/firestore';
import type {DocumentReference, Query, QueryDocumentSnapshot} from 'firebase/firestore';

import {db} from '@/firebase/firebase';
import {FirestoreServiceError, isFirestoreServiceError, isPermissionDeniedError, mapToFirestoreServiceError} from '@/services/errors';
import {writeReservationAtomically} from '@/services/reservation-transactions';
import {getDoc, getDocs} from '@/services/timedReads';

/** Firestore takes 500 writes at once, and a table brings its lock along. */
const PAGE_SIZE = 200;

function isRefused(error: unknown): boolean {
    return isPermissionDeniedError(mapToFirestoreServiceError(error, ''));
}

async function forEachPage(source: Query, handle: (_docs: QueryDocumentSnapshot[]) => Promise<void>): Promise<void> {
    let page = await getDocs(query(source, limit(PAGE_SIZE)));

    while (page.docs.length > 0) {
        await handle(page.docs);

        if (page.docs.length < PAGE_SIZE) return;

        page = await getDocs(query(source, startAfter(page.docs.at(-1)), limit(PAGE_SIZE)));
    }
}

async function deleteTogether(references: DocumentReference[]): Promise<void> {
    const batch = writeBatch(db);

    references.forEach((reference) => batch.delete(reference));
    await batch.commit();
}

/**
 * Saved event floors and table locks may be deleted by the owner only. For a team member who may delete the rest they
 * stay behind, where they have no effect without their event or table.
 */
async function deleteWithExtras(references: DocumentReference[], ownerOnly: DocumentReference[]): Promise<void> {
    try {
        await deleteTogether([...references, ...ownerOnly]);
    } catch (error: unknown) {
        if (!isRefused(error)) throw error;

        if (references.length > 0) await deleteTogether(references);
    }
}

async function deleteBooking(id: string): Promise<void> {
    try {
        await writeReservationAtomically({id, remove: true});
    } catch (error: unknown) {
        // Somebody else was faster.
        if (!isFirestoreServiceError(error) || error.code !== 'reservation/not-found') throw error;
    }
}

/** One after another for each table, because all bookings of a table share its lock. */
async function deleteBookingsOneByOne(bookings: QueryDocumentSnapshot[]): Promise<void> {
    const idsByTable = new Map<string | null, string[]>();

    for (const booking of bookings) {
        const tableId: string | null = booking.data().tableId ?? null;

        idsByTable.set(tableId, [...(idsByTable.get(tableId) ?? []), booking.id]);
    }

    // Checked before anything is deleted: the rules can't update the lock of a table that is gone.
    const tableIds = [...idsByTable.keys()].filter((id): id is string => Boolean(id));
    const tables = await Promise.all(tableIds.map((id) => getDoc(doc(db, 'tables', id))));

    if (tables.some((table) => !table.exists())) {
        throw new FirestoreServiceError('reservation/invalid-table', 'A reservation is on a table that no longer exists. Only the owner can delete this.');
    }

    await Promise.all([...idsByTable.values()].map(async (ids) => {
        for (const id of ids) await deleteBooking(id);
    }));
}

async function deleteBookings(source: Query): Promise<void> {
    await forEachPage(source, async (bookings) => {
        try {
            await deleteTogether(bookings.map(({ref}) => ref));
        } catch (error: unknown) {
            // Only the owner may delete bookings without updating the lock of each table.
            if (!isRefused(error)) throw error;

            await deleteBookingsOneByOne(bookings);
        }
    });
}

/** Deletes an event, its bookings and its saved floor. The event goes last, so an interrupted delete can be repeated. */
export async function deleteEventWithContents(eventRef: DocumentReference, organizationId: string): Promise<void> {
    const ofEvent = (name: string) => query(
        collection(db, name), where('organizationId', '==', organizationId), where('eventId', '==', eventRef.id)
    );

    await deleteBookings(ofEvent('reservations'));

    const floors = await getDocs(ofEvent('eventFloorMaps'));

    await deleteWithExtras([eventRef], floors.docs.map(({ref}) => ref));
}

/**
 * Deletes a venue, its bookings, events, floors and tables. The venue goes last, so an interrupted delete can be
 * repeated. Guests, team members and the activity log belong to the organization and stay.
 */
export async function deleteVenueWithContents(venueRef: DocumentReference, organizationId: string): Promise<void> {
    const ofVenue = (name: string) => query(
        collection(db, name), where('organizationId', '==', organizationId), where('venueId', '==', venueRef.id)
    );
    const deleteAll = (docs: QueryDocumentSnapshot[]) => deleteTogether(docs.map(({ref}) => ref));

    await deleteBookings(ofVenue('reservations'));
    await forEachPage(ofVenue('eventFloorMaps'), (docs) => deleteWithExtras([], docs.map(({ref}) => ref)));
    await forEachPage(ofVenue('events'), deleteAll);
    // Tables carry no organization of their own.
    await forEachPage(query(collection(db, 'tables'), where('venueId', '==', venueRef.id)), (tables) => deleteWithExtras(
        tables.map(({ref}) => ref),
        tables.map(({id}) => doc(db, 'reservationTableLocks', id))
    ));
    await forEachPage(ofVenue('floorMaps'), deleteAll);
    await deleteTogether([venueRef]);
}

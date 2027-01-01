import {collection, doc, limit, query, startAfter, where, writeBatch} from 'firebase/firestore';
import type {DocumentReference, Query, QueryDocumentSnapshot} from 'firebase/firestore';

import {db} from '@/firebase/firebase';
import {FirestoreServiceError, isFirestoreServiceError, isPermissionDeniedError, mapToFirestoreServiceError, RefusedError} from '@/services/errors';
import {writeReservationAtomically} from '@/services/reservation-transactions';
import {confirmWrite, getDoc, getDocs} from '@/services/timedReads';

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

/** Becomes true with the first thing that is gone. */
interface Progress {
    hasDeleted: boolean;
}

/** A deletion of many steps that stops halfway has not failed: a part is gone, and only repeating it brings the rest in order. */
async function inSteps(run: (progress: Progress) => Promise<void>): Promise<void> {
    const progress = {hasDeleted: false};

    try {
        await run(progress);
    } catch (error: unknown) {
        throw progress.hasDeleted ? new FirestoreServiceError('deletion/incomplete', 'Only a part was deleted.') : error;
    }
}

async function deleteTogether(references: DocumentReference[], progress: Progress): Promise<void> {
    const batch = writeBatch(db);

    references.forEach((reference) => batch.delete(reference));
    await confirmWrite(batch.commit());
    progress.hasDeleted = true;
}

/**
 * Saved event floors and table locks may be deleted by the owner only. For a team member who may delete the rest they
 * stay behind, where they have no effect without their event or table.
 */
async function deleteWithExtras(references: DocumentReference[], ownerOnly: DocumentReference[], progress: Progress): Promise<void> {
    try {
        await deleteTogether([...references, ...ownerOnly], progress);
    } catch (error: unknown) {
        if (!isRefused(error)) throw error;

        if (references.length > 0) await deleteTogether(references, progress);
    }
}

async function deleteBooking(id: string, progress: Progress): Promise<void> {
    try {
        await writeReservationAtomically({id, remove: true});
        progress.hasDeleted = true;
    } catch (error: unknown) {
        // Somebody else was faster.
        if (!isFirestoreServiceError(error) || error.code !== 'reservation/not-found') throw error;
    }
}

/** One after another for each table, because all bookings of a table share its lock. */
async function deleteBookingsOneByOne(bookings: QueryDocumentSnapshot[], progress: Progress): Promise<void> {
    const idsByTable = new Map<string | null, string[]>();

    for (const booking of bookings) {
        const tableId: string | null = booking.data().tableId ?? null;

        idsByTable.set(tableId, [...(idsByTable.get(tableId) ?? []), booking.id]);
    }

    // Checked before anything is deleted: the rules can't update the lock of a table that is gone.
    const tableIds = [...idsByTable.keys()].filter((id): id is string => Boolean(id));
    const tables = await Promise.all(tableIds.map((id) => getDoc(doc(db, 'tables', id))));

    if (tables.some((table) => !table.exists())) {
        throw new RefusedError('reservation/invalid-table', 'A reservation is on a table that no longer exists. Only the owner can delete this.');
    }

    await Promise.all([...idsByTable.values()].map(async (ids) => {
        for (const id of ids) await deleteBooking(id, progress);
    }));
}

async function deleteBookings(source: Query, progress: Progress): Promise<void> {
    await forEachPage(source, async (bookings) => {
        try {
            await deleteTogether(bookings.map(({ref}) => ref), progress);
        } catch (error: unknown) {
            // Only the owner may delete bookings without updating the lock of each table.
            if (!isRefused(error)) throw error;

            await deleteBookingsOneByOne(bookings, progress);
        }
    });
}

/** Deletes an event, its bookings and its saved floor. The event goes last, so an interrupted delete can be repeated. */
export async function deleteEventWithContents(eventRef: DocumentReference, organizationId: string): Promise<void> {
    const ofEvent = (name: string) => query(
        collection(db, name), where('organizationId', '==', organizationId), where('eventId', '==', eventRef.id)
    );

    await inSteps(async (progress) => {
        await deleteBookings(ofEvent('reservations'), progress);

        const floors = await getDocs(ofEvent('eventFloorMaps'));

        await deleteWithExtras([eventRef], floors.docs.map(({ref}) => ref), progress);
    });
}

async function deleteVenueInSteps(venueRef: DocumentReference, organizationId: string, progress: Progress): Promise<void> {
    const ofVenue = (name: string) => query(
        collection(db, name), where('organizationId', '==', organizationId), where('venueId', '==', venueRef.id)
    );
    const deleteAll = (docs: QueryDocumentSnapshot[]) => deleteTogether(docs.map(({ref}) => ref), progress);

    await deleteBookings(ofVenue('reservations'), progress);
    await forEachPage(ofVenue('eventFloorMaps'), (docs) => deleteWithExtras([], docs.map(({ref}) => ref), progress));
    await forEachPage(ofVenue('events'), deleteAll);
    // Tables carry no organization of their own.
    await forEachPage(query(collection(db, 'tables'), where('venueId', '==', venueRef.id)), (tables) => deleteWithExtras(
        tables.map(({ref}) => ref),
        tables.map(({id}) => doc(db, 'reservationTableLocks', id)),
        progress
    ));
    await forEachPage(ofVenue('floorMaps'), deleteAll);
    await deleteTogether([venueRef], progress);
}

/**
 * Deletes a venue, its bookings, events, floors and tables. The venue goes last, so an interrupted delete can be
 * repeated. Guests, team members and the activity log belong to the organization and stay.
 */
export async function deleteVenueWithContents(venueRef: DocumentReference, organizationId: string): Promise<void> {
    await inSteps((progress) => deleteVenueInSteps(venueRef, organizationId, progress));
}

/** What carries the id of its organization, besides the venues and the people. */
const ORGANIZATION_COLLECTIONS = [
    'reservations', 'eventFloorMaps', 'events', 'floorMaps', 'guestProfiles', 'activity_logs', 'roles',
] as const;

async function deleteOrganizationInSteps(organizationRef: DocumentReference, progress: Progress): Promise<void> {
    const ofOrganization = (name: string) => query(collection(db, name), where('organizationId', '==', organizationRef.id));
    const deleteAll = (docs: QueryDocumentSnapshot[]) => deleteTogether(docs.map(({ref}) => ref), progress);

    await forEachPage(ofOrganization('venues'), async (venues) => {
        for (const {ref} of venues) await deleteVenueInSteps(ref, organizationRef.id, progress);
    });
    await Promise.all(ORGANIZATION_COLLECTIONS.map((name) => forEachPage(ofOrganization(name), deleteAll)));
    // An admin of TableTune who also belongs to this organization must not lose their access.
    await forEachPage(ofOrganization('users'), (users) => deleteAll(users.filter((user) => user.data().role !== 'super_admin')));
    // After the people: a paused owner can still write to us for as long as their profile exists.
    await forEachPage(ofOrganization('supportMessages'), deleteAll);

    // The form from the website still holds the name and email of the owner. Its time was copied when it was approved.
    const requestedAt = (await getDoc(organizationRef)).data()?.requestedAt;
    const requests = requestedAt
        ? (await getDocs(query(collection(db, 'registrationRequests'), where('createdAt', '==', requestedAt)))).docs
        : [];

    await deleteTogether([...requests.filter((request) => request.data().status === 'approved').map(({ref}) => ref), organizationRef], progress);
}

/**
 * Deletes a customer with everything the app stores about them, for the admin of TableTune only. The organization goes
 * last, so an interrupted delete can be repeated. The payments stay, and so do the logins, which only a server can delete.
 */
export async function deleteOrganizationWithContents(organizationRef: DocumentReference): Promise<void> {
    await inSteps((progress) => deleteOrganizationInSteps(organizationRef, progress));
}

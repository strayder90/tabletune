import {
    arrayRemove,
    arrayUnion,
    collection,
    addDoc,
    doc,
    updateDoc,
    query,
    where,
    serverTimestamp,
    writeBatch,
} from 'firebase/firestore';
import type {DocumentReference} from 'firebase/firestore';

import {db} from '@/firebase/firebase';
import {deleteVenueWithContents} from '@/services/cascadeDelete';
import {readFormattedDocument, readFormattedDocuments} from '@/services/formattedReads';
import {mapToFirestoreServiceError} from '@/services/errors';
import {getDoc, getDocs} from '@/services/timedReads';
import type {
    Venue,
    CreateVenueInput,
    UpdateVenueInput,
} from '@/types/firestore';

const COLLECTION_NAME = 'venues' as const;

function venueDocRef(venueId: string): DocumentReference {
    return doc(db, COLLECTION_NAME, venueId);
}

/**
 * Retrieves a single venue document by ID.
 *
 * Returns the venue data, or `null` if the document does not exist.
 */
export async function getVenue(venueId: string): Promise<Venue | null> {
    return readFormattedDocument<Venue>(() => venueDocRef(venueId), `Failed to get venue ${venueId}`);
}

/**
 * Retrieves all venues belonging to the given owner.
 *
 * Returns an empty array when no venues are found.
 */
export async function getVenuesByOwner(ownerId: string): Promise<Venue[]> {
    return readFormattedDocuments<Venue>(() => query(
        collection(db, COLLECTION_NAME),
        where('ownerId', '==', ownerId)
    ), `Failed to get venues for owner ${ownerId}`);
}

/**
 * Retrieves the venues matching the given document IDs.
 *
 * Uses individual `getDoc` reads (the `get` security-rule path) instead of an
 * `in`-based list query: the Firestore `list` rule requires a field-equality
 * constraint, and a document-ID `in` query cannot be proven org-scoped.
 * Missing documents are dropped from the result.
 *
 * PARTIAL FAILURE IS SURVIVED: one unreadable id (transport error, or a rules
 * denial after an org reassignment left a stale `venueIds` entry) rejects its
 * own `getDoc` only. `Promise.all` would let that single rejection collapse the
 * whole batch to `[]`, which reads as "this account has no venues" while
 * `useVenuesQuery` surfaces an error for the very same read — two presentations
 * of one failure. Every readable venue is therefore returned and the rejected
 * ids are reported; a batch where NOTHING resolved still throws the underlying
 * error, so a total failure stays an error instead of a silent empty list.
 */
export async function getVenuesByIds(venueIds: string[]): Promise<Venue[]> {
    if (venueIds.length === 0) {
        return [];
    }

    const settled = await Promise.allSettled(venueIds.map((id) => getVenue(id)));

    const venues: Venue[] = [];
    const failures: unknown[] = [];

    settled.forEach((outcome) => {
        if (outcome.status === 'fulfilled') {
            // A missing document is not a failure — it is dropped, exactly as
            // before; only a REJECTED read is reported.
            if (outcome.value !== null) {
                venues.push(outcome.value);
            }
        } else {
            failures.push(outcome.reason);
        }
    });

    if (failures.length > 0) {
        if (venues.length === 0 && failures.length === venueIds.length) {
            // Nothing at all resolved — preserve the original contract so the
            // caller sees a real failure rather than "no venues".
            throw failures[0];
        }

        if (import.meta.env.DEV) {
            // eslint-disable-next-line no-console
            console.warn(
                `getVenuesByIds: ${failures.length} of ${venueIds.length} venue read(s) failed — returning the readable subset.`
            );
        }
    }

    return venues;
}

/**
 * Creates a new venue document with an auto-generated ID.
 *
 * Returns the newly created document ID.
 * The `createdAt` and `updatedAt` fields are set to the Firestore server timestamp.
 */
export async function createVenue(data: CreateVenueInput): Promise<string> {
    try {
        const docRef = await addDoc(collection(db, COLLECTION_NAME), {
            ...data,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
        });

        return docRef.id;
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, 'Failed to create venue');
    }
}

/**
 * Creates a venue and assigns it to the team member who creates it.
 *
 * Both writes are one commit: team members only see venues they are assigned
 * to, and the rules let them add only a venue created in that same commit.
 *
 * Returns the newly created document ID.
 */
export async function createAssignedVenue(data: CreateVenueInput, userId: string): Promise<string> {
    try {
        const venueRef = doc(collection(db, COLLECTION_NAME));
        const batch = writeBatch(db);

        batch.set(venueRef, {...data, createdAt: serverTimestamp(), updatedAt: serverTimestamp()});
        batch.update(doc(db, 'users', userId), {venueIds: arrayUnion(venueRef.id), updatedAt: serverTimestamp()});
        await batch.commit();

        return venueRef.id;
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, 'Failed to create venue');
    }
}

/**
 * Updates an existing venue document with partial data.
 *
 * Only the fields provided in `data` are updated. The `updatedAt` field is
 * automatically set to the current server timestamp.
 */
export async function updateVenue(venueId: string, data: UpdateVenueInput): Promise<void> {
    try {
        await updateDoc(venueDocRef(venueId), {
            ...data,
            updatedAt: serverTimestamp(),
        });
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to update venue ${venueId}`);
    }
}

/** Takes a deleted venue off the people who were assigned to it. The venue is gone by then, so a failure is not reported. */
async function unassignVenue(venueId: string, organizationId: string): Promise<void> {
    try {
        const users = await getDocs(query(collection(db, 'users'), where('organizationId', '==', organizationId)));
        const assigned = users.docs.filter((user) => user.data().venueIds?.includes(venueId));

        await Promise.allSettled(assigned.map(({ref}) => updateDoc(ref, {venueIds: arrayRemove(venueId), updatedAt: serverTimestamp()})));
    } catch {
        // An id of a venue that no longer exists does no harm.
    }
}

/** Deletes a venue with everything that belongs to it, see `deleteVenueWithContents`. */
export async function deleteVenue(venueId: string): Promise<void> {
    try {
        const venue = await getDoc(venueDocRef(venueId));

        if (!venue.exists()) return;

        const {organizationId} = venue.data();

        await deleteVenueWithContents(venueDocRef(venueId), organizationId);
        await unassignVenue(venueId, organizationId);
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to delete venue ${venueId}`);
    }
}

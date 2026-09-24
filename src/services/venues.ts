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
} from 'firebase/firestore';
import type {DocumentReference, DocumentSnapshot, QuerySnapshot} from 'firebase/firestore';

import {db} from '@/firebase/firebase';
import {mapToFirestoreServiceError} from '@/services/errors';
import {formatDocumentDates} from '@/utils/date-utils';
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
    try {
        const snapshot: DocumentSnapshot = await getDoc(venueDocRef(venueId));

        if (!snapshot.exists()) {
            return null;
        }

        return formatDocumentDates({id: snapshot.id, ...snapshot.data()}) as Venue;
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to get venue ${venueId}`);
    }
}

/**
 * Retrieves all venues belonging to the given owner.
 *
 * Returns an empty array when no venues are found.
 */
export async function getVenuesByOwner(ownerId: string): Promise<Venue[]> {
    try {
        const q = query(
            collection(db, COLLECTION_NAME),
            where('ownerId', '==', ownerId)
        );
        const snapshot: QuerySnapshot = await getDocs(q);

        return snapshot.docs.map((docItem) => formatDocumentDates({id: docItem.id, ...docItem.data()}) as Venue);
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to get venues for owner ${ownerId}`);
    }
}

/**
 * Retrieves the venues matching the given document IDs.
 *
 * Uses individual `getDoc` reads (the `get` security-rule path) instead of an
 * `in`-based list query: the Firestore `list` rule requires a field-equality
 * constraint, and a document-ID `in` query cannot be proven org-scoped.
 * Missing documents are dropped from the result.
 */
export async function getVenuesByIds(venueIds: string[]): Promise<Venue[]> {
    if (venueIds.length === 0) {
        return [];
    }

    const venues = await Promise.all(venueIds.map((id) => getVenue(id)));

    return venues.filter((venue): venue is Venue => venue !== null);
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

/**
 * Deletes a venue document by ID.
 */
export async function deleteVenue(venueId: string): Promise<void> {
    try {
        await deleteDoc(venueDocRef(venueId));
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to delete venue ${venueId}`);
    }
}

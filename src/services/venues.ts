import {
    collection,
    doc,
    getDoc,
    getDocs,
    setDoc,
    updateDoc,
    deleteDoc,
    query,
    where,
    serverTimestamp,
} from 'firebase/firestore';
import type {DocumentReference, DocumentSnapshot, QuerySnapshot} from 'firebase/firestore';

import {db} from '@/firebase/firebase';
import {mapToFirestoreServiceError} from '@/services/errors';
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

        return {id: snapshot.id, ...snapshot.data()} as Venue;
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to get venue ${venueId}`);
    }
}

/**
 * Retrieves all venues belonging to the given organization.
 *
 * Returns an empty array when no venues are found.
 */
export async function getVenuesByOrganization(organizationId: string): Promise<Venue[]> {
    try {
        const q = query(
            collection(db, COLLECTION_NAME),
            where('organizationId', '==', organizationId)
        );
        const snapshot: QuerySnapshot = await getDocs(q);

        return snapshot.docs.map((docItem) => ({id: docItem.id, ...docItem.data()} as Venue));
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(
            error,
            `Failed to get venues for organization ${organizationId}`
        );
    }
}

/**
 * Creates a new venue document with the given ID and input data.
 *
 * The `createdAt` and `updatedAt` fields are set to the Firestore server timestamp.
 */
export async function createVenue(venueId: string, data: CreateVenueInput): Promise<void> {
    try {
        await setDoc(venueDocRef(venueId), {
            ...data,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
        });
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to create venue ${venueId}`);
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

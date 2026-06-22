import {
    collection,
    addDoc,
    doc,
    deleteDoc,
    getDocs,
    query,
    updateDoc,
    where,
    serverTimestamp,
} from 'firebase/firestore';
import type {DocumentReference, QuerySnapshot} from 'firebase/firestore';

import {db} from '@/firebase/firebase';
import {mapToFirestoreServiceError} from '@/services/errors';
import {formatDocumentDates} from '@/utils/date-utils';
import type {
    OnboardingFloorMap,
    CreateOnboardingFloorMapInput,
    UpdateOnboardingFloorMapInput,
} from '@/types/firestore';

const COLLECTION_NAME = 'floorMaps' as const;

function floorMapDocRef(floorMapId: string): DocumentReference {
    return doc(db, COLLECTION_NAME, floorMapId);
}

/**
 * Retrieves all floor maps owned by the given user.
 *
 * Returns an empty array when no floor maps are found.
 */
export async function getFloorMapsByOwner(ownerId: string): Promise<OnboardingFloorMap[]> {
    try {
        const q = query(
            collection(db, COLLECTION_NAME),
            where('ownerId', '==', ownerId)
        );
        const snapshot: QuerySnapshot = await getDocs(q);

        return snapshot.docs.map((docItem) => formatDocumentDates({id: docItem.id, ...docItem.data()}) as OnboardingFloorMap);
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to get floor maps for owner ${ownerId}`);
    }
}

/**
 * Creates a new floor map document with an auto-generated ID.
 *
 * Returns the newly created document ID.
 * The `createdAt` and `updatedAt` fields are set to the Firestore server timestamp.
 */
export async function createFloorMap(data: CreateOnboardingFloorMapInput): Promise<string> {
    try {
        const docRef = await addDoc(collection(db, COLLECTION_NAME), {
            ...data,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
        });

        return docRef.id;
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, 'Failed to create floor map');
    }
}

/**
 * Updates an existing floor map document with partial data.
 */
export async function updateFloorMap(floorMapId: string, data: UpdateOnboardingFloorMapInput): Promise<void> {
    try {
        await updateDoc(floorMapDocRef(floorMapId), {
            ...data,
            updatedAt: serverTimestamp(),
        });
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to update floor map ${floorMapId}`);
    }
}

/**
 * Deletes a floor map document by ID.
 */
export async function deleteFloorMap(floorMapId: string): Promise<void> {
    try {
        await deleteDoc(floorMapDocRef(floorMapId));
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to delete floor map ${floorMapId}`);
    }
}

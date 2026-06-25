import {collection, doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, query, where, serverTimestamp} from 'firebase/firestore';
import type {DocumentReference, DocumentSnapshot, QuerySnapshot} from 'firebase/firestore';

import {db} from '@/firebase/firebase';
import {mapToFirestoreServiceError} from '@/services/errors';
import {formatDocumentDates} from '@/utils/date-utils';
import type {AppUser, CreateAppUserInput, UpdateAppUserInput} from '@/types/firestore';

const COLLECTION_NAME = 'users' as const;

function userDocRef(userId: string): DocumentReference {
    return doc(db, COLLECTION_NAME, userId);
}

/**
 * Retrieves a single user document by ID.
 *
 * Returns the user data, or `null` if the document does not exist.
 */
export async function getUser(userId: string): Promise<AppUser | null> {
    try {
        const snapshot: DocumentSnapshot = await getDoc(userDocRef(userId));

        if (!snapshot.exists()) {
            return null;
        }

        return formatDocumentDates({id: snapshot.id, ...snapshot.data()}) as AppUser;
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to get user ${userId}`);
    }
}

/**
 * Retrieves all users belonging to the given organization.
 *
 * Returns an empty array when no users are found.
 */
export async function getUsersByOrganization(orgId: string): Promise<AppUser[]> {
    try {
        const q = query(
            collection(db, COLLECTION_NAME),
            where('organizationId', '==', orgId)
        );
        const snapshot: QuerySnapshot = await getDocs(q);

        return snapshot.docs.map((docItem) => formatDocumentDates({id: docItem.id, ...docItem.data()}) as AppUser);
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to get users for organization ${orgId}`);
    }
}

/**
 * Creates a new user document with the given ID and input data.
 *
 * The document ID should match the Firebase Auth UID.
 * The `createdAt` and `updatedAt` fields are set to the Firestore server timestamp.
 */
export async function createUser(userId: string, data: CreateAppUserInput): Promise<void> {
    try {
        await setDoc(userDocRef(userId), {
            ...data,
            venueIds: data.venueIds ?? [],
            isActive: true,
            createdBy: data.createdBy ?? null,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
        });
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to create user ${userId}`);
    }
}

/**
 * Creates a new user with an auto-generated Firestore document ID.
 *
 * Unlike `createUser` (which requires a specific userId matching Firebase Auth),
 * this function generates the document ID automatically. Useful for creating
 * staff members who don't have Firebase Auth accounts yet.
 *
 * Returns the generated document ID.
 */
export async function createUserAutoId(data: CreateAppUserInput): Promise<string> {
    try {
        const docRef = doc(collection(db, COLLECTION_NAME));
        const userId = docRef.id;

        await setDoc(docRef, {
            ...data,
            venueIds: data.venueIds ?? [],
            isActive: data.isActive ?? true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
        });

        return userId;
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, 'Failed to create user with auto ID');
    }
}

/**
 * Updates an existing user document with partial data.
 *
 * Only the fields provided in `data` are updated. The `updatedAt` field is
 * automatically set to the current server timestamp.
 */
export async function updateUser(userId: string, data: UpdateAppUserInput): Promise<void> {
    try {
        await updateDoc(userDocRef(userId), {
            ...data,
            updatedAt: serverTimestamp(),
        });
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to update user ${userId}`);
    }
}

/**
 * Deletes a user document by ID.
 */
export async function deleteUser(userId: string): Promise<void> {
    try {
        await deleteDoc(userDocRef(userId));
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to delete user ${userId}`);
    }
}

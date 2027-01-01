import {collection, doc, setDoc, updateDoc, deleteDoc, query, where, serverTimestamp} from 'firebase/firestore';
import type {DocumentReference} from 'firebase/firestore';

import {db} from '@/firebase/firebase';
import {readFormattedDocument, readFormattedDocuments, readFormattedDocumentsByIds} from '@/services/formattedReads';
import {isUnconfirmedError, mapToFirestoreServiceError} from '@/services/errors';
import {confirmWrite} from '@/services/timedReads';
import {deleteAuthAccount, emailInUseError, signUpWithIdentityToolkit} from '@/services/identityToolkit';
import {toStoredLogin} from '@/utils/teamLogin';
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
    return readFormattedDocument<AppUser>(() => userDocRef(userId), `Failed to get user ${userId}`);
}

/**
 * Retrieves all users belonging to the given organization.
 *
 * Returns an empty array when no users are found.
 */
export async function getUsersByOrganization(orgId: string): Promise<AppUser[]> {
    return readFormattedDocuments<AppUser>(() => query(
        collection(db, COLLECTION_NAME),
        where('organizationId', '==', orgId)
    ), `Failed to get users for organization ${orgId}`);
}

/** The given people of the organization, in no particular order. Whoever is gone is left out. */
export async function getUsersByIds(orgId: string, userIds: readonly string[]): Promise<AppUser[]> {
    return readFormattedDocumentsByIds(COLLECTION_NAME, orgId, userIds, getUser, `Failed to get some users of organization ${orgId}`);
}

/** The owners of all organizations. Only for the admin of TableTune; the rules refuse anybody else. */
export async function getOwners(): Promise<AppUser[]> {
    return readFormattedDocuments<AppUser>(() => query(
        collection(db, COLLECTION_NAME),
        where('role', '==', 'venue_owner')
    ), 'Failed to get the owners');
}

/**
 * Creates a new user document with the given ID and input data.
 *
 * The document ID should match the Firebase Auth UID.
 * The `createdAt` and `updatedAt` fields are set to the Firestore server timestamp.
 */
export async function createUser(userId: string, data: CreateAppUserInput): Promise<void> {
    try {
        await confirmWrite(setDoc(userDocRef(userId), {
            ...data,
            phoneNumber: data.phoneNumber ?? null,
            venueIds: data.venueIds ?? [],
            isActive: data.isActive ?? true,
            createdBy: data.createdBy ?? null,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
        }));
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to create user ${userId}`);
    }
}

/**
 * Creates a Firebase Auth account AND the matching user document.
 *
 * The user document is written at `users/<authUid>` so the document ID always
 * matches the Auth UID (`getUser` reads by UID and the security rules assume
 * this). The password is a separate argument and is NEVER written to
 * Firestore.
 *
 * Failure ordering: the Auth account is created first, then the user
 * document. If the document write fails the new Auth account is deleted
 * (best-effort) so no orphaned credentials are left behind.
 *
 * Returns the new Auth UID (which equals the user document ID).
 */
export async function createUserAccount(data: CreateAppUserInput, password: string): Promise<string> {
    const login = toStoredLogin(data.email);

    // Firebase sees two different addresses here, but an owner who really is maria@retro.org could no longer log in for sure.
    if (login !== data.email) {
        const colleagues = await getUsersByOrganization(data.organizationId);

        if (colleagues.some(({email}) => email?.toLowerCase() === data.email.toLowerCase())) throw emailInUseError();
    }

    const {localId, idToken} = await signUpWithIdentityToolkit(login, password);

    try {
        await createUser(localId, data);
    } catch (error: unknown) {
        // The profile can still arrive, and a profile without its login would lock that person out.
        if (!isUnconfirmedError(error)) await deleteAuthAccount(idToken);

        throw error;
    }

    return localId;
}

/**
 * Updates an existing user document with partial data.
 *
 * Only the fields provided in `data` are updated. The `updatedAt` field is
 * automatically set to the current server timestamp.
 */
export async function updateUser(userId: string, data: UpdateAppUserInput): Promise<void> {
    try {
        await confirmWrite(updateDoc(userDocRef(userId), {
            ...data,
            updatedAt: serverTimestamp(),
        }));
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to update user ${userId}`);
    }
}

/**
 * Deletes a user document by ID.
 */
export async function deleteUser(userId: string): Promise<void> {
    try {
        await confirmWrite(deleteDoc(userDocRef(userId)));
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to delete user ${userId}`);
    }
}

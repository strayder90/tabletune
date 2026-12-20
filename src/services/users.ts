import {collection, doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, query, where, serverTimestamp, runTransaction} from 'firebase/firestore';
import type {DocumentReference, DocumentSnapshot, QuerySnapshot} from 'firebase/firestore';

import {db} from '@/firebase/firebase';
import {firebaseConfig} from '@/firebase/config';
import {useFirebaseEmulators} from '@/firebase/emulator-config';
import {FirestoreServiceError, mapToFirestoreServiceError} from '@/services/errors';
import {formatDocumentDates} from '@/utils/date-utils';
import type {AppUser, CreateAppUserInput, UpdateAppUserInput} from '@/types/firestore';

const COLLECTION_NAME = 'users' as const;

/**
 * Identity Toolkit REST API prefix.
 *
 * Staff creation deliberately uses the Identity Toolkit REST API instead of
 * the Firebase JS SDK's `createUserWithEmailAndPassword()`. On the web SDK
 * that call swaps the ACTIVE session to the newly created account
 * (firebase-js-sdk issue #1513) — which would hijack the admin's session while
 * onboarding a staff member. The REST endpoint uses the same public `apiKey`
 * the SDK sends to the same backend, with zero session side effects.
 */
const IDENTITY_TOOLKIT_URL = 'https://identitytoolkit.googleapis.com/v1' as const;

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
            phoneNumber: data.phoneNumber ?? null,
            venueIds: data.venueIds ?? [],
            isActive: data.isActive ?? true,
            createdBy: data.createdBy ?? null,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
        });
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to create user ${userId}`);
    }
}

/**
 * Creates a user document only when `users/{userId}` is absent, re-reading the
 * document inside a Firestore transaction so two callers with a stale cache
 * cannot overwrite each other. Returns `true` only when this call wrote.
 *
 * The `uid` field is part of the written document: `users` self-create rules
 * require `request.resource.data.uid == userId`. It is applied after `data`
 * so a caller-supplied value can never break that equality. Existing docs are
 * never touched — names, phone/preferences and role pivots stay intact.
 */
export async function createUserIfAbsent(userId: string, data: CreateAppUserInput): Promise<boolean> {
    try {
        const docRef = userDocRef(userId);

        return await runTransaction(db, async (transaction) => {
            const snapshot = await transaction.get(docRef);

            if (snapshot.exists()) {
                return false;
            }

            transaction.set(docRef, {
                ...data,
                phoneNumber: data.phoneNumber ?? null,
                uid: userId,
                venueIds: data.venueIds ?? [],
                isActive: data.isActive ?? true,
                createdBy: data.createdBy ?? null,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
            });

            return true;
        });
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to create user ${userId} if absent`);
    }
}

interface IdentityToolkitSignUpResponse {
    localId: string;
    idToken: string;
}

/**
 * Maps an Identity Toolkit REST error to a user-facing `FirestoreServiceError`.
 *
 * The REST API reports failures as `{ "error": { "code": 400,
 * "message": "EMAIL_EXISTS" } }`. The `FirestoreServiceError.code` mirrors the
 * SDK auth error codes so callers can react to the failure consistently.
 */
function mapIdentityToolkitError(error: unknown, context: string): FirestoreServiceError {
    const message =
        typeof error === 'object' && error !== null
            ? (error as {error?: {message?: string}}).error?.message
            : undefined;

    switch (message) {
        case 'EMAIL_EXISTS':
            return new FirestoreServiceError(
                'auth/email-already-in-use',
                'An account with this email already exists. Sign in instead or use a different email.'
            );
        case 'INVALID_EMAIL':
            return new FirestoreServiceError(
                'auth/invalid-email',
                'The email address is not valid. Please check it and try again.'
            );
        case 'WEAK_PASSWORD':
            return new FirestoreServiceError(
                'auth/weak-password',
                'The password is too weak. Use at least 8 characters.'
            );
        case 'OPERATION_NOT_ALLOWED':
            return new FirestoreServiceError(
                'auth/operation-not-allowed',
                'Email/password sign-up is not enabled for this project.'
            );
        case 'TOO_MANY_ATTEMPTS_TRY_LATER':
            return new FirestoreServiceError(
                'auth/too-many-requests',
                'Too many attempts. Please try again later.'
            );
        default:
            return new FirestoreServiceError(
                'auth/unknown',
                `${context}: ${message ?? 'The authentication service returned an unexpected error.'}`
            );
    }
}

function identityToolkitEndpoint(action: 'accounts:signUp' | 'accounts:delete'): string {
    const base = useFirebaseEmulators
        ? 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1'
        : IDENTITY_TOOLKIT_URL;

    return `${base}/${action}?key=${firebaseConfig.apiKey}`;
}

/**
 * Creates a Firebase Auth account through the Identity Toolkit REST API.
 *
 * Uses the public web `apiKey` (the same key the Firebase JS SDK sends) so no
 * Cloud Functions or paid backend is required — and, unlike the SDK's
 * `createUserWithEmailAndPassword`, it does NOT change the current session.
 */
async function signUpWithIdentityToolkit(email: string, password: string): Promise<IdentityToolkitSignUpResponse> {
    let response: Response;

    try {
        response = await fetch(identityToolkitEndpoint('accounts:signUp'), {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({email, password, returnSecureToken: true}),
        });
    } catch {
        throw new FirestoreServiceError(
            'auth/network-request-failed',
            'Failed to reach the authentication service. Please check your connection and try again.'
        );
    }

    if (!response.ok) {
        let errorBody: unknown = null;

        try {
            errorBody = await response.json();
        } catch {
            // Non-JSON error body — the generic mapping below reports it.
        }

        throw mapIdentityToolkitError(errorBody, 'Failed to create user account');
    }

    return (await response.json()) as IdentityToolkitSignUpResponse;
}

/**
 * Best-effort deletion of a Firebase Auth account (rollback for a failed
 * `createUserAccount`). Failures are ignored by the caller — a rollback
 * problem must never mask the original error.
 */
async function deleteAuthAccount(idToken: string): Promise<void> {
    await fetch(identityToolkitEndpoint('accounts:delete'), {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({idToken}),
    });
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
    const {localId, idToken} = await signUpWithIdentityToolkit(data.email, password);

    try {
        await createUser(localId, data);
    } catch (error: unknown) {
        // Roll back the Auth account; if THAT fails, keep the original error —
        // the admin already needs to see it and the rollback is best-effort.
        try {
            await deleteAuthAccount(idToken);
        } catch {
            // Intentionally swallowed — never mask the original error.
        }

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

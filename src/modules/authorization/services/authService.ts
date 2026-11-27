import {
    createUserWithEmailAndPassword,
    EmailAuthProvider,
    onAuthStateChanged,
    reauthenticateWithCredential,
    sendPasswordResetEmail,
    signInWithEmailAndPassword,
    signOut,
    updateEmail,
    updatePassword,
} from 'firebase/auth';
import {doc, setDoc, serverTimestamp} from 'firebase/firestore';
import type {User, UserCredential} from 'firebase/auth';
import type {FirestoreError} from 'firebase/firestore';

import {auth, db} from '@/firebase/firebase';
import type {User as AuthUser} from '@redux/authentication/types';

const AUTH_ERROR_MESSAGES: Record<string, string> = {
    'auth/email-already-in-use': 'This email is already registered. Please use another email or sign in.',
    'auth/wrong-password': 'Incorrect password. Please try again.',
    'auth/user-not-found': 'No account exists for this email address.',
    'auth/invalid-email': 'The email address format is invalid.',
    'auth/invalid-credential': 'Invalid email or password. Please try again.',
    'auth/too-many-requests': 'Too many attempts. Please wait a moment and try again.',
    'auth/requires-recent-login': 'For your security, please re-enter your current password to continue.',
    'auth/weak-password': 'The password is too weak. Use at least 8 characters.',
    'auth/user-mismatch': 'That password does not belong to the signed-in account.',
    'auth/user-disabled': 'This account has been disabled. Contact your administrator.',
    'auth/operation-not-allowed': 'This operation is not enabled. Contact your administrator.',
    'auth/network-request-failed': 'Network error. Check your connection and try again.',
    'auth/not-authenticated': 'You are not signed in. Please sign in again.',
};

const DEFAULT_AUTH_ERROR_MESSAGE: string = 'Authentication failed. Please try again.';
type AuthStateCallback = NonNullable<Parameters<typeof onAuthStateChanged>[1]>;

/**
 * Typed error used by the authorization service layer.
 */
export class AuthorizationServiceError extends Error {
    public readonly code: string;

    public constructor(code: string, message: string) {
        super(message);
        this.name = 'AuthorizationServiceError';
        this.code = code;
    }
}

/**
 * Registers a user with email and password, then persists a user profile document in Firestore.
 */
export async function registerUser(email: string, password: string): Promise<User> {
    try {
        const credentials: UserCredential = await createUserWithEmailAndPassword(auth, email, password);
        const user: User = credentials.user;

        await setDoc(doc(db, 'users', user.uid), {
            uid: user.uid,
            email: user.email,
            phoneNumber: null,
            createdAt: serverTimestamp(),
        });

        return user;
    } catch (error: unknown) {
        throw mapToAuthorizationServiceError(error);
    }
}

/**
 * Logs in an existing user with email and password.
 */
export async function loginUser(email: string, password: string): Promise<UserCredential> {
    try {
        return await signInWithEmailAndPassword(auth, email, password);
    } catch (error: unknown) {
        throw mapToAuthorizationServiceError(error);
    }
}

/**
 * Signs out the currently authenticated user.
 */
export async function logoutUser(): Promise<void> {
    try {
        await signOut(auth);
    } catch (error: unknown) {
        throw mapToAuthorizationServiceError(error);
    }
}

/**
 * Returns the currently authenticated Firebase user, or null when not authenticated.
 */
export async function getCurrentUser(): Promise<User | null> {
    return Promise.resolve(auth.currentUser);
}

/**
 * Subscribes to Firebase authentication state updates and returns an unsubscribed callback.
 */
export async function subscribeToAuthState(callback: AuthStateCallback): Promise<() => void> {
    return Promise.resolve(onAuthStateChanged(auth, callback));
}

/**
 * Maps a Firebase auth user to the Redux authentication user model.
 */
export function mapFirebaseUserToAuthUser(user: User): AuthUser {
    return {
        uid: user.uid,
        email: user.email,
        name: user.displayName,
    };
}

/**
 * Re-authenticates the signed-in user with their current password.
 *
 * `updatePassword` / `updateEmail` require a recent login, so the Security
 * surface calls this first and retries the mutation once it succeeds. The
 * password is used for the call only — it is never stored.
 *
 * Throws a mapped `AuthorizationServiceError` with code
 * `'auth/not-authenticated'` when there is no signed-in user (or no email on
 * the account) to re-authenticate.
 */
export async function reauthenticateUser(currentPassword: string): Promise<void> {
    const currentUser: User | null = auth.currentUser;

    if (!currentUser || !currentUser.email) {
        throw notAuthenticatedError();
    }

    try {
        await reauthenticateWithCredential(
            currentUser,
            EmailAuthProvider.credential(currentUser.email, currentPassword)
        );
    } catch (error: unknown) {
        throw mapToAuthorizationServiceError(error);
    }
}

/**
 * Updates the signed-in user's password.
 *
 * Firebase requires a recent login: call `reauthenticateUser` first and map an
 * `auth/requires-recent-login` failure into a current-password prompt.
 *
 * Throws a mapped `AuthorizationServiceError` with code
 * `'auth/not-authenticated'` when there is no signed-in user.
 */
export async function updateUserPassword(newPassword: string): Promise<void> {
    const currentUser: User = requireCurrentUser();

    try {
        await updatePassword(currentUser, newPassword);
    } catch (error: unknown) {
        throw mapToAuthorizationServiceError(error);
    }
}

/**
 * Updates the signed-in user's email address in Firebase Auth.
 *
 * This is the immediate `updateEmail` mechanism (never
 * `verifyBeforeUpdateEmail`). It touches Auth only — the matching Firestore
 * `AppUser.email` write is a separate, caller-owned step.
 *
 * Throws a mapped `AuthorizationServiceError` with code
 * `'auth/not-authenticated'` when there is no signed-in user.
 */
export async function updateUserEmail(newEmail: string): Promise<void> {
    const currentUser: User = requireCurrentUser();

    try {
        await updateEmail(currentUser, newEmail);
    } catch (error: unknown) {
        throw mapToAuthorizationServiceError(error);
    }
}

/**
 * Sends a password-reset email to the given address.
 *
 * Works for the signed-in account and (when called with any address) for a
 * logged-out recovery flow. Requires no current user.
 */
export async function sendUserPasswordResetEmail(email: string): Promise<void> {
    try {
        await sendPasswordResetEmail(auth, email);
    } catch (error: unknown) {
        throw mapToAuthorizationServiceError(error);
    }
}

/** Builds the mapped error thrown when an account mutation has no signed-in user. */
function notAuthenticatedError(): AuthorizationServiceError {
    return new AuthorizationServiceError(
        'auth/not-authenticated',
        AUTH_ERROR_MESSAGES['auth/not-authenticated']
    );
}

/** Returns the signed-in user or throws the mapped `'auth/not-authenticated'` error. */
function requireCurrentUser(): User {
    const currentUser: User | null = auth.currentUser;

    if (!currentUser) {
        throw notAuthenticatedError();
    }

    return currentUser;
}

function mapToAuthorizationServiceError(error: unknown): AuthorizationServiceError {
    if (isFirebaseLikeError(error)) {
        const message: string = AUTH_ERROR_MESSAGES[error.code] ?? DEFAULT_AUTH_ERROR_MESSAGE;

        return new AuthorizationServiceError(error.code, message);
    }

    return new AuthorizationServiceError('auth/unknown', DEFAULT_AUTH_ERROR_MESSAGE);
}

function isFirebaseLikeError(error: unknown): error is FirestoreError {
    return (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        typeof (error as {code: unknown}).code === 'string'
    );
}

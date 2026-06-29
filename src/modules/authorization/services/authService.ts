import {createUserWithEmailAndPassword, onAuthStateChanged, signInWithEmailAndPassword, signOut} from 'firebase/auth';
import {doc, setDoc, serverTimestamp} from 'firebase/firestore';
import type {User, UserCredential} from 'firebase/auth';
import type {FirestoreError} from 'firebase/firestore';

import {auth, db} from '@/firebase/firebase';
import type {User as AuthUser} from '@redux/authentication/types.ts';

const AUTH_ERROR_MESSAGES: Record<string, string> = {
    'auth/email-already-in-use': 'This email is already registered. Please use another email or sign in.',
    'auth/wrong-password': 'Incorrect password. Please try again.',
    'auth/user-not-found': 'No account exists for this email address.',
    'auth/invalid-email': 'The email address format is invalid.',
    'auth/invalid-credential': 'Invalid email or password. Please try again.',
    'auth/too-many-requests': 'Too many attempts. Please wait a moment and try again.',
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

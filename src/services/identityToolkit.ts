import {firebaseConfig} from '@/firebase/config';
import {ONBOARDING_URL} from '@/constants/welcome';
import {useFirebaseEmulators} from '@/firebase/emulator-config';
import {FirestoreServiceError, RefusedError} from '@/services/errors';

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

interface IdentityToolkitSignUpResponse {
    localId: string;
    idToken: string;
}

/**
 * Maps an Identity Toolkit REST error to a user-facing `FirestoreServiceError`.
 *
 * The REST API reports failures as `{ "error": { "code": 400,
 * "message": "EMAIL_EXISTS" } }`, some with an explanation behind the code:
 * `"UNAUTHORIZED_DOMAIN : Domain not allowlisted by project"`. The `FirestoreServiceError.code` mirrors the
 * SDK auth error codes so callers can react to the failure consistently.
 */
function mapIdentityToolkitError(error: unknown, context: string): FirestoreServiceError {
    const message =
        typeof error === 'object' && error !== null
            ? (error as {error?: {message?: string}}).error?.message
            : undefined;

    switch (message?.split(' : ')[0]) {
        case 'UNAUTHORIZED_DOMAIN':
        case 'INVALID_CONTINUE_URI':
            return new FirestoreServiceError('auth/invalid-continue-uri', 'The welcome page is not authorized for password emails.');
        case 'EMAIL_EXISTS':
            return new FirestoreServiceError(
                'auth/email-already-in-use',
                'An account with this email already exists. Sign in instead or use a different email.'
            );
        case 'EMAIL_NOT_FOUND':
            return new RefusedError('auth/user-not-found', 'No login uses this email address, so there is no password to set.');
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
        case 'RESET_PASSWORD_EXCEED_LIMIT':
        case 'QUOTA_EXCEEDED':
            return new FirestoreServiceError(
                'auth/too-many-requests',
                'Too many attempts. Please try again later.'
            );
        default:
            return new FirestoreServiceError(
                'auth/unknown',
                `${context}: The authentication service returned an unexpected error.`
            );
    }
}

type IdentityToolkitAction = 'accounts:signUp' | 'accounts:delete' | 'accounts:sendOobCode';

function identityToolkitEndpoint(action: IdentityToolkitAction): string {
    const base = useFirebaseEmulators
        ? 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1'
        : IDENTITY_TOOLKIT_URL;

    return `${base}/${action}?key=${firebaseConfig.apiKey}`;
}

async function callIdentityToolkit<T>(action: IdentityToolkitAction, payload: Record<string, unknown>, context: string): Promise<T> {
    let response: Response;

    try {
        response = await fetch(identityToolkitEndpoint(action), {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify(payload),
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

        throw mapIdentityToolkitError(errorBody, context);
    }

    return (await response.json()) as T;
}

/** Nobody ever sees or types it: people choose their own password with the link in the email. */
function makeUnknownPassword(): string {
    return `Aa1!${crypto.randomUUID()}${crypto.randomUUID()}`;
}

/**
 * Creates a Firebase Auth account through the Identity Toolkit REST API. It fails when the address has an account already, and
 * never touches that one.
 *
 * Uses the public web `apiKey` (the same key the Firebase JS SDK sends) so no
 * Cloud Functions or paid backend is required — and, unlike the SDK's
 * `createUserWithEmailAndPassword`, it does NOT change the current session.
 */
export async function signUpWithIdentityToolkit(email: string): Promise<IdentityToolkitSignUpResponse> {
    return callIdentityToolkit('accounts:signUp', {email, password: makeUnknownPassword(), returnSecureToken: true}, 'Failed to create user account');
}

/**
 * Takes back an account whose documents could not be written. A failure is ignored: the caller is already reporting the
 * error that made this necessary.
 */
export async function deleteAuthAccount(idToken: string): Promise<void> {
    try {
        await callIdentityToolkit('accounts:delete', {idToken}, 'Failed to delete user account');
    } catch {
        // Nothing left to do.
    }
}

/** Firebase writes the email itself, with a link to choose a new password. */
export async function sendPasswordEmail(email: string): Promise<void> {
    const payload = {requestType: 'PASSWORD_RESET', email};
    const context = 'Failed to send the password email';

    try {
        await callIdentityToolkit('accounts:sendOobCode', {...payload, continueUrl: ONBOARDING_URL}, context);
    } catch (error) {
        if (!(error instanceof FirestoreServiceError) || error.code !== 'auth/invalid-continue-uri') throw error;

        await callIdentityToolkit('accounts:sendOobCode', payload, context);
    }
}

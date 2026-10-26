import {useCallback, useEffect, useRef, useState} from 'react';

import {
    AuthorizationServiceError,
    reauthenticateUser,
    sendUserPasswordResetEmail,
    updateUserEmail,
    updateUserPassword,
} from '@modules/authorization/services/authService';

/** Fallback message for a thrown value that is not an `Error`. */
const DEFAULT_ACCOUNT_ERROR_MESSAGE: string = 'Something went wrong. Please try again.';

/**
 * Shared state contract of the account-security hooks.
 *
 * Every mutation resolves (never rejects): the failure is STORED in `error` so
 * the calling form can render it inline without a try/catch, and `reset()`
 * clears it (call it before validating a fresh submit).
 */
export interface AccountMutationState {
    isPending: boolean;
    error: AuthorizationServiceError | null;
    reset: () => void;
}

/**
 * Return shape of `useChangePassword`.
 *
 * `changePassword` re-authenticates with the current password and then updates
 * to the new one; the failure is stored in `error`, never re-thrown.
 */
export interface ChangePasswordState extends AccountMutationState {
    changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
}

/**
 * Return shape of `useChangeEmail`.
 *
 * `changeEmail` re-authenticates and updates the Auth email only — the matching
 * Firestore `AppUser.email` write belongs to the caller.
 */
export interface ChangeEmailState extends AccountMutationState {
    changeEmail: (currentPassword: string, newEmail: string) => Promise<void>;
}

/** Return shape of `useSendPasswordResetEmail`. */
export interface SendPasswordResetEmailState extends AccountMutationState {
    sendResetEmail: (email: string) => Promise<void>;
}

/** Normalises any thrown value into the service error the forms render. */
function toAuthorizationServiceError(cause: unknown): AuthorizationServiceError {
    if (cause instanceof AuthorizationServiceError) {
        return cause;
    }

    return new AuthorizationServiceError(
        'auth/unknown',
        cause instanceof Error ? cause.message : DEFAULT_ACCOUNT_ERROR_MESSAGE
    );
}

/**
 * Internal pending/error container for one account mutation.
 *
 * `run` clears the previous error, flips `isPending` on, stores any failure as
 * an `AuthorizationServiceError` and clears `isPending` — the promise it
 * returns always resolves. Both state updates are skipped after unmount so a
 * slow mutation can never warn or write into a discarded tree.
 */
function useAccountMutation(): AccountMutationState & {run: (operation: () => Promise<void>) => Promise<void>} {
    const [isPending, setIsPending] = useState(false);
    const [error, setError] = useState<AuthorizationServiceError | null>(null);
    const isMountedRef = useRef(true);

    useEffect(() => {
        isMountedRef.current = true;

        return () => {
            isMountedRef.current = false;
        };
    }, []);

    const reset = useCallback((): void => {
        setError(null);
    }, []);

    const run = useCallback(async (operation: () => Promise<void>): Promise<void> => {
        setError(null);
        setIsPending(true);

        try {
            await operation();
        } catch (cause: unknown) {
            if (isMountedRef.current) {
                setError(toAuthorizationServiceError(cause));
            }
        } finally {
            if (isMountedRef.current) {
                setIsPending(false);
            }
        }
    }, []);

    return {isPending, error, reset, run};
}

/**
 * Changes the signed-in user's password.
 *
 * Re-authenticates with `currentPassword` first (Firebase requires a recent
 * login), then sets `newPassword`. Failures — including the mapped
 * `auth/requires-recent-login` and `auth/wrong-password` codes — are stored in
 * `error` and never re-thrown, so the caller can render them inline.
 */
export function useChangePassword(): ChangePasswordState {
    const {isPending, error, reset, run} = useAccountMutation();

    const changePassword = useCallback(
        (currentPassword: string, newPassword: string): Promise<void> =>
            run(async (): Promise<void> => {
                await reauthenticateUser(currentPassword);
                await updateUserPassword(newPassword);
            }),
        [run]
    );

    return {changePassword, isPending, error, reset};
}

/**
 * Changes the signed-in user's email address.
 *
 * Re-authenticates with `currentPassword`, then updates the Auth email
 * immediately (never a verification link). Auth only — this hook never touches
 * Firestore. Failures are stored in `error` and never re-thrown.
 */
export function useChangeEmail(): ChangeEmailState {
    const {isPending, error, reset, run} = useAccountMutation();

    const changeEmail = useCallback(
        (currentPassword: string, newEmail: string): Promise<void> =>
            run(async (): Promise<void> => {
                await reauthenticateUser(currentPassword);
                await updateUserEmail(newEmail);
            }),
        [run]
    );

    return {changeEmail, isPending, error, reset};
}

/**
 * Sends a password-reset email to the given address.
 *
 * Requires no current session, so it needs no re-authentication. Failures are
 * stored in `error` and never re-thrown.
 */
export function useSendPasswordResetEmail(): SendPasswordResetEmailState {
    const {isPending, error, reset, run} = useAccountMutation();

    const sendResetEmail = useCallback(
        (email: string): Promise<void> => run(() => sendUserPasswordResetEmail(email)),
        [run]
    );

    return {sendResetEmail, isPending, error, reset};
}

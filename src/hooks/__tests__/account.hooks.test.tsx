import {act, renderHook, waitFor} from '@testing-library/react';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import {useChangePassword} from '@/hooks/account.hooks';

const authServiceMocks = vi.hoisted(() => {
    class AuthorizationServiceError extends Error {
        public readonly code: string;

        public constructor(code: string, message: string) {
            super(message);
            this.name = 'AuthorizationServiceError';
            this.code = code;
        }
    }

    return {
        AuthorizationServiceError,
        reauthenticateUserMock: vi.fn(),
        updateUserPasswordMock: vi.fn(),
    };
});

vi.mock('@modules/authorization/services/authService', () => ({
    AuthorizationServiceError: authServiceMocks.AuthorizationServiceError,
    reauthenticateUser: authServiceMocks.reauthenticateUserMock,
    updateUserPassword: authServiceMocks.updateUserPasswordMock,
}));

/** Promise whose settlement the test controls — used to observe `isPending`. */
function createDeferred() {
    let resolvePromise: (() => void) | undefined;
    let rejectPromise: ((reason: unknown) => void) | undefined;

    const promise = new Promise<void>((resolve, reject) => {
        resolvePromise = resolve;
        rejectPromise = reject;
    });

    return {
        promise,
        resolve: () => resolvePromise?.(),
        reject: (reason: unknown) => rejectPromise?.(reason),
    };
}

function mappedError(code: string, message: string): Error {
    return new authServiceMocks.AuthorizationServiceError(code, message);
}

describe('useChangePassword', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        authServiceMocks.reauthenticateUserMock.mockResolvedValue(undefined);
        authServiceMocks.updateUserPasswordMock.mockResolvedValue(undefined);
    });

    test('given valid credentials, when changing the password, then it re-authenticates before updating', async () => {
        // GIVEN the password is confirmed with the current password (Firebase
        // requires a recent login)
        const callOrder: string[] = [];
        authServiceMocks.reauthenticateUserMock.mockImplementation(async () => {
            callOrder.push('reauthenticateUser');
        });
        authServiceMocks.updateUserPasswordMock.mockImplementation(async () => {
            callOrder.push('updateUserPassword');
        });

        const {result} = renderHook(() => useChangePassword());

        // WHEN the password is changed
        await act(async () => {
            await result.current.changePassword('old-pass', 'new-pass-1');
        });

        // THEN the order is reauth → update, and the state settles clean
        expect(callOrder).toEqual(['reauthenticateUser', 'updateUserPassword']);
        expect(authServiceMocks.reauthenticateUserMock).toHaveBeenCalledWith('old-pass');
        expect(authServiceMocks.updateUserPasswordMock).toHaveBeenCalledWith('new-pass-1');
        expect(result.current.error).toBeNull();
        expect(result.current.isPending).toBe(false);
    });

    test('given a rejected re-authentication, when changing the password, then the error is stored and never thrown', async () => {
        // GIVEN Firebase rejects the current password
        const failure = mappedError('auth/wrong-password', 'Incorrect password. Please try again.');
        authServiceMocks.reauthenticateUserMock.mockRejectedValue(failure);

        const {result} = renderHook(() => useChangePassword());

        // WHEN the change runs — it must NOT reject
        await act(async () => {
            await expect(result.current.changePassword('wrong-pass', 'new-pass-1')).resolves.toBeUndefined();
        });

        // THEN the mapped error is exposed for inline rendering and no write happened
        await waitFor(() => expect(result.current.error).toBe(failure));
        expect(result.current.error?.code).toBe('auth/wrong-password');
        expect(result.current.isPending).toBe(false);
        expect(authServiceMocks.updateUserPasswordMock).not.toHaveBeenCalled();
    });

    test('given a rejected update, when changing the password, then the error is stored', async () => {
        // GIVEN re-authentication succeeds but the password update is refused
        const failure = mappedError('auth/requires-recent-login', 'Please sign in again.');
        authServiceMocks.updateUserPasswordMock.mockRejectedValue(failure);

        const {result} = renderHook(() => useChangePassword());

        // WHEN the change runs
        await act(async () => {
            await result.current.changePassword('old-pass', 'new-pass-1');
        });

        // THEN the failure from the second step is the stored error
        await waitFor(() => expect(result.current.error).toBe(failure));
        expect(result.current.isPending).toBe(false);
    });

    test('given an unknown thrown value, when changing the password, then it is wrapped as an auth/unknown error', async () => {
        // GIVEN a non-Firebase failure
        authServiceMocks.reauthenticateUserMock.mockRejectedValue(new Error('network down'));

        const {result} = renderHook(() => useChangePassword());

        // WHEN the change runs
        await act(async () => {
            await result.current.changePassword('old-pass', 'new-pass-1');
        });

        // THEN it is normalised into the service error type
        await waitFor(() => expect(result.current.error?.code).toBe('auth/unknown'));
        expect(result.current.error?.message).not.toContain('network down');
    });

    test('given a non-Error thrown value, when changing the password, then a generic message is stored', async () => {
        // GIVEN a bare string rejection
        authServiceMocks.reauthenticateUserMock.mockRejectedValue('boom');

        const {result} = renderHook(() => useChangePassword());

        // WHEN the change runs
        await act(async () => {
            await result.current.changePassword('old-pass', 'new-pass-1');
        });

        // THEN the fallback copy is exposed
        await waitFor(() => expect(result.current.error?.message).toBe('Something went wrong. Please try again.'));
        expect(result.current.error?.code).toBe('auth/unknown');
    });

    test('given an in-flight change, when observed, then isPending is true until it settles', async () => {
        // GIVEN re-authentication has not settled yet
        const deferred = createDeferred();
        authServiceMocks.reauthenticateUserMock.mockReturnValue(deferred.promise);

        const {result} = renderHook(() => useChangePassword());

        let pending: Promise<void> | undefined;
        await act(async () => {
            pending = result.current.changePassword('old-pass', 'new-pass-1');
        });

        // WHEN observed mid-flight
        await waitFor(() => expect(result.current.isPending).toBe(true));

        // THEN it clears once the mutation settles
        deferred.resolve();
        await act(async () => {
            await pending;
        });

        expect(result.current.isPending).toBe(false);
        expect(result.current.error).toBeNull();
    });

    test('given a stored error, when reset is called, then the error is cleared', async () => {
        // GIVEN a failed change left an error behind
        authServiceMocks.reauthenticateUserMock.mockRejectedValue(
            mappedError('auth/wrong-password', 'Incorrect password. Please try again.')
        );

        const {result} = renderHook(() => useChangePassword());

        await act(async () => {
            await result.current.changePassword('wrong-pass', 'new-pass-1');
        });

        await waitFor(() => expect(result.current.error).not.toBeNull());

        // WHEN the form resets before a new attempt
        await act(async () => {
            result.current.reset();
        });

        // THEN the error is gone
        expect(result.current.error).toBeNull();
    });

    test('given an unmounted component, when the change settles, then no state update is attempted', async () => {
        // GIVEN the surface is closed while the mutation is in flight
        const deferred = createDeferred();
        const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
        authServiceMocks.reauthenticateUserMock.mockReturnValue(deferred.promise);

        const {result, unmount} = renderHook(() => useChangePassword());

        let pending: Promise<void> | undefined;
        await act(async () => {
            pending = result.current.changePassword('old-pass', 'new-pass-1');
        });

        unmount();

        // WHEN it finally fails
        deferred.reject(mappedError('auth/wrong-password', 'Incorrect password. Please try again.'));

        await act(async () => {
            await pending;
        });

        // THEN nothing is written to the unmounted hook
        expect(consoleError).not.toHaveBeenCalled();
        consoleError.mockRestore();
    });
});

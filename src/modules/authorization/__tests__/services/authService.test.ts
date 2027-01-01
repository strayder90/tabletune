import {beforeEach, describe, expect, test, vi} from 'vitest';
import type {User, UserCredential} from 'firebase/auth';

import {
    AuthorizationServiceError,
    getCurrentUser,
    loginUser,
    logoutUser,
    mapFirebaseUserToAuthUser,
    reauthenticateUser,
    subscribeToAuthState,
    updateUserPassword,
} from '@modules/authorization/services/authService';
import type {MockedAuthModule, MockedFirebaseInstance} from '@modules/authorization/__tests__/types';

const authModuleMocks: MockedAuthModule = vi.hoisted(
    (): MockedAuthModule => ({
        signInWithEmailAndPasswordMock: vi.fn(),
    signOutMock: vi.fn(),
    onAuthStateChangedMock: vi.fn(),
    reauthenticateWithCredentialMock: vi.fn(),
    emailAuthProviderCredentialMock: vi.fn(),
    updatePasswordMock: vi.fn(),
})
);

const firebaseInstanceMocks: MockedFirebaseInstance = vi.hoisted(
    (): MockedFirebaseInstance => ({
        authMock: {currentUser: null},
    })
);

vi.mock('firebase/auth', () => ({
    signInWithEmailAndPassword: authModuleMocks.signInWithEmailAndPasswordMock,
    signOut: authModuleMocks.signOutMock,
    onAuthStateChanged: authModuleMocks.onAuthStateChangedMock,
    reauthenticateWithCredential: authModuleMocks.reauthenticateWithCredentialMock,
    updatePassword: authModuleMocks.updatePasswordMock,
    EmailAuthProvider: {credential: authModuleMocks.emailAuthProviderCredentialMock},
}));

vi.mock('@/firebase/firebase', () => ({
    auth: firebaseInstanceMocks.authMock,
}));

describe('authService', () => {
    beforeEach(() => {
        vi.resetAllMocks();
        firebaseInstanceMocks.authMock.currentUser = null;
    });

    test('loginUser returns user credential on success', async () => {
        const fakeCredential: UserCredential = {token: 'token'} as unknown as UserCredential;
        authModuleMocks.signInWithEmailAndPasswordMock.mockResolvedValue(fakeCredential);

        const result: UserCredential = await loginUser('test@example.com', 'Password123!');

        expect(result).toBe(fakeCredential);
        expect(authModuleMocks.signInWithEmailAndPasswordMock).toHaveBeenCalledWith(
            firebaseInstanceMocks.authMock,
            'test@example.com',
            'Password123!'
        );
    });

    test('loginUser throws typed readable error on failure', async () => {
        authModuleMocks.signInWithEmailAndPasswordMock.mockRejectedValue({code: 'auth/wrong-password'});

        await expect(loginUser('test@example.com', 'bad-password')).rejects.toEqual(
            expect.objectContaining<Partial<AuthorizationServiceError>>({
                name: 'AuthorizationServiceError',
                code: 'auth/wrong-password',
                message: 'Incorrect password. Please try again.',
            })
        );
    });

    describe('an address that can be a team login or the real email of an owner', () => {
        const signIn = authModuleMocks.signInWithEmailAndPasswordMock;
        /** Which of the two accounts exist, with their passwords. */
        const given = (accounts: Record<string, string>) => signIn.mockImplementation(async (_auth: unknown, email: string, password: string) => {
            if (!(email in accounts)) throw {code: 'auth/user-not-found'};

            if (accounts[email] !== password) throw {code: 'auth/wrong-password'};

            return {user: {email}};
        });
        const TEAM = 'maria@retro.org.invalid';
        const REAL = 'maria@retro.org';

        test.each([
            ['the team member', {[TEAM]: 'password-1'}, TEAM],
            ['the owner', {[REAL]: 'password-1'}, REAL],
            ['the owner, although a team member has the same address', {[TEAM]: 'password-2', [REAL]: 'password-1'}, REAL],
            ['the team member, although an owner has the same address', {[TEAM]: 'password-1', [REAL]: 'password-2'}, TEAM],
        ])('logs in %s', async (_who, accounts, email) => {
            given(accounts);

            await expect(loginUser(REAL, 'password-1')).resolves.toMatchObject({user: {email}});
        });

        test('says that the password is wrong, not that the account is missing', async () => {
            given({[TEAM]: 'password-1'});

            await expect(loginUser(REAL, 'nonsense')).rejects.toMatchObject({code: 'auth/wrong-password'});
        });

        test.each(['auth/too-many-requests', 'auth/user-disabled'])('lets the owner in although the team login answers %s', async (code) => {
            signIn.mockImplementation(async (_auth: unknown, email: string) => {
                if (email === TEAM) throw {code};

                return {user: {email}};
            });

            await expect(loginUser(REAL, 'password-1')).resolves.toMatchObject({user: {email: REAL}});
        });

        test('tells a team member who tried too often why, not that the account is missing', async () => {
            signIn.mockImplementation(async (_auth: unknown, email: string) => {
                throw {code: email === TEAM ? 'auth/too-many-requests' : 'auth/user-not-found'};
            });

            await expect(loginUser(REAL, 'password-1')).rejects.toMatchObject({code: 'auth/too-many-requests'});
        });

        test('tells an owner that the password is wrong, although there is no such team login', async () => {
            given({[REAL]: 'password-1'});

            await expect(loginUser(REAL, 'nonsense')).rejects.toMatchObject({code: 'auth/wrong-password'});
        });

        test('says that there is no account when neither exists', async () => {
            given({});

            await expect(loginUser(REAL, 'password-1')).rejects.toMatchObject({code: 'auth/user-not-found'});
        });

        test('does not try a second time without a connection', async () => {
            signIn.mockRejectedValue({code: 'auth/network-request-failed'});

            await expect(loginUser(REAL, 'password-1')).rejects.toMatchObject({code: 'auth/network-request-failed'});
            expect(signIn).toHaveBeenCalledTimes(1);
        });
    });

    test('logoutUser signs out active user', async () => {
        authModuleMocks.signOutMock.mockResolvedValue(undefined);

        await expect(logoutUser()).resolves.toBeUndefined();
        expect(authModuleMocks.signOutMock).toHaveBeenCalledWith(firebaseInstanceMocks.authMock);
    });

    test('getCurrentUser returns current user when authenticated', async () => {
        const fakeUser: User = {uid: 'uid-2', email: 'me@example.com'} as User;
        firebaseInstanceMocks.authMock.currentUser = fakeUser;

        await expect(getCurrentUser()).resolves.toBe(fakeUser);
    });

    test('logoutUser throws typed error on failure', async () => {
        authModuleMocks.signOutMock.mockRejectedValue({code: 'auth/unknown'});
        await expect(logoutUser()).rejects.toEqual(
            expect.objectContaining({
                name: 'AuthorizationServiceError',
                code: 'auth/unknown',
            })
        );
    });

    test('getCurrentUser returns null when no user', async () => {
        await expect(getCurrentUser()).resolves.toBeNull();
    });

    test('unknown errors map to generic auth error', async () => {
        authModuleMocks.signInWithEmailAndPasswordMock.mockRejectedValue('string-error');
        await expect(loginUser('test@example.com', 'Password123!')).rejects.toEqual(
            expect.objectContaining({
                name: 'AuthorizationServiceError',
                code: 'auth/unknown',
                message: 'Authentication failed. Please try again.',
            })
        );
    });

    test('subscribeToAuthState calls onAuthStateChanged and returns unsubscribe', () => {
        const unsubscribe = vi.fn();
        authModuleMocks.onAuthStateChangedMock.mockReturnValue(unsubscribe);
        const callback = vi.fn();
        const result = subscribeToAuthState(callback);
        expect(result).toBe(unsubscribe);
    });

    test('mapFirebaseUserToAuthUser maps user fields correctly', () => {
        const fakeUser: User = {uid: 'uid-3', email: 'user@example.com', displayName: 'Test User'} as User;
        const result = mapFirebaseUserToAuthUser(fakeUser);
        expect(result).toEqual({
            uid: 'uid-3',
            email: 'user@example.com',
            name: 'Test User',
        });
    });

    describe('reauthenticateUser', () => {
        const signedInUser = {uid: 'uid-1', email: 'me@example.com'} as User;

        test('reauthenticates the current user with an email credential', async () => {
            firebaseInstanceMocks.authMock.currentUser = signedInUser;
            const credential: {kind: string} = {kind: 'credential'};
            authModuleMocks.emailAuthProviderCredentialMock.mockReturnValue(credential);
            authModuleMocks.reauthenticateWithCredentialMock.mockResolvedValue(undefined);

            await expect(reauthenticateUser('Password123!')).resolves.toBeUndefined();

            expect(authModuleMocks.emailAuthProviderCredentialMock).toHaveBeenCalledWith('me@example.com', 'Password123!');
            expect(authModuleMocks.reauthenticateWithCredentialMock).toHaveBeenCalledWith(signedInUser, credential);
        });

        test('throws auth/not-authenticated when there is no current user', async () => {
            await expect(reauthenticateUser('Password123!')).rejects.toEqual(
                expect.objectContaining<Partial<AuthorizationServiceError>>({
                    name: 'AuthorizationServiceError',
                    code: 'auth/not-authenticated',
                    message: 'You are not signed in. Please sign in again.',
                })
            );
            expect(authModuleMocks.reauthenticateWithCredentialMock).not.toHaveBeenCalled();
        });

        test('throws auth/not-authenticated when the account has no email', async () => {
            firebaseInstanceMocks.authMock.currentUser = {uid: 'uid-1', email: null} as User;

            await expect(reauthenticateUser('Password123!')).rejects.toEqual(
                expect.objectContaining({code: 'auth/not-authenticated'})
            );
            expect(authModuleMocks.emailAuthProviderCredentialMock).not.toHaveBeenCalled();
        });

        test('maps a wrong-password failure to the human-readable message', async () => {
            firebaseInstanceMocks.authMock.currentUser = signedInUser;
            authModuleMocks.emailAuthProviderCredentialMock.mockReturnValue({});
            authModuleMocks.reauthenticateWithCredentialMock.mockRejectedValue({
                code: 'auth/wrong-password',
                message: 'firebase internal message',
            });

            await expect(reauthenticateUser('wrong-pass')).rejects.toEqual(
                expect.objectContaining<Partial<AuthorizationServiceError>>({
                    name: 'AuthorizationServiceError',
                    code: 'auth/wrong-password',
                    message: 'Incorrect password. Please try again.',
                })
            );
        });

        test('maps a non-Error rejection to the generic auth error', async () => {
            firebaseInstanceMocks.authMock.currentUser = signedInUser;
            authModuleMocks.emailAuthProviderCredentialMock.mockReturnValue({});
            authModuleMocks.reauthenticateWithCredentialMock.mockRejectedValue('boom');

            await expect(reauthenticateUser('Password123!')).rejects.toEqual(
                expect.objectContaining({
                    code: 'auth/unknown',
                    message: 'Authentication failed. Please try again.',
                })
            );
        });
    });

    describe('updateUserPassword', () => {
        test('updates the current user password', async () => {
            const signedInUser = {uid: 'uid-1', email: 'me@example.com'} as User;
            firebaseInstanceMocks.authMock.currentUser = signedInUser;
            authModuleMocks.updatePasswordMock.mockResolvedValue(undefined);

            await expect(updateUserPassword('NewPass123!')).resolves.toBeUndefined();
            expect(authModuleMocks.updatePasswordMock).toHaveBeenCalledWith(signedInUser, 'NewPass123!');
        });

        test('throws auth/not-authenticated when there is no current user', async () => {
            await expect(updateUserPassword('NewPass123!')).rejects.toEqual(
                expect.objectContaining({
                    name: 'AuthorizationServiceError',
                    code: 'auth/not-authenticated',
                })
            );
            expect(authModuleMocks.updatePasswordMock).not.toHaveBeenCalled();
        });

        test('leaves it open whether the password was changed when the answer got lost', async () => {
            firebaseInstanceMocks.authMock.currentUser = {uid: 'uid-1', email: 'me@example.com'} as User;
            authModuleMocks.updatePasswordMock.mockRejectedValue({code: 'auth/network-request-failed', message: 'internal'});

            await expect(updateUserPassword('NewPass123!')).rejects.toMatchObject({code: 'unconfirmed'});
        });

        test('maps a weak-password failure to its human-readable message', async () => {
            firebaseInstanceMocks.authMock.currentUser = {uid: 'uid-1', email: 'me@example.com'} as User;
            authModuleMocks.updatePasswordMock.mockRejectedValue({
                code: 'auth/weak-password',
                message: 'internal',
            });

            await expect(updateUserPassword('short')).rejects.toEqual(
                expect.objectContaining({
                    code: 'auth/weak-password',
                    message: 'The password is too weak. Use at least 8 characters.',
                })
            );
        });

        test('maps requires-recent-login to its human-readable message', async () => {
            firebaseInstanceMocks.authMock.currentUser = {uid: 'uid-1', email: 'me@example.com'} as User;
            authModuleMocks.updatePasswordMock.mockRejectedValue({
                code: 'auth/requires-recent-login',
                message: 'internal',
            });

            await expect(updateUserPassword('NewPass123!')).rejects.toEqual(
                expect.objectContaining({
                    code: 'auth/requires-recent-login',
                    message: 'For your security, please re-enter your current password to continue.',
                })
            );
        });
    });
});

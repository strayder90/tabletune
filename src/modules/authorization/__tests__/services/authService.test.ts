import {beforeEach, describe, expect, test, vi} from 'vitest';
import type {User, UserCredential} from 'firebase/auth';

import {
    AuthorizationServiceError,
    getCurrentUser,
    loginUser,
    logoutUser,
    mapFirebaseUserToAuthUser,
    reauthenticateUser,
    registerUser,
    sendUserPasswordResetEmail,
    subscribeToAuthState,
    updateUserEmail,
    updateUserPassword,
} from '@modules/authorization/services/authService';
import type {MockedAuthModule, MockedFirestoreModule, MockedFirebaseInstance} from '@modules/authorization/__tests__/types';

const authModuleMocks: MockedAuthModule = vi.hoisted(
    (): MockedAuthModule => ({
        createUserWithEmailAndPasswordMock: vi.fn(),
        signInWithEmailAndPasswordMock: vi.fn(),
    signOutMock: vi.fn(),
    onAuthStateChangedMock: vi.fn(),
    reauthenticateWithCredentialMock: vi.fn(),
    emailAuthProviderCredentialMock: vi.fn(),
    updatePasswordMock: vi.fn(),
    updateEmailMock: vi.fn(),
    sendPasswordResetEmailMock: vi.fn(),
})
);

const firestoreModuleMocks: MockedFirestoreModule = vi.hoisted(
    (): MockedFirestoreModule => ({
        docMock: vi.fn(),
        setDocMock: vi.fn(),
        serverTimestampMock: vi.fn(),
    })
);

const firebaseInstanceMocks: MockedFirebaseInstance = vi.hoisted(
    (): MockedFirebaseInstance => ({
        authMock: {currentUser: null},
        dbMock: {kind: 'db'},
    })
);

vi.mock('firebase/auth', () => ({
    createUserWithEmailAndPassword: authModuleMocks.createUserWithEmailAndPasswordMock,
    signInWithEmailAndPassword: authModuleMocks.signInWithEmailAndPasswordMock,
    signOut: authModuleMocks.signOutMock,
    onAuthStateChanged: authModuleMocks.onAuthStateChangedMock,
    reauthenticateWithCredential: authModuleMocks.reauthenticateWithCredentialMock,
    updatePassword: authModuleMocks.updatePasswordMock,
    updateEmail: authModuleMocks.updateEmailMock,
    sendPasswordResetEmail: authModuleMocks.sendPasswordResetEmailMock,
    EmailAuthProvider: {credential: authModuleMocks.emailAuthProviderCredentialMock},
}));

vi.mock('firebase/firestore', () => ({
    doc: firestoreModuleMocks.docMock,
    setDoc: firestoreModuleMocks.setDocMock,
    serverTimestamp: firestoreModuleMocks.serverTimestampMock,
}));

vi.mock('@/firebase/firebase', () => ({
    auth: firebaseInstanceMocks.authMock,
    db: firebaseInstanceMocks.dbMock,
}));

describe('authService', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        firebaseInstanceMocks.authMock.currentUser = null;
    });

    test('registerUser creates auth user and firestore user document', async () => {
        const fakeUser: User = {uid: 'uid-1', email: 'test@example.com'} as User;
        const fakeCredential: UserCredential = {user: fakeUser} as UserCredential;

        const timestampToken: symbol = Symbol('server-timestamp');
        const docRef: {kind: string} = {kind: 'doc-ref'};

        authModuleMocks.createUserWithEmailAndPasswordMock.mockResolvedValue(fakeCredential);
        firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);
        firestoreModuleMocks.docMock.mockReturnValue(docRef);
        firestoreModuleMocks.setDocMock.mockResolvedValue(undefined);

        const result: User = await registerUser('test@example.com', 'Password123!');

        expect(result).toBe(fakeUser);
        expect(authModuleMocks.createUserWithEmailAndPasswordMock).toHaveBeenCalledWith(
            firebaseInstanceMocks.authMock,
            'test@example.com',
            'Password123!'
        );
        expect(firestoreModuleMocks.docMock).toHaveBeenCalledWith(firebaseInstanceMocks.dbMock, 'users', 'uid-1');
        expect(firestoreModuleMocks.setDocMock).toHaveBeenCalledWith(docRef, {
            uid: 'uid-1',
            email: 'test@example.com',
            phoneNumber: null,
            createdAt: timestampToken,
        });
    });

    test('registerUser maps firebase errors to human-readable errors', async () => {
        authModuleMocks.createUserWithEmailAndPasswordMock.mockRejectedValue({
            code: 'auth/email-already-in-use',
            message: 'firebase internal message',
        });

        await expect(registerUser('used@example.com', 'Password123!')).rejects.toEqual(
            expect.objectContaining<Partial<AuthorizationServiceError>>({
                name: 'AuthorizationServiceError',
                code: 'auth/email-already-in-use',
                message: 'This email is already registered. Please use another email or sign in.',
            })
        );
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

    test('subscribeToAuthState calls onAuthStateChanged and returns unsubscribe', async () => {
        const unsubscribe = vi.fn();
        authModuleMocks.onAuthStateChangedMock.mockReturnValue(unsubscribe);
        const callback = vi.fn();
        const result = await subscribeToAuthState(callback);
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

    describe('updateUserEmail', () => {
        test('updates the current user email', async () => {
            const signedInUser = {uid: 'uid-1', email: 'old@example.com'} as User;
            firebaseInstanceMocks.authMock.currentUser = signedInUser;
            authModuleMocks.updateEmailMock.mockResolvedValue(undefined);

            await expect(updateUserEmail('new@example.com')).resolves.toBeUndefined();
            expect(authModuleMocks.updateEmailMock).toHaveBeenCalledWith(signedInUser, 'new@example.com');
        });

        test('throws auth/not-authenticated when there is no current user', async () => {
            await expect(updateUserEmail('new@example.com')).rejects.toEqual(
                expect.objectContaining({
                    name: 'AuthorizationServiceError',
                    code: 'auth/not-authenticated',
                })
            );
            expect(authModuleMocks.updateEmailMock).not.toHaveBeenCalled();
        });

        test('maps an email-already-in-use failure to its human-readable message', async () => {
            firebaseInstanceMocks.authMock.currentUser = {uid: 'uid-1', email: 'me@example.com'} as User;
            authModuleMocks.updateEmailMock.mockRejectedValue({
                code: 'auth/email-already-in-use',
                message: 'firebase internal message',
            });

            await expect(updateUserEmail('used@example.com')).rejects.toEqual(
                expect.objectContaining({
                    code: 'auth/email-already-in-use',
                    message: 'This email is already registered. Please use another email or sign in.',
                })
            );
        });
    });

    describe('sendUserPasswordResetEmail', () => {
        test('sends a reset email without requiring a signed-in user', async () => {
            authModuleMocks.sendPasswordResetEmailMock.mockResolvedValue(undefined);

            await expect(sendUserPasswordResetEmail('me@example.com')).resolves.toBeUndefined();

            expect(authModuleMocks.sendPasswordResetEmailMock).toHaveBeenCalledWith(
                firebaseInstanceMocks.authMock,
                'me@example.com'
            );
        });

        test('maps an invalid-email failure to its human-readable message', async () => {
            authModuleMocks.sendPasswordResetEmailMock.mockRejectedValue({
                code: 'auth/invalid-email',
                message: 'firebase internal message',
            });

            await expect(sendUserPasswordResetEmail('nope')).rejects.toEqual(
                expect.objectContaining({
                    code: 'auth/invalid-email',
                    message: 'The email address format is invalid.',
                })
            );
        });

        test('maps a non-Error rejection to the generic auth error', async () => {
            authModuleMocks.sendPasswordResetEmailMock.mockRejectedValue('boom');

            await expect(sendUserPasswordResetEmail('me@example.com')).rejects.toEqual(
                expect.objectContaining({
                    code: 'auth/unknown',
                    message: 'Authentication failed. Please try again.',
                })
            );
        });
    });
});

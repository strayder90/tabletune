import {beforeEach, describe, expect, test, vi} from 'vitest';
import type {User, UserCredential} from 'firebase/auth';

import {
    AuthorizationServiceError,
    getCurrentUser,
    loginUser,
    logoutUser,
    mapFirebaseUserToAuthUser,
    registerUser,
    subscribeToAuthState,
} from '@modules/authorization/services/authService';

interface MockedAuthModule {
    createUserWithEmailAndPasswordMock: ReturnType<typeof vi.fn>;
    signInWithEmailAndPasswordMock: ReturnType<typeof vi.fn>;
    signOutMock: ReturnType<typeof vi.fn>;
    onAuthStateChangedMock: ReturnType<typeof vi.fn>;
}

interface MockedFirestoreModule {
    docMock: ReturnType<typeof vi.fn>;
    setDocMock: ReturnType<typeof vi.fn>;
    serverTimestampMock: ReturnType<typeof vi.fn>;
}

interface MockedFirebaseInstance {
    authMock: {currentUser: User | null};
    dbMock: {kind: string};
}

const authModuleMocks: MockedAuthModule = vi.hoisted(
    (): MockedAuthModule => ({
        createUserWithEmailAndPasswordMock: vi.fn(),
        signInWithEmailAndPasswordMock: vi.fn(),
    signOutMock: vi.fn(),
    onAuthStateChangedMock: vi.fn(),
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
});

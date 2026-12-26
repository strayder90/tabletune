import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';

import {
    getUser,
    getUsersByOrganization,
    createUser,
    createUserIfAbsent,
    createUserAccount,
    updateUser,
    deleteUser,
} from '@/services/users';
import {FirestoreServiceError} from '@/services/errors';
import type {MockedFirestoreModule, MockedFirebaseInstance, MockedTransaction} from '@/services/__tests__/types';
import type {UserRole} from '@/types/firestore';

const firestoreModuleMocks: MockedFirestoreModule = vi.hoisted(
    (): MockedFirestoreModule => ({
        docMock: vi.fn(),
        getDocMock: vi.fn(),
        getDocsMock: vi.fn(),
        setDocMock: vi.fn(),
        addDocMock: vi.fn(),
        updateDocMock: vi.fn(),
        deleteDocMock: vi.fn(),
        collectionMock: vi.fn(),
        queryMock: vi.fn(),
        whereMock: vi.fn(),
        orderByMock: vi.fn(),
        serverTimestampMock: vi.fn(),
        writeBatchMock: vi.fn(),
    })
);

const firebaseInstanceMocks: MockedFirebaseInstance = vi.hoisted(
    (): MockedFirebaseInstance => ({
        dbMock: {kind: 'db'},
    })
);

const runTransactionMock = vi.hoisted(() => vi.fn());

const fetchMock = vi.fn();

vi.mock('firebase/firestore', () => ({
    doc: firestoreModuleMocks.docMock,
    getDoc: firestoreModuleMocks.getDocMock,
    getDocsFromServer: firestoreModuleMocks.getDocsMock,
    setDoc: firestoreModuleMocks.setDocMock,
    addDoc: firestoreModuleMocks.addDocMock,
    updateDoc: firestoreModuleMocks.updateDocMock,
    deleteDoc: firestoreModuleMocks.deleteDocMock,
    collection: firestoreModuleMocks.collectionMock,
    query: firestoreModuleMocks.queryMock,
    where: firestoreModuleMocks.whereMock,
    orderBy: firestoreModuleMocks.orderByMock,
    serverTimestamp: firestoreModuleMocks.serverTimestampMock,
    writeBatch: firestoreModuleMocks.writeBatchMock,
    runTransaction: runTransactionMock,
}));

vi.mock('@/firebase/firebase', () => ({
    db: firebaseInstanceMocks.dbMock,
}));

vi.mock('@/firebase/config', () => ({
    firebaseConfig: {apiKey: 'test-api-key'},
}));

describe('users service', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        runTransactionMock.mockReset();
    });

    const userId = 'user-1';
    const orgId = 'org-1';
    const docRef = {kind: 'doc-ref'};

    describe('getUser', () => {
        test('returns user data when document exists', async () => {
            const userData = {
                organizationId: orgId,
                firstName: 'John',
                lastName: 'Doe',
                email: 'john@example.com',
                role: 'manager' as UserRole,
                venueIds: ['venue-1'],
                isActive: true,
                createdAt: '18/06/2026',
                updatedAt: '18/06/2026',
            };

            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockResolvedValue({
                id: userId,
                exists: () => true,
                data: () => userData,
            });

            const result = await getUser(userId);

            expect(result).toEqual({id: userId, ...userData});
            expect(firestoreModuleMocks.docMock).toHaveBeenCalledWith(
                firebaseInstanceMocks.dbMock,
                'users',
                userId
            );
        });

        test('returns null when document does not exist', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockResolvedValue({
                id: userId,
                exists: () => false,
                data: () => undefined,
            });

            const result = await getUser(userId);

            expect(result).toBeNull();
        });

        test('throws FirestoreServiceError on SDK error', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockRejectedValue({
                code: 'firestore/permission-denied',
                message: 'Missing permissions.',
            });

            await expect(getUser(userId)).rejects.toThrow(FirestoreServiceError);
            await expect(getUser(userId)).rejects.toMatchObject({
                code: 'firestore/permission-denied',
            });
        });
    });

    describe('getUsersByOrganization', () => {
        test('returns users for the organization', async () => {
            const users = [
                {
                    id: 'u1',
                    firstName: 'John',
                    lastName: 'Doe',
                    email: 'john@test.com',
                    role: 'manager' as UserRole,
                    organizationId: orgId,
                    venueIds: ['v1'],
                    isActive: true,
                },
                {
                    id: 'u2',
                    firstName: 'Jane',
                    lastName: 'Smith',
                    email: 'jane@test.com',
                    role: 'hostess' as UserRole,
                    organizationId: orgId,
                    venueIds: ['v1', 'v2'],
                    isActive: true,
                },
            ];

            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({
                docs: users.map((u) => ({
                    id: u.id,
                    data: () => ({
                        firstName: u.firstName,
                        lastName: u.lastName,
                        email: u.email,
                        role: u.role,
                        organizationId: u.organizationId,
                        venueIds: u.venueIds,
                        isActive: u.isActive,
                    }),
                })),
            });

            const result = await getUsersByOrganization(orgId);

            expect(result).toHaveLength(2);
            expect(result[0].id).toBe('u1');
            expect(result[1].id).toBe('u2');
            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledWith('organizationId', '==', orgId);
        });

        test('returns empty array when no users exist', async () => {
            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({docs: []});

            const result = await getUsersByOrganization(orgId);

            expect(result).toEqual([]);
        });

        test('throws FirestoreServiceError on SDK error', async () => {
            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockRejectedValue({
                code: 'firestore/unavailable',
                message: 'Service unavailable.',
            });

            await expect(getUsersByOrganization(orgId)).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('createUser', () => {
        test('creates user with setDoc, defaults, and server timestamps', async () => {
            const timestampToken = Symbol('server-timestamp');
            const inputData = {
                organizationId: orgId,
                firstName: 'John',
                lastName: 'Doe',
                email: 'john@example.com',
                role: 'manager' as UserRole,
            };

            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);
            firestoreModuleMocks.setDocMock.mockResolvedValue(undefined);

            await createUser(userId, inputData);

            expect(firestoreModuleMocks.setDocMock).toHaveBeenCalledWith(docRef, {
                ...inputData,
                phoneNumber: null,
                venueIds: [],
                isActive: true,
                createdBy: null,
                createdAt: timestampToken,
                updatedAt: timestampToken,
            });
        });

        test('creates user with provided venueIds', async () => {
            const timestampToken = Symbol('server-timestamp');
            const inputData = {
                organizationId: orgId,
                firstName: 'Jane',
                lastName: 'Smith',
                email: 'jane@example.com',
                role: 'hostess' as UserRole,
                venueIds: ['venue-1', 'venue-2'],
            };

            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);
            firestoreModuleMocks.setDocMock.mockResolvedValue(undefined);

            await createUser(userId, inputData);

            expect(firestoreModuleMocks.setDocMock).toHaveBeenCalledWith(docRef, {
                ...inputData,
                phoneNumber: null,
                venueIds: ['venue-1', 'venue-2'],
                isActive: true,
                createdBy: null,
                createdAt: timestampToken,
                updatedAt: timestampToken,
            });
        });

        test('preserves isActive=false and createdBy when provided', async () => {
            const timestampToken = Symbol('server-timestamp');
            const inputData = {
                organizationId: orgId,
                firstName: 'Jane',
                lastName: 'Smith',
                email: 'jane@example.com',
                role: 'hostess' as UserRole,
                isActive: false,
                createdBy: 'creator-1',
            };

            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);
            firestoreModuleMocks.setDocMock.mockResolvedValue(undefined);

            await createUser(userId, inputData);

            expect(firestoreModuleMocks.setDocMock).toHaveBeenCalledWith(docRef, {
                ...inputData,
                phoneNumber: null,
                venueIds: [],
                isActive: false,
                createdBy: 'creator-1',
                createdAt: timestampToken,
                updatedAt: timestampToken,
            });
        });

        test('writes a supplied canonical phone number', async () => {
            const timestampToken = Symbol('server-timestamp');
            const inputData = {
                organizationId: orgId,
                firstName: 'John',
                lastName: 'Doe',
                email: 'john@example.com',
                phoneNumber: '+1 555 0100',
                role: 'manager' as UserRole,
            };

            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);
            firestoreModuleMocks.setDocMock.mockResolvedValue(undefined);

            await createUser(userId, inputData);

            expect(firestoreModuleMocks.setDocMock).toHaveBeenCalledWith(docRef, {
                ...inputData,
                phoneNumber: '+1 555 0100',
                venueIds: [],
                isActive: true,
                createdBy: null,
                createdAt: timestampToken,
                updatedAt: timestampToken,
            });
        });

        test('throws FirestoreServiceError on SDK error', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.setDocMock.mockRejectedValue({
                code: 'firestore/aborted',
                message: 'Transaction aborted.',
            });

            await expect(
                createUser(userId, {
                    organizationId: orgId,
                    firstName: 'Test',
                    lastName: 'User',
                    email: 'test@example.com',
                    role: 'staff',
                })
            ).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('createUserIfAbsent', () => {
        const ownerInput = {
            uid: userId,
            organizationId: userId,
            firstName: 'Venue',
            lastName: 'Owner',
            email: 'owner@example.com',
            role: 'venue_owner' as UserRole,
        };

        function transactionStub(exists: boolean, data?: Record<string, unknown>): MockedTransaction {
            return {
                get: vi.fn().mockResolvedValue({exists: () => exists, data: () => data}),
                set: vi.fn(),
            };
        }

        function runWith(transaction: MockedTransaction): void {
            runTransactionMock.mockImplementation(
                async (_db: unknown, update: (tx: MockedTransaction) => Promise<boolean>) => update(transaction)
            );
        }

        test('creates the owner doc inside a transaction with uid === document id', async () => {
            const timestampToken = Symbol('server-timestamp');
            const transaction = transactionStub(false);
            runWith(transaction);

            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);

            const created = await createUserIfAbsent(userId, ownerInput);

            expect(runTransactionMock).toHaveBeenCalledWith(firebaseInstanceMocks.dbMock, expect.any(Function));
            expect(transaction.get).toHaveBeenCalledWith(docRef);
            expect(transaction.set).toHaveBeenCalledWith(docRef, {
                ...ownerInput,
                phoneNumber: null,
                uid: userId,
                venueIds: [],
                isActive: true,
                createdBy: null,
                createdAt: timestampToken,
                updatedAt: timestampToken,
            });
            expect(created).toBe(true);
        });

        test('does not write when the profile already exists', async () => {
            const transaction = transactionStub(true, {
                uid: userId,
                firstName: 'Alex',
                phoneNumber: '555-0100',
                role: 'venue_owner',
            });
            runWith(transaction);
            firestoreModuleMocks.docMock.mockReturnValue(docRef);

            const created = await createUserIfAbsent(userId, {
                ...ownerInput,
                firstName: 'Overwrite',
            });

            expect(created).toBe(false);
            expect(transaction.set).not.toHaveBeenCalled();
        });

        test('two stale-cache callers result in one write and keep the first profile intact', async () => {
            let stored: {exists: boolean; data?: Record<string, unknown>} = {exists: false};
            const transaction: MockedTransaction = {
                get: vi.fn().mockImplementation(async () => ({
                    exists: () => stored.exists,
                    data: () => stored.data,
                })),
                set: vi.fn().mockImplementation((_ref: unknown, payload: Record<string, unknown>) => {
                    stored = {exists: true, data: payload};
                }),
            };
            runWith(transaction);
            firestoreModuleMocks.docMock.mockReturnValue(docRef);

            const first = await createUserIfAbsent(userId, ownerInput);
            const second = await createUserIfAbsent(userId, {
                ...ownerInput,
                firstName: 'Overwrite',
                email: 'different@example.com',
            });

            expect([first, second]).toEqual([true, false]);
            expect(transaction.set).toHaveBeenCalledTimes(1);
            expect(stored.data).toEqual(expect.objectContaining({uid: userId, firstName: 'Venue'}));
            expect(stored.data).not.toHaveProperty('email', 'different@example.com');
        });

        test('maps transaction failures to FirestoreServiceError', async () => {
            runTransactionMock.mockRejectedValue({
                code: 'firestore/aborted',
                message: 'Transaction aborted.',
            });
            firestoreModuleMocks.docMock.mockReturnValue(docRef);

            await expect(createUserIfAbsent(userId, ownerInput)).rejects.toThrow(FirestoreServiceError);
            await expect(createUserIfAbsent(userId, ownerInput)).rejects.toMatchObject({
                code: 'firestore/aborted',
            });
        });
    });

    describe('createUserAccount', () => {
        const authInput = {
            organizationId: orgId,
            firstName: 'Auth',
            lastName: 'User',
            email: 'auth@luminus.org',
            role: 'manager' as UserRole,
            venueIds: ['venue-1'],
            isActive: false,
            createdBy: 'creator-1',
        };

        function okResponse(body: unknown): Response {
            return {
                ok: true,
                status: 200,
                json: vi.fn().mockResolvedValue(body),
            } as unknown as Response;
        }

        function errorResponse(message: string): Response {
            return {
                ok: false,
                status: 400,
                json: vi.fn().mockResolvedValue({error: {code: 400, message}}),
            } as unknown as Response;
        }

        beforeEach(() => {
            fetchMock.mockReset();
            vi.stubGlobal('fetch', fetchMock);
        });

        afterEach(() => {
            vi.unstubAllGlobals();
        });

        test('creates an Auth account and a user document at the Auth UID', async () => {
            const timestampToken = Symbol('server-timestamp');
            fetchMock.mockResolvedValue(okResponse({localId: 'auth-uid-1', idToken: 'token-1'}));
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);
            firestoreModuleMocks.setDocMock.mockResolvedValue(undefined);

            const result = await createUserAccount(authInput, 'password123');

            expect(result).toBe('auth-uid-1');
            expect(fetchMock).toHaveBeenCalledTimes(1);

            const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
            expect(url).toContain('accounts:signUp');
            expect(url).toContain('key=test-api-key');
            expect(JSON.parse(init.body as string)).toEqual({
                email: 'auth@luminus.org',
                password: 'password123',
                returnSecureToken: true,
            });

            // The user document is written AT the Auth UID — never an auto ID.
            expect(firestoreModuleMocks.docMock).toHaveBeenCalledWith(
                firebaseInstanceMocks.dbMock,
                'users',
                'auth-uid-1'
            );
            expect(firestoreModuleMocks.setDocMock).toHaveBeenCalledWith(docRef, {
                ...authInput,
                phoneNumber: null,
                venueIds: ['venue-1'],
                isActive: false,
                createdBy: 'creator-1',
                createdAt: timestampToken,
                updatedAt: timestampToken,
            });
        });

        test.each([
            ['EMAIL_EXISTS', 'auth/email-already-in-use'],
            ['INVALID_EMAIL', 'auth/invalid-email'],
            ['WEAK_PASSWORD', 'auth/weak-password'],
            ['OPERATION_NOT_ALLOWED', 'auth/operation-not-allowed'],
            ['TOO_MANY_ATTEMPTS_TRY_LATER', 'auth/too-many-requests'],
        ])('maps Identity Toolkit error %s to %s', async (toolkitMessage, expectedCode) => {
            fetchMock.mockResolvedValue(errorResponse(toolkitMessage));

            await expect(createUserAccount(authInput, 'password123')).rejects.toMatchObject({
                code: expectedCode,
            });
            expect(firestoreModuleMocks.setDocMock).not.toHaveBeenCalled();
        });

        test('maps a non-JSON REST error body to an unknown auth error', async () => {
            fetchMock.mockResolvedValue({
                ok: false,
                status: 500,
                json: vi.fn().mockRejectedValue(new SyntaxError('Unexpected token')),
            } as unknown as Response);

            await expect(createUserAccount(authInput, 'password123')).rejects.toMatchObject({
                code: 'auth/unknown',
            });
        });

        test('maps a network failure to a friendly auth error', async () => {
            fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));

            await expect(createUserAccount(authInput, 'password123')).rejects.toMatchObject({
                code: 'auth/network-request-failed',
            });
        });

        test('rolls back the Auth account when the user write fails and rethrows the original error', async () => {
            fetchMock.mockResolvedValueOnce(okResponse({localId: 'auth-uid-2', idToken: 'token-2'}));
            fetchMock.mockResolvedValueOnce(okResponse({}));
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.setDocMock.mockRejectedValue({
                code: 'firestore/aborted',
                message: 'Transaction aborted.',
            });

            await expect(createUserAccount(authInput, 'password123')).rejects.toMatchObject({
                code: 'firestore/aborted',
            });

            expect(fetchMock).toHaveBeenCalledTimes(2);
            const [, rollbackCall] = fetchMock.mock.calls as [string, RequestInit][];
            expect(rollbackCall[0]).toContain('accounts:delete');
            expect(JSON.parse(rollbackCall[1].body as string)).toEqual({idToken: 'token-2'});
        });

        test('does not mask the original error when the rollback itself fails', async () => {
            fetchMock.mockResolvedValueOnce(okResponse({localId: 'auth-uid-3', idToken: 'token-3'}));
            fetchMock.mockRejectedValueOnce(new TypeError('Network down'));
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.setDocMock.mockRejectedValue({
                code: 'firestore/permission-denied',
                message: 'No permission.',
            });

            await expect(createUserAccount(authInput, 'password123')).rejects.toMatchObject({
                code: 'firestore/permission-denied',
            });
        });
    });

    describe('updateUser', () => {
        test('updates user with partial data and server timestamp', async () => {
            const timestampToken = Symbol('server-timestamp');

            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);
            firestoreModuleMocks.updateDocMock.mockResolvedValue(undefined);

            await updateUser(userId, {firstName: 'Updated', role: 'venue_owner'});

            expect(firestoreModuleMocks.updateDocMock).toHaveBeenCalledWith(docRef, {
                firstName: 'Updated',
                role: 'venue_owner',
                updatedAt: timestampToken,
            });
        });

        test('throws FirestoreServiceError on SDK error', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.updateDocMock.mockRejectedValue({
                code: 'firestore/not-found',
                message: 'Document not found.',
            });

            await expect(updateUser(userId, {firstName: 'Test'})).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('deleteUser', () => {
        test('deletes user document', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.deleteDocMock.mockResolvedValue(undefined);

            await deleteUser(userId);

            expect(firestoreModuleMocks.deleteDocMock).toHaveBeenCalledWith(docRef);
        });

        test('throws FirestoreServiceError on SDK error', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.deleteDocMock.mockRejectedValue({
                code: 'firestore/permission-denied',
                message: 'No permission.',
            });

            await expect(deleteUser(userId)).rejects.toThrow(FirestoreServiceError);
        });
    });
});

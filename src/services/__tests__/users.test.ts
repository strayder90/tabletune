import {beforeEach, describe, expect, test, vi} from 'vitest';

import {
    getUser,
    getUsersByOrganization,
    createUser,
    createUserAutoId,
    updateUser,
    deleteUser,
} from '@/services/users';
import {FirestoreServiceError} from '@/services/errors';
import type {MockedFirestoreModule, MockedFirebaseInstance} from '@/services/__tests__/types';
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

vi.mock('firebase/firestore', () => ({
    doc: firestoreModuleMocks.docMock,
    getDoc: firestoreModuleMocks.getDocMock,
    getDocs: firestoreModuleMocks.getDocsMock,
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
}));

vi.mock('@/firebase/firebase', () => ({
    db: firebaseInstanceMocks.dbMock,
}));

describe('users service', () => {
    beforeEach(() => {
        vi.clearAllMocks();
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
                venueIds: ['venue-1', 'venue-2'],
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

    describe('createUserAutoId', () => {
        test('creates user with auto-generated ID and returns it', async () => {
            const timestampToken = Symbol('server-timestamp');
            const inputData = {
                organizationId: orgId,
                firstName: 'Auto',
                lastName: 'User',
                email: 'auto@luminus.org',
                role: 'staff' as UserRole,
                venueIds: ['venue-1'],
            };

            const colRef = {kind: 'collection-ref'};
            const autoDocRef = {kind: 'auto-doc-ref', id: 'auto-generated-id'};

            firestoreModuleMocks.collectionMock.mockReturnValue(colRef);
            firestoreModuleMocks.docMock.mockReturnValue(autoDocRef);
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);
            firestoreModuleMocks.setDocMock.mockResolvedValue(undefined);

            const result = await createUserAutoId(inputData);

            expect(result).toBe('auto-generated-id');
            expect(firestoreModuleMocks.collectionMock).toHaveBeenCalledWith(
                firebaseInstanceMocks.dbMock,
                'users'
            );
            expect(firestoreModuleMocks.docMock).toHaveBeenCalledWith(colRef);
            expect(firestoreModuleMocks.setDocMock).toHaveBeenCalledWith(autoDocRef, {
                ...inputData,
                venueIds: ['venue-1'],
                isActive: true,
                createdAt: timestampToken,
                updatedAt: timestampToken,
            });
        });

        test('creates user with default venueIds when not provided', async () => {
            const timestampToken = Symbol('server-timestamp');
            const inputData = {
                organizationId: orgId,
                firstName: 'No',
                lastName: 'Venues',
                email: 'no-venue@luminus.org',
                role: 'manager' as UserRole,
            };

            const colRef = {kind: 'collection-ref'};
            const autoDocRef = {kind: 'auto-doc-ref', id: 'auto-id-2'};

            firestoreModuleMocks.collectionMock.mockReturnValue(colRef);
            firestoreModuleMocks.docMock.mockReturnValue(autoDocRef);
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);
            firestoreModuleMocks.setDocMock.mockResolvedValue(undefined);

            const result = await createUserAutoId(inputData);

            expect(result).toBe('auto-id-2');
            expect(firestoreModuleMocks.setDocMock).toHaveBeenCalledWith(autoDocRef, {
                ...inputData,
                venueIds: [],
                isActive: true,
                createdAt: timestampToken,
                updatedAt: timestampToken,
            });
        });

        test('throws FirestoreServiceError on SDK error', async () => {
            const colRef = {kind: 'collection-ref'};
            const autoDocRef = {kind: 'auto-doc-ref', id: 'err-id'};

            firestoreModuleMocks.collectionMock.mockReturnValue(colRef);
            firestoreModuleMocks.docMock.mockReturnValue(autoDocRef);
            firestoreModuleMocks.setDocMock.mockRejectedValue({
                code: 'firestore/aborted',
                message: 'Transaction aborted.',
            });

            await expect(
                createUserAutoId({
                    organizationId: orgId,
                    firstName: 'Err',
                    lastName: 'Test',
                    email: 'err@test.com',
                    role: 'hostess',
                })
            ).rejects.toThrow(FirestoreServiceError);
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

import {beforeEach, describe, expect, test, vi} from 'vitest';

import {
    getVenue,
    getVenuesByOrganization,
    createVenue,
    updateVenue,
    deleteVenue,
} from '@/services/venues';
import {FirestoreServiceError} from '@/services/errors';
import type {MockedFirestoreModule, MockedFirebaseInstance} from '@/services/__tests__/types';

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

describe('venues service', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    const venueId = 'venue-1';
    const orgId = 'org-1';
    const docRef = {kind: 'doc-ref'};

    describe('getVenue', () => {
        test('returns venue data when document exists', async () => {
            const venueData = {
                organizationId: orgId,
                name: 'Main Venue',
                type: 'nightclub',
                address: '123 Main St',
                ownerId: 'user-1',
                createdAt: {toDate: vi.fn()},
                updatedAt: {toDate: vi.fn()},
            };

            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockResolvedValue({
                id: venueId,
                exists: () => true,
                data: () => venueData,
            });

            const result = await getVenue(venueId);

            expect(result).toEqual({id: venueId, ...venueData});
        });

        test('returns null when document does not exist', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockResolvedValue({
                id: venueId,
                exists: () => false,
                data: () => undefined,
            });

            const result = await getVenue(venueId);

            expect(result).toBeNull();
        });

        test('throws FirestoreServiceError on SDK error', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockRejectedValue({
                code: 'firestore/permission-denied',
                message: 'Missing permissions.',
            });

            await expect(getVenue(venueId)).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('getVenuesByOrganization', () => {
        test('returns venues for the organization', async () => {
            const venues = [
                {id: 'v1', organizationId: orgId, name: 'Venue 1', type: 'bar', address: 'Addr 1', ownerId: 'u1'},
                {id: 'v2', organizationId: orgId, name: 'Venue 2', type: 'restaurant', address: 'Addr 2', ownerId: 'u1'},
            ];

            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({
                docs: venues.map((v) => ({
                    id: v.id,
                    data: () => ({
                        organizationId: v.organizationId,
                        name: v.name,
                        type: v.type,
                        address: v.address,
                        ownerId: v.ownerId,
                    }),
                })),
            });

            const result = await getVenuesByOrganization(orgId);

            expect(result).toHaveLength(2);
            expect(result[0].id).toBe('v1');
            expect(result[1].id).toBe('v2');
            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledWith('organizationId', '==', orgId);
        });

        test('returns empty array when no venues exist', async () => {
            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({docs: []});

            const result = await getVenuesByOrganization(orgId);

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

            await expect(getVenuesByOrganization(orgId)).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('createVenue', () => {
        test('creates venue with server timestamps', async () => {
            const timestampToken = Symbol('server-timestamp');
            const inputData = {
                organizationId: orgId,
                name: 'New Venue',
                type: 'lounge' as const,
                address: '456 Oak Ave',
                ownerId: 'user-1',
            };

            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);
            firestoreModuleMocks.setDocMock.mockResolvedValue(undefined);

            await createVenue(venueId, inputData);

            expect(firestoreModuleMocks.setDocMock).toHaveBeenCalledWith(docRef, {
                ...inputData,
                createdAt: timestampToken,
                updatedAt: timestampToken,
            });
        });

        test('throws FirestoreServiceError on SDK error', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.setDocMock.mockRejectedValue({
                code: 'firestore/aborted',
                message: 'Aborted.',
            });

            await expect(
                createVenue(venueId, {organizationId: orgId, name: 'Test', type: 'bar', address: 'Addr', ownerId: 'u1'})
            ).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('updateVenue', () => {
        test('updates venue with partial data and server timestamp', async () => {
            const timestampToken = Symbol('server-timestamp');

            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);
            firestoreModuleMocks.updateDocMock.mockResolvedValue(undefined);

            await updateVenue(venueId, {name: 'Updated Venue'});

            expect(firestoreModuleMocks.updateDocMock).toHaveBeenCalledWith(docRef, {
                name: 'Updated Venue',
                updatedAt: timestampToken,
            });
        });

        test('throws FirestoreServiceError on SDK error', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.updateDocMock.mockRejectedValue({
                code: 'firestore/not-found',
                message: 'Not found.',
            });

            await expect(updateVenue(venueId, {name: 'Test'})).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('deleteVenue', () => {
        test('deletes venue document', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.deleteDocMock.mockResolvedValue(undefined);

            await deleteVenue(venueId);

            expect(firestoreModuleMocks.deleteDocMock).toHaveBeenCalledWith(docRef);
        });

        test('throws FirestoreServiceError on SDK error', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.deleteDocMock.mockRejectedValue({
                code: 'firestore/permission-denied',
                message: 'No permission.',
            });

            await expect(deleteVenue(venueId)).rejects.toThrow(FirestoreServiceError);
        });
    });
});

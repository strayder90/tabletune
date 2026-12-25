import {beforeEach, describe, expect, test, vi} from 'vitest';

import {
    getFloorMapsByOwner,
    createFloorMap,
} from '@/services/floors';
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
}));

vi.mock('@/firebase/firebase', () => ({
    db: firebaseInstanceMocks.dbMock,
}));

describe('floors service', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    const ownerId = 'user-1';

    describe('getFloorMapsByOwner', () => {
        test('returns floor maps for the owner', async () => {
            const floorMaps = [
                {id: 'f1', name: 'Main Floor', ownerId},
                {id: 'f2', name: 'VIP Lounge', ownerId},
            ];

            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({
                docs: floorMaps.map((f) => ({
                    id: f.id,
                    data: () => ({
                        name: f.name,
                        ownerId: f.ownerId,
                    }),
                })),
            });

            const result = await getFloorMapsByOwner(ownerId);

            expect(result).toHaveLength(2);
            expect(result[0].id).toBe('f1');
            expect(result[1].id).toBe('f2');
            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledWith('ownerId', '==', ownerId);
        });

        test('returns empty array when no floor maps exist', async () => {
            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({docs: []});

            const result = await getFloorMapsByOwner(ownerId);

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

            await expect(getFloorMapsByOwner(ownerId)).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('createFloorMap', () => {
        test('creates floor map with auto-generated ID and server timestamps', async () => {
            const timestampToken = Symbol('server-timestamp');
            const inputData = {
                name: 'Main Floor',
                ownerId,
                venueId: null,
                createdBy: 'user1',
                updatedBy: 'user1',
            };
            const newDocRef = {id: 'new-floor-1', kind: 'doc-ref'};

            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.addDocMock.mockResolvedValue(newDocRef);
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);

            const result = await createFloorMap(inputData);

            expect(result).toBe('new-floor-1');
            expect(firestoreModuleMocks.addDocMock).toHaveBeenCalledWith(
                {kind: 'collection'},
                {
                    ...inputData,
                    createdAt: timestampToken,
                    updatedAt: timestampToken,
                }
            );
        });

        test('throws FirestoreServiceError on SDK error', async () => {
            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.addDocMock.mockRejectedValue({
                code: 'firestore/aborted',
                message: 'Aborted.',
            });

            await expect(
                createFloorMap({name: 'Test', ownerId, venueId: null, createdBy: 'user1', updatedBy: 'user1'})
            ).rejects.toThrow(FirestoreServiceError);
        });
    });
});

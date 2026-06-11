import {beforeEach, describe, expect, test, vi} from 'vitest';

import {
    getFloorMap,
    getFloorMapsByVenue,
    getActiveFloorMap,
    createFloorMap,
    updateFloorMap,
    setActiveFloorMap,
    deleteFloorMap,
} from '@/services/floorMaps';
import {FirestoreServiceError} from '@/services/errors';
import type {MockedFirestoreModule, MockedFirebaseInstance, MockedBatch} from '@/services/__tests__/types';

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

describe('floorMaps service', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    const mapId = 'map-1';
    const venueId = 'venue-1';
    const orgId = 'org-1';
    const docRef = {kind: 'doc-ref'};

    describe('getFloorMap', () => {
        test('returns floor map data when document exists', async () => {
            const mapData = {
                venueId,
                organizationId: orgId,
                name: 'Friday Setup',
                activeMap: true,
                canvasWidth: 1920,
                canvasHeight: 1080,
                gridStep: 24,
                createdAt: {toDate: vi.fn()},
                updatedAt: {toDate: vi.fn()},
            };

            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockResolvedValue({
                id: mapId,
                exists: () => true,
                data: () => mapData,
            });

            const result = await getFloorMap(mapId);

            expect(result).toEqual({id: mapId, ...mapData});
        });

        test('returns null when document does not exist', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockResolvedValue({
                id: mapId,
                exists: () => false,
                data: () => undefined,
            });

            const result = await getFloorMap(mapId);

            expect(result).toBeNull();
        });

        test('throws FirestoreServiceError on SDK error', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockRejectedValue({
                code: 'firestore/permission-denied',
                message: 'Missing permissions.',
            });

            await expect(getFloorMap(mapId)).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('getFloorMapsByVenue', () => {
        test('returns floor maps ordered by updatedAt desc', async () => {
            const maps = [
                {id: 'm1', name: 'Map 1', venueId, organizationId: orgId, activeMap: false},
                {id: 'm2', name: 'Map 2', venueId, organizationId: orgId, activeMap: true},
            ];

            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.orderByMock.mockReturnValue({kind: 'order-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({
                docs: maps.map((m) => ({
                    id: m.id,
                    data: () => ({
                        name: m.name,
                        venueId: m.venueId,
                        organizationId: m.organizationId,
                        activeMap: m.activeMap,
                    }),
                })),
            });

            const result = await getFloorMapsByVenue(venueId);

            expect(result).toHaveLength(2);
            expect(result[0].id).toBe('m1');
            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledWith('venueId', '==', venueId);
            expect(firestoreModuleMocks.orderByMock).toHaveBeenCalledWith('updatedAt', 'desc');
        });

        test('returns empty array when no floor maps exist', async () => {
            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.orderByMock.mockReturnValue({kind: 'order-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({docs: []});

            const result = await getFloorMapsByVenue(venueId);

            expect(result).toEqual([]);
        });

        test('throws FirestoreServiceError on SDK error', async () => {
            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.orderByMock.mockReturnValue({kind: 'order-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockRejectedValue({
                code: 'firestore/unavailable',
                message: 'Unavailable.',
            });

            await expect(getFloorMapsByVenue(venueId)).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('getActiveFloorMap', () => {
        test('returns the active floor map', async () => {
            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({
                docs: [
                    {
                        id: 'active-map',
                        data: () => ({
                            venueId,
                            organizationId: orgId,
                            name: 'Active Map',
                            activeMap: true,
                            canvasWidth: 1920,
                            canvasHeight: 1080,
                            gridStep: 24,
                        }),
                    },
                ],
            });

            const result = await getActiveFloorMap(venueId);

            expect(result).not.toBeNull();
            expect(result!.id).toBe('active-map');
            expect(result!.activeMap).toBe(true);
            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledWith('activeMap', '==', true);
        });

        test('returns null when no active map exists', async () => {
            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({docs: [], empty: true});

            const result = await getActiveFloorMap(venueId);

            expect(result).toBeNull();
        });

        test('throws FirestoreServiceError on SDK error', async () => {
            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockRejectedValue({
                code: 'firestore/unavailable',
                message: 'Unavailable.',
            });

            await expect(getActiveFloorMap(venueId)).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('createFloorMap', () => {
        test('creates floor map with auto-ID and default activeMap', async () => {
            const timestampToken = Symbol('server-timestamp');
            const inputData = {
                venueId,
                organizationId: orgId,
                name: 'New Map',
                canvasWidth: 1920,
                canvasHeight: 1080,
                gridStep: 24,
            };
            const newDocRef = {id: 'new-map-1', kind: 'doc-ref'};

            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.addDocMock.mockResolvedValue(newDocRef);
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);

            const result = await createFloorMap(inputData);

            expect(result).toBe('new-map-1');
            expect(firestoreModuleMocks.addDocMock).toHaveBeenCalledWith(
                {kind: 'collection'},
                {
                    ...inputData,
                    activeMap: false,
                    createdAt: timestampToken,
                    updatedAt: timestampToken,
                }
            );
        });

        test('creates floor map with activeMap set to true', async () => {
            const timestampToken = Symbol('server-timestamp');
            const inputData = {
                venueId,
                organizationId: orgId,
                name: 'Active Map',
                activeMap: true,
                canvasWidth: 1920,
                canvasHeight: 1080,
                gridStep: 24,
            };
            const newDocRef = {id: 'active-map-1', kind: 'doc-ref'};

            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.addDocMock.mockResolvedValue(newDocRef);
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);

            const result = await createFloorMap(inputData);

            expect(result).toBe('active-map-1');
            expect(firestoreModuleMocks.addDocMock).toHaveBeenCalledWith(
                {kind: 'collection'},
                {
                    ...inputData,
                    activeMap: true,
                    createdAt: timestampToken,
                    updatedAt: timestampToken,
                }
            );
        });

        test('throws FirestoreServiceError on SDK error', async () => {
            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.addDocMock.mockRejectedValue({
                code: 'firestore/permission-denied',
                message: 'No permission.',
            });

            await expect(
                createFloorMap({venueId, organizationId: orgId, name: 'Test', canvasWidth: 100, canvasHeight: 100, gridStep: 10})
            ).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('updateFloorMap', () => {
        test('updates floor map with partial data and server timestamp', async () => {
            const timestampToken = Symbol('server-timestamp');

            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);
            firestoreModuleMocks.updateDocMock.mockResolvedValue(undefined);

            await updateFloorMap(mapId, {name: 'Updated Map', canvasWidth: 1600});

            expect(firestoreModuleMocks.updateDocMock).toHaveBeenCalledWith(docRef, {
                name: 'Updated Map',
                canvasWidth: 1600,
                updatedAt: timestampToken,
            });
        });

        test('throws FirestoreServiceError on SDK error', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.updateDocMock.mockRejectedValue({
                code: 'firestore/not-found',
                message: 'Not found.',
            });

            await expect(updateFloorMap(mapId, {name: 'Test'})).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('setActiveFloorMap', () => {
        test('sets target map as active and deactivates others via batch write', async () => {
            const timestampToken = Symbol('server-timestamp');
            const targetMapId = 'map-2';

            const batch: MockedBatch = {
                update: vi.fn(),
                commit: vi.fn().mockResolvedValue(undefined),
            };

            const allMaps = [
                {id: 'map-1', ref: {kind: 'ref-1'}},
                {id: 'map-2', ref: {kind: 'ref-2'}},
                {id: 'map-3', ref: {kind: 'ref-3'}},
            ];

            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({
                docs: allMaps.map((m) => ({
                    id: m.id,
                    ref: m.ref,
                    data: () => ({}),
                })),
            });
            firestoreModuleMocks.writeBatchMock.mockReturnValue(batch);
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);

            await setActiveFloorMap(venueId, targetMapId);

            // map-1 and map-3 should be deactivated
            expect(batch.update).toHaveBeenCalledWith({kind: 'ref-1'}, {activeMap: false, updatedAt: timestampToken});
            expect(batch.update).toHaveBeenCalledWith({kind: 'ref-3'}, {activeMap: false, updatedAt: timestampToken});
            // map-2 should be activated
            expect(batch.update).toHaveBeenCalledWith({kind: 'ref-2'}, {activeMap: true, updatedAt: timestampToken});
            expect(batch.commit).toHaveBeenCalledOnce();
        });

        test('handles venue with no maps gracefully', async () => {
            const batch: MockedBatch = {
                update: vi.fn(),
                commit: vi.fn().mockResolvedValue(undefined),
            };

            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({docs: []});
            firestoreModuleMocks.writeBatchMock.mockReturnValue(batch);
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(Symbol('ts'));

            await setActiveFloorMap(venueId, 'nonexistent-map');

            expect(batch.update).not.toHaveBeenCalled();
            expect(batch.commit).toHaveBeenCalledOnce();
        });

        test('throws FirestoreServiceError on SDK error', async () => {
            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockRejectedValue({
                code: 'firestore/unavailable',
                message: 'Unavailable.',
            });

            await expect(setActiveFloorMap(venueId, mapId)).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('deleteFloorMap', () => {
        test('deletes floor map document', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.deleteDocMock.mockResolvedValue(undefined);

            await deleteFloorMap(mapId);

            expect(firestoreModuleMocks.deleteDocMock).toHaveBeenCalledWith(docRef);
        });

        test('throws FirestoreServiceError on SDK error', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.deleteDocMock.mockRejectedValue({
                code: 'firestore/permission-denied',
                message: 'No permission.',
            });

            await expect(deleteFloorMap(mapId)).rejects.toThrow(FirestoreServiceError);
        });
    });
});

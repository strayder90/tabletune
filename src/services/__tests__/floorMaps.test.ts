import {beforeEach, describe, expect, test, vi} from 'vitest';

import {
    getFloorMap,
    getFloorMapsByVenue,
    getActiveFloorMap,
    createFloorMap,
    addSecondFloor,
    updateFloorMap,
    setActiveFloorMap,
    deleteFloorMap,
    getFloorMapUsage,
} from '@/services/floorMaps';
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
        limitMock: vi.fn(),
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

const runTransaction = vi.hoisted(() => vi.fn());
const related = vi.hoisted(() => ({tables: vi.fn(), reserved: vi.fn()}));
const batch = vi.hoisted(() => ({delete: vi.fn(), commit: vi.fn()}));

vi.mock('@/services/tables', () => ({getTablesByFloorMap: related.tables}));
vi.mock('@/services/reservations', () => ({findReservedTable: related.reserved}));

vi.mock('firebase/firestore', () => ({
    runTransaction,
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
    limit: firestoreModuleMocks.limitMock,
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

    test('only adds a second level if another editor has not created it first', async () => {
        const secondLevel = {canvasWidth: 800, canvasHeight: 600, gridStep: 24, backgroundColor: '#333333'};
        const update = vi.fn();
        const get = vi.fn().mockResolvedValueOnce({exists: () => true, data: () => ({})})
            .mockResolvedValueOnce({exists: () => true, data: () => ({secondLevel: {...secondLevel, canvasWidth: 1200}})});
        firestoreModuleMocks.docMock.mockReturnValue(docRef);
        runTransaction.mockImplementation((_db, callback) => callback({get, update}));
        await addSecondFloor(mapId, {secondLevel});
        expect(update).toHaveBeenCalledWith(docRef, expect.objectContaining({secondLevel}));
        await expect(addSecondFloor(mapId, {secondLevel})).rejects.toThrow('Floor 2 already exists');
        expect(update).toHaveBeenCalledOnce();
    });

    /**
     * Mocks the leading floor-map fetch. isFloorMapInUse / getFloorMapUsage
     * resolve the map doc FIRST (its organizationId scopes the reference
     * queries), so every test in those suites must prime getDoc with a
     * resolved map snapshot before queueing up subsequent reads.
     */
    function mockFloorMapFetch(organizationIdValue: string = orgId): void {
        firestoreModuleMocks.docMock.mockReturnValue(docRef);
        firestoreModuleMocks.getDocMock.mockResolvedValueOnce({
            id: mapId,
            exists: () => true,
            data: () => ({venueId, organizationId: organizationIdValue, name: 'Friday Setup'}),
        });
    }

    /**
     * Legacy onboarding maps carry NO organizationId — reference queries must
     * then fall back to an unscoped query instead of filtering on `undefined`.
     */
    function mockFloorMapFetchNoOrg(): void {
        firestoreModuleMocks.docMock.mockReturnValue(docRef);
        firestoreModuleMocks.getDocMock.mockResolvedValueOnce({
            id: mapId,
            exists: () => true,
            data: () => ({ownerId: 'user-1', name: 'Legacy Setup'}),
        });
    }

    describe('getFloorMap', () => {
        test('returns floor map data when document exists', async () => {
            const mapData = {
                venueId,
                name: 'Friday Setup',
                activeMap: true,
                canvasWidth: 1920,
                canvasHeight: 1080,
                gridStep: 24,
                createdAt: '18/06/2026',
                updatedAt: '18/06/2026',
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
        test('returns floor maps ordered by updatedAt desc, scoped by organizationId', async () => {
            const maps = [
                {id: 'm1', name: 'Map 1', venueId, activeMap: false},
                {id: 'm2', name: 'Map 2', venueId, activeMap: true},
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
                        activeMap: m.activeMap,
                    }),
                })),
            });

            const result = await getFloorMapsByVenue(venueId, orgId);

            expect(result).toHaveLength(2);
            expect(result[0].id).toBe('m1');
            // Contract: organizationId is MANDATORY (rules gate reads on it).
            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledWith('organizationId', '==', orgId);
            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledWith('venueId', '==', venueId);
            expect(firestoreModuleMocks.orderByMock).toHaveBeenCalledWith('updatedAt', 'desc');
        });

        test('returns empty array when no floor maps exist', async () => {
            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.orderByMock.mockReturnValue({kind: 'order-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({docs: []});

            const result = await getFloorMapsByVenue(venueId, orgId);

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

            await expect(getFloorMapsByVenue(venueId, orgId)).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('getActiveFloorMap', () => {
        test('returns the active floor map scoped by organizationId', async () => {
            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({
                docs: [
                    {
                        id: 'active-map',
                        data: () => ({
                            venueId,
                            name: 'Active Map',
                            activeMap: true,
                            canvasWidth: 1920,
                            canvasHeight: 1080,
                            gridStep: 24,
                        }),
                    },
                ],
            });

            const result = await getActiveFloorMap(venueId, orgId);

            expect(result).not.toBeNull();
            expect(result!.id).toBe('active-map');
            expect(result!.activeMap).toBe(true);
            // Contract: organizationId is MANDATORY (rules gate reads on it).
            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledWith('organizationId', '==', orgId);
            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledWith('venueId', '==', venueId);
            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledWith('activeMap', '==', true);
        });

        test('returns null when no active map exists', async () => {
            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({docs: [], empty: true});

            const result = await getActiveFloorMap(venueId, orgId);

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

            await expect(getActiveFloorMap(venueId, orgId)).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('createFloorMap', () => {
        test('creates floor map with auto-ID and default activeMap', async () => {
            const timestampToken = Symbol('server-timestamp');
            const inputData = {
                venueId,
                organizationId: 'org-1',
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
                organizationId: 'org-1',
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
                createFloorMap({venueId, name: 'Test',  organizationId: 'org-1', canvasWidth: 100, canvasHeight: 100, gridStep: 10})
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
        test('toggles activeMap on target map from false to true', async () => {
            const timestampToken = Symbol('server-timestamp');
            const targetMapId = 'map-1';

            firestoreModuleMocks.docMock.mockReturnValue({kind: 'doc-ref'});
            firestoreModuleMocks.getDocMock.mockResolvedValue({
                exists: () => true,
                data: () => ({activeMap: false}),
                id: targetMapId,
            });
            firestoreModuleMocks.updateDocMock.mockResolvedValue(undefined);
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);

            await setActiveFloorMap(venueId, targetMapId);

            expect(firestoreModuleMocks.updateDocMock).toHaveBeenCalledWith(
                {kind: 'doc-ref'},
                {activeMap: true, updatedAt: timestampToken},
            );
        });

        test('toggles activeMap on target map from true to false', async () => {
            const timestampToken = Symbol('server-timestamp');
            const targetMapId = 'map-1';

            firestoreModuleMocks.docMock.mockReturnValue({kind: 'doc-ref'});
            firestoreModuleMocks.getDocMock.mockResolvedValue({
                exists: () => true,
                data: () => ({activeMap: true}),
                id: targetMapId,
            });
            firestoreModuleMocks.updateDocMock.mockResolvedValue(undefined);
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);

            await setActiveFloorMap(venueId, targetMapId);

            expect(firestoreModuleMocks.updateDocMock).toHaveBeenCalledWith(
                {kind: 'doc-ref'},
                {activeMap: false, updatedAt: timestampToken},
            );
        });

        test('throws FirestoreServiceError when map not found', async () => {
            firestoreModuleMocks.docMock.mockReturnValue({kind: 'doc-ref'});
            firestoreModuleMocks.getDocMock.mockResolvedValue({
                exists: () => false,
                data: () => ({}),
            });

            await expect(setActiveFloorMap(venueId, mapId)).rejects.toThrow(FirestoreServiceError);
        });

        test('throws FirestoreServiceError on SDK fetch error', async () => {
            firestoreModuleMocks.docMock.mockReturnValue({kind: 'doc-ref'});
            firestoreModuleMocks.getDocMock.mockRejectedValue({
                code: 'firestore/unavailable',
                message: 'Unavailable.',
            });

            await expect(setActiveFloorMap(venueId, mapId)).rejects.toThrow(FirestoreServiceError);
        });

        test('throws FirestoreServiceError on SDK update error', async () => {
            const targetMapId = 'map-1';

            firestoreModuleMocks.docMock.mockReturnValue({kind: 'doc-ref'});
            firestoreModuleMocks.getDocMock.mockResolvedValue({
                exists: () => true,
                data: () => ({activeMap: false}),
                id: targetMapId,
            });
            firestoreModuleMocks.updateDocMock.mockRejectedValue({
                code: 'firestore/permission-denied',
                message: 'No permission.',
            });

            await expect(setActiveFloorMap(venueId, targetMapId)).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('deleteFloorMap', () => {
        beforeEach(() => {
            related.tables.mockResolvedValue([]);
            related.reserved.mockResolvedValue(null);
            batch.commit.mockResolvedValue(undefined);
            firestoreModuleMocks.writeBatchMock.mockReturnValue(batch);
        });

        test('deletes floor map when no references exist', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            mockFloorMapFetch();
            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.limitMock.mockReturnValue({kind: 'limit-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({docs: [], empty: true});

            await deleteFloorMap(mapId);

            expect(batch.delete).toHaveBeenCalledExactlyOnceWith(docRef);
            expect(batch.commit).toHaveBeenCalledOnce();
            expect(firestoreModuleMocks.limitMock).toHaveBeenCalledWith(1);
            expect(firestoreModuleMocks.getDocsMock).toHaveBeenCalledTimes(2);
        });

        test('throws floor-map-in-use when events doc references map', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            mockFloorMapFetch();
            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.limitMock.mockReturnValue({kind: 'limit-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({
                docs: [{id: 'event-1'}],
                empty: false,
            });

            const result = deleteFloorMap(mapId);
            await expect(result).rejects.toBeInstanceOf(FirestoreServiceError);
            await expect(result).rejects.toMatchObject({
                code: 'floor-map-in-use',
                message: 'This floor map cannot be deleted because it is already in use by events.',
            });
            expect(batch.commit).not.toHaveBeenCalled();

            // Contract: the events reference query is constructed against the
            // `events` collection on `floorMapSnapshotId == mapId`, scoped to
            // the map's own organization (security rules gate events reads on org).
            expect(firestoreModuleMocks.collectionMock).toHaveBeenCalledWith({kind: 'db'}, 'events');
            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledWith('organizationId', '==', orgId);
            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledWith('floorMapSnapshotId', '==', mapId);
            // Short-circuit: because the events query hit, the snapshot QUERY is
            // never issued (the collection ref itself is built eagerly).
            expect(firestoreModuleMocks.queryMock).toHaveBeenCalledTimes(1);
            expect(firestoreModuleMocks.whereMock).not.toHaveBeenCalledWith('originalFloorMapId', '==', mapId);
            expect(firestoreModuleMocks.getDocsMock).toHaveBeenCalledTimes(1);
        });

        test('runs unscoped reference queries for legacy maps without organizationId', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            mockFloorMapFetchNoOrg();
            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.limitMock.mockReturnValue({kind: 'limit-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({docs: [], empty: true});

            await deleteFloorMap(mapId);

            expect(batch.delete).toHaveBeenCalledExactlyOnceWith(docRef);
            expect(batch.commit).toHaveBeenCalledOnce();
            // No organizationId constraint is issued — the legacy map carries
            // no org to scope the reference queries with.
            const whereFields = firestoreModuleMocks.whereMock.mock.calls.map(
                (call: unknown[]) => call[0] as string
            );

            expect(whereFields).not.toContain('organizationId');
            expect(whereFields).toContain('floorMapSnapshotId');
            expect(whereFields).toContain('originalFloorMapId');
        });

        test('throws floor-map-in-use when eventFloorMaps snapshot references map', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            mockFloorMapFetch();
            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.limitMock.mockReturnValue({kind: 'limit-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock
                .mockResolvedValueOnce({docs: [], empty: true})
                .mockResolvedValueOnce({
                    docs: [{id: 'snapshot-1'}],
                    empty: false,
                });

            const result = deleteFloorMap(mapId);
            await expect(result).rejects.toBeInstanceOf(FirestoreServiceError);
            await expect(result).rejects.toMatchObject({code: 'floor-map-in-use'});
            expect(batch.commit).not.toHaveBeenCalled();

            // Contract: the events query is issued first (empty), then the snapshot
            // query against `eventFloorMaps` on `originalFloorMapId == mapId`.
            // Both are scoped to the map's own organization.
            expect(firestoreModuleMocks.collectionMock).toHaveBeenCalledWith({kind: 'db'}, 'events');
            expect(firestoreModuleMocks.collectionMock).toHaveBeenCalledWith({kind: 'db'}, 'eventFloorMaps');
            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledWith('organizationId', '==', orgId);
            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledWith('floorMapSnapshotId', '==', mapId);
            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledWith('originalFloorMapId', '==', mapId);
        });

        test('short-circuits and does not run snapshot query when events query hits', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            mockFloorMapFetch();
            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.limitMock.mockReturnValue({kind: 'limit-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({
                docs: [{id: 'event-1'}],
                empty: false,
            });

            await expect(deleteFloorMap(mapId)).rejects.toBeInstanceOf(FirestoreServiceError);

            expect(firestoreModuleMocks.getDocsMock).toHaveBeenCalledTimes(1);
            expect(batch.commit).not.toHaveBeenCalled();
        });

        test('throws mapped FirestoreServiceError when events guard read fails', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            mockFloorMapFetch();
            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.limitMock.mockReturnValue({kind: 'limit-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockRejectedValue({
                code: 'firestore/unavailable',
                message: 'Unavailable.',
            });

            const result = deleteFloorMap(mapId);
            await expect(result).rejects.toBeInstanceOf(FirestoreServiceError);
            await expect(result).rejects.toMatchObject({
                code: 'firestore/unavailable',
                message: expect.stringContaining('Failed to delete floor map'),
            });
            expect(batch.commit).not.toHaveBeenCalled();
        });

        test('throws mapped FirestoreServiceError when snapshots guard read fails', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            mockFloorMapFetch();
            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.limitMock.mockReturnValue({kind: 'limit-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock
                .mockResolvedValueOnce({docs: [], empty: true})
                .mockRejectedValueOnce({
                    code: 'firestore/unavailable',
                    message: 'Unavailable.',
                });

            const result = deleteFloorMap(mapId);
            await expect(result).rejects.toBeInstanceOf(FirestoreServiceError);
            await expect(result).rejects.toMatchObject({
                code: 'firestore/unavailable',
            });
            expect(batch.commit).not.toHaveBeenCalled();
        });

        test('throws FirestoreServiceError on SDK delete error', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            mockFloorMapFetch();
            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.limitMock.mockReturnValue({kind: 'limit-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({docs: [], empty: true});
            batch.commit.mockRejectedValue({
                code: 'firestore/permission-denied',
                message: 'No permission.',
            });

            await expect(deleteFloorMap(mapId)).rejects.toThrow(FirestoreServiceError);
        });

        test('deletes the map and its tables in one commit', async () => {
            mockFloorMapFetch();
            firestoreModuleMocks.docMock.mockImplementation((_db: unknown, name: string, id: string) => `${name}/${id}`);
            firestoreModuleMocks.getDocsMock.mockResolvedValue({docs: [], empty: true});
            related.tables.mockResolvedValue([{id: 't1', label: 'T1'}, {id: 't2', label: 'T2'}]);

            await deleteFloorMap(mapId);

            expect(related.tables).toHaveBeenCalledWith(venueId, mapId);
            expect(batch.delete.mock.calls.flat()).toEqual(['tables/t1', 'tables/t2', 'floorMaps/map-1']);
            expect(batch.commit).toHaveBeenCalledOnce();
        });

        test('keeps everything and names the table when one has a reservation', async () => {
            mockFloorMapFetch();
            firestoreModuleMocks.getDocsMock.mockResolvedValue({docs: [], empty: true});
            related.tables.mockResolvedValue([{id: 't1', label: 'T1'}, {id: 't2', label: 'T2'}]);
            related.reserved.mockResolvedValue('t2');

            await expect(deleteFloorMap(mapId)).rejects.toMatchObject({
                code: 'floor-map-reserved', message: expect.stringContaining('table T2 has a current or past reservation'),
            });
            expect(related.reserved).toHaveBeenCalledWith(['t1', 't2'], orgId);
            expect(batch.commit).not.toHaveBeenCalled();
        });
    });

    describe('getFloorMapUsage', () => {
        function mockUsageQueries(): void {
            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
        }

        test('returns direct references with event names', async () => {
            mockUsageQueries();
            mockFloorMapFetch();
            firestoreModuleMocks.getDocsMock
                .mockResolvedValueOnce({
                    docs: [
                        {id: 'evt-1', data: () => ({name: 'Alpha Bash'})},
                        {id: 'evt-2', data: () => ({name: 'Beta Night'})},
                    ],
                })
                .mockResolvedValueOnce({docs: []});

            const result = await getFloorMapUsage(mapId);

            expect(result).toEqual([
                {eventId: 'evt-1', eventName: 'Alpha Bash', referenceType: 'direct', isOrphan: false},
                {eventId: 'evt-2', eventName: 'Beta Night', referenceType: 'direct', isOrphan: false},
            ]);

            // Contract: two parallel queries — events on floorMapSnapshotId,
            // eventFloorMaps on originalFloorMapId — without a limit. Both are
            // scoped to the map's own organization (rules gate these reads on org).
            expect(firestoreModuleMocks.collectionMock).toHaveBeenCalledWith({kind: 'db'}, 'events');
            expect(firestoreModuleMocks.collectionMock).toHaveBeenCalledWith({kind: 'db'}, 'eventFloorMaps');
            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledWith('organizationId', '==', orgId);
            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledWith('floorMapSnapshotId', '==', mapId);
            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledWith('originalFloorMapId', '==', mapId);
            expect(firestoreModuleMocks.limitMock).not.toHaveBeenCalled();
        });

        test('resolves event names for snapshot references via raw getDoc', async () => {
            mockUsageQueries();
            mockFloorMapFetch();
            firestoreModuleMocks.getDocsMock
                .mockResolvedValueOnce({docs: []})
                .mockResolvedValueOnce({
                    docs: [{id: 'snap-1', data: () => ({eventId: 'evt-9'})}],
                });
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockResolvedValue({
                id: 'evt-9',
                exists: () => true,
                data: () => ({name: 'Snapshot Gala'}),
            });

            const result = await getFloorMapUsage(mapId);

            expect(result).toEqual([
                {eventId: 'evt-9', eventName: 'Snapshot Gala', referenceType: 'snapshot', isOrphan: false},
            ]);
            // Raw getDoc on the events collection — NOT via the events service.
            expect(firestoreModuleMocks.docMock).toHaveBeenCalledWith({kind: 'db'}, 'events', 'evt-9');
            expect(firestoreModuleMocks.getDocMock).toHaveBeenCalledWith(docRef);
        });

        test('marks snapshots whose event doc is missing as orphans', async () => {
            mockUsageQueries();
            mockFloorMapFetch();
            firestoreModuleMocks.getDocsMock
                .mockResolvedValueOnce({docs: []})
                .mockResolvedValueOnce({
                    docs: [{id: 'snap-1', data: () => ({eventId: 'evt-gone'})}],
                });
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockResolvedValue({
                exists: () => false,
                data: () => undefined,
            });

            const result = await getFloorMapUsage(mapId);

            expect(result).toEqual([
                {eventId: 'evt-gone', eventName: 'Deleted event', referenceType: 'snapshot', isOrphan: true},
            ]);
        });

        test('degrades to unreadable entry when event getDoc rejects', async () => {
            mockUsageQueries();
            mockFloorMapFetch();
            firestoreModuleMocks.getDocsMock
                .mockResolvedValueOnce({docs: []})
                .mockResolvedValueOnce({
                    docs: [{id: 'snap-1', data: () => ({eventId: 'evt-locked'})}],
                });
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockRejectedValue({
                code: 'firestore/permission-denied',
                message: 'No permission.',
            });

            // Partial list beats whole-call failure — the call still resolves.
            const result = await getFloorMapUsage(mapId);

            expect(result).toEqual([
                {eventId: 'evt-locked', eventName: 'Unavailable', referenceType: 'snapshot', isOrphan: false, unreadable: true},
            ]);
        });

        test('dedupes by eventId keeping direct reference priority', async () => {
            mockUsageQueries();
            mockFloorMapFetch();
            firestoreModuleMocks.getDocsMock
                .mockResolvedValueOnce({
                    docs: [{id: 'evt-1', data: () => ({name: 'Original Name'})}],
                })
                .mockResolvedValueOnce({
                    docs: [{id: 'snap-1', data: () => ({eventId: 'evt-1'})}],
                });
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockResolvedValue({
                exists: () => true,
                data: () => ({name: 'Renamed Name'}),
            });

            const result = await getFloorMapUsage(mapId);

            expect(result).toHaveLength(1);
            expect(result[0]).toEqual({
                eventId: 'evt-1',
                eventName: 'Original Name',
                referenceType: 'direct',
                isOrphan: false,
            });
            // Snapshot name resolution skipped — direct entry already registered.
            // The only getDoc is the leading map lookup that provides the org scope.
            expect(firestoreModuleMocks.getDocMock).toHaveBeenCalledTimes(1);
        });

        test('dedupes snapshot resolutions by distinct eventId (one getDoc per event)', async () => {
            mockUsageQueries();
            mockFloorMapFetch();
            firestoreModuleMocks.getDocsMock
                .mockResolvedValueOnce({docs: []})
                .mockResolvedValueOnce({
                    docs: [
                        {id: 'snap-1', data: () => ({eventId: 'evt-orphan'})},
                        {id: 'snap-2', data: () => ({eventId: 'evt-orphan'})},
                    ],
                });
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockResolvedValue({
                exists: () => true,
                data: () => ({name: 'Event Name'}),
            });

            const result = await getFloorMapUsage(mapId);

            expect(result).toEqual([
                {
                    eventId: 'evt-orphan',
                    eventName: 'Event Name',
                    referenceType: 'snapshot',
                    isOrphan: false,
                },
            ]);
            // Batching by distinct eventId — the duplicate snapshot does not
            // trigger a second read; names resolve in parallel (one per event).
            // Plus the leading map lookup that provides the org scope → 2 total.
            expect(firestoreModuleMocks.getDocMock).toHaveBeenCalledTimes(2);
        });

        test('sorts usage entries by event name ascending', async () => {
            mockUsageQueries();
            mockFloorMapFetch();
            firestoreModuleMocks.getDocsMock
                .mockResolvedValueOnce({
                    docs: [
                        {id: 'e3', data: () => ({name: 'Zulu'})},
                        {id: 'e1', data: () => ({name: 'Alpha'})},
                        {id: 'e2', data: () => ({name: 'Bravo'})},
                    ],
                })
                .mockResolvedValueOnce({docs: []});

            const result = await getFloorMapUsage(mapId);

            expect(result.map((entry) => entry.eventName)).toEqual(['Alpha', 'Bravo', 'Zulu']);
        });

        test('returns empty array when no references exist', async () => {
            mockUsageQueries();
            mockFloorMapFetch();
            firestoreModuleMocks.getDocsMock.mockResolvedValue({docs: []});

            const result = await getFloorMapUsage(mapId);

            expect(result).toEqual([]);
            // Only the leading map lookup — no event-name resolution reads.
            expect(firestoreModuleMocks.getDocMock).toHaveBeenCalledTimes(1);
        });

        test('queries references unscoped for legacy maps without organizationId', async () => {
            mockUsageQueries();
            mockFloorMapFetchNoOrg();
            firestoreModuleMocks.getDocsMock.mockResolvedValue({docs: []});

            const result = await getFloorMapUsage(mapId);

            expect(result).toEqual([]);
            const whereFields = firestoreModuleMocks.whereMock.mock.calls.map(
                (call: unknown[]) => call[0] as string
            );

            expect(whereFields).not.toContain('organizationId');
            expect(whereFields).toContain('floorMapSnapshotId');
            expect(whereFields).toContain('originalFloorMapId');
        });

        test('throws wrapped FirestoreServiceError when usage queries fail', async () => {
            mockUsageQueries();
            mockFloorMapFetch();
            firestoreModuleMocks.getDocsMock.mockRejectedValue({
                code: 'firestore/unavailable',
                message: 'Unavailable.',
            });

            const result = getFloorMapUsage(mapId);
            await expect(result).rejects.toBeInstanceOf(FirestoreServiceError);
            await expect(result).rejects.toMatchObject({
                code: 'firestore/unavailable',
                message: expect.stringContaining('Failed to get floor map usage for map-1'),
            });
        });
    });
});

import {beforeEach, describe, expect, test, vi} from 'vitest';

import {
    getEventFloorMap,
    getEventFloorMapsByEvent,
    createEventFloorMap,
    deleteEventFloorMap,
    createEventWithSnapshot,
} from '@/services/eventFloorMaps';
import {FirestoreServiceError} from '@/services/errors';
import type {FloorMap, Table} from '@/types/firestore';
import type {MockedFirestoreModule, MockedFirebaseInstance, MockedBatch} from '@/services/__tests__/types';
import * as floorMapsService from '@/services/floorMaps';
import * as tablesService from '@/services/tables';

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

vi.mock('@/services/floorMaps', () => ({
    getFloorMap: vi.fn(),
}));

vi.mock('@/services/tables', () => ({
    getTablesByFloorMap: vi.fn(),
}));

describe('eventFloorMaps service', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    const snapshotId = 'snap-1';
    const eventId = 'event-1';
    const venueId = 'venue-1';
    const orgId = 'org-1';
    const floorMapId = 'floor-map-1';
    const docRef = {kind: 'doc-ref'};

    describe('getEventFloorMap', () => {
        test('returns event floor map data when document exists', async () => {
            const snapshotData = {
                eventId,
                venueId,
                organizationId: orgId,
                originalFloorMapId: floorMapId,
                originalFloorMapVersion: 1,
                canvasData: '{}',
                createdAt: '18/06/2026',
            };

            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockResolvedValue({
                id: snapshotId,
                exists: () => true,
                data: () => snapshotData,
            });

            const result = await getEventFloorMap(snapshotId);

            expect(result).toEqual({id: snapshotId, ...snapshotData});
        });

        test('returns null when document does not exist', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockResolvedValue({
                id: snapshotId,
                exists: () => false,
                data: () => undefined,
            });

            const result = await getEventFloorMap(snapshotId);

            expect(result).toBeNull();
        });

        test('throws FirestoreServiceError on SDK error', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockRejectedValue({
                code: 'firestore/permission-denied',
                message: 'Missing permissions.',
            });

            await expect(getEventFloorMap(snapshotId)).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('getEventFloorMapsByEvent', () => {
        test('returns snapshots for the event', async () => {
            const snapshots = [
                {id: 's1', eventId, name: 'Snapshot 1'},
                {id: 's2', eventId, name: 'Snapshot 2'},
            ];

            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({
                docs: snapshots.map((s) => ({
                    id: s.id,
                    data: () => ({
                        eventId: s.eventId,
                        name: s.name,
                    }),
                })),
            });

            const result = await getEventFloorMapsByEvent(eventId, orgId);

            expect(result).toHaveLength(2);
            expect(result[0].id).toBe('s1');
            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledWith('eventId', '==', eventId);
            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledWith('organizationId', '==', orgId);
        });

        test('returns empty array when no snapshots exist', async () => {
            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({docs: []});

            const result = await getEventFloorMapsByEvent(eventId, orgId);

            expect(result).toEqual([]);
        });

        test('throws FirestoreServiceError on SDK error', async () => {
            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockRejectedValue({
                code: 'firestore/unavailable',
                message: 'Unavailable.',
            });

            await expect(getEventFloorMapsByEvent(eventId, orgId)).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('createEventFloorMap', () => {
        test('creates snapshot with auto-generated ID', async () => {
            const timestampToken = Symbol('server-timestamp');
            const inputData = {
                eventId,
                venueId,
                organizationId: orgId,
                originalFloorMapId: floorMapId,
                originalFloorMapVersion: 1,
                canvasData: '{"gridStep":24}',
            };
            const newDocRef = {id: 'new-snap-1', kind: 'doc-ref'};

            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.addDocMock.mockResolvedValue(newDocRef);
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);

            const result = await createEventFloorMap(inputData);

            expect(result).toBe('new-snap-1');
            expect(firestoreModuleMocks.addDocMock).toHaveBeenCalledWith(
                {kind: 'collection'},
                {
                    ...inputData,
                    createdAt: timestampToken,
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
                createEventFloorMap({
                    eventId,
                    venueId,
                    organizationId: orgId,
                    originalFloorMapId: floorMapId,
                    originalFloorMapVersion: 1,
                    canvasData: '{}',
                })
            ).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('deleteEventFloorMap', () => {
        test('deletes snapshot document', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.deleteDocMock.mockResolvedValue(undefined);

            await deleteEventFloorMap(snapshotId);

            expect(firestoreModuleMocks.deleteDocMock).toHaveBeenCalledWith(docRef);
        });

        test('throws FirestoreServiceError on SDK error', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.deleteDocMock.mockRejectedValue({
                code: 'firestore/permission-denied',
                message: 'No permission.',
            });

            await expect(deleteEventFloorMap(snapshotId)).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('createEventWithSnapshot', () => {
        const floorMapDoc = {
            id: floorMapId,
            venueId,
            organizationId: orgId,
            name: 'Test Floor Map',
            activeMap: true,
            canvasWidth: 1920,
            canvasHeight: 1080,
            gridStep: 24,
            backgroundColor: '#ffffff',
            createdAt: '18/06/2026',
            updatedAt: '18/06/2026',
        } as FloorMap;

        const eventInput = {
            organizationId: orgId,
            venueId,
            name: 'Event with Snapshot',
            startDate: '18/06/2026',
            endDate: '18/06/2026',
        };

        const mockTables: Table[] = [
            {
                id: 'table-1',
                venueId,
                floorMapId,
                label: 'Table 1',
                capacity: 4,
                shape: 'round',
                positionX: 100,
                positionY: 200,
                width: 60,
                height: 60,
                rotation: 0,
                createdAt: '18/06/2026',
                updatedAt: '18/06/2026',
            },
            {
                id: 'table-2',
                venueId,
                floorMapId,
                label: 'VIP Table A',
                capacity: 8,
                shape: 'rectangle',
                positionX: 300,
                positionY: 400,
                width: 120,
                height: 80,
                rotation: 45,
                createdAt: '18/06/2026',
                updatedAt: '18/06/2026',
            },
        ];

        test('creates event and snapshot atomically in batch with table snapshots', async () => {
            const timestampToken = Symbol('server-timestamp');
            const eventDocRef = {id: 'new-event-id', kind: 'event-ref'};
            const snapshotDocRef = {id: 'new-snapshot-id', kind: 'snapshot-ref'};
            const tableDocRef1 = {id: 'table-1', kind: 'table-ref'};
            const tableDocRef2 = {id: 'table-2', kind: 'table-ref'};
            const batch: MockedBatch = {
                set: vi.fn(),
                update: vi.fn(),
                commit: vi.fn().mockResolvedValue(undefined),
            };

            vi.mocked(floorMapsService.getFloorMap).mockResolvedValue(floorMapDoc);
            vi.mocked(tablesService.getTablesByFloorMap).mockResolvedValue(mockTables);
            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.docMock
                .mockReturnValueOnce(eventDocRef)
                .mockReturnValueOnce(snapshotDocRef);
            firestoreModuleMocks.writeBatchMock.mockReturnValue(batch);
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);

            const result = await createEventWithSnapshot(eventInput, floorMapId);

            expect(result).toBe('new-event-id');
            expect(floorMapsService.getFloorMap).toHaveBeenCalledWith(floorMapId);
            expect(tablesService.getTablesByFloorMap).toHaveBeenCalledWith(floorMapDoc.venueId, floorMapId);

            // Event document set
            expect(batch.set).toHaveBeenCalledWith(eventDocRef, {
                organizationId: eventInput.organizationId,
                venueId: eventInput.venueId,
                name: eventInput.name,
                description: '',
                startDate: eventInput.startDate,
                endDate: eventInput.endDate,
                status: 'draft',
                category: '',
                entryPrice: 0,
                coverImageUrl: null,
                floorMapSnapshotId: null,
                floorMapName: 'Test Floor Map',
                createdAt: timestampToken,
                updatedAt: timestampToken,
            });

            // Snapshot document set with table snapshots
            const expectedCanvasData = JSON.stringify({
                canvasWidth: 1920,
                canvasHeight: 1080,
                gridStep: 24,
                backgroundColor: '#ffffff',
                structureElements: [],
                tables: [
                    {
                        label: 'Table 1',
                        capacity: 4,
                        shape: 'round',
                        positionX: 100,
                        positionY: 200,
                        width: 60,
                        height: 60,
                        rotation: 0,
                    },
                    {
                        label: 'VIP Table A',
                        capacity: 8,
                        shape: 'rectangle',
                        positionX: 300,
                        positionY: 400,
                        width: 120,
                        height: 80,
                        rotation: 45,
                    },
                ],
            });
            expect(batch.set).toHaveBeenCalledWith(snapshotDocRef, {
                eventId: 'new-event-id',
                venueId,
                organizationId: orgId,
                originalFloorMapId: floorMapId,
                originalFloorMapVersion: expect.any(Number),
                canvasData: expectedCanvasData,
                createdAt: timestampToken,
            });

            // Event updated with snapshot ID
            expect(batch.update).toHaveBeenCalledWith(eventDocRef, {
                floorMapSnapshotId: 'new-snapshot-id',
                updatedAt: timestampToken,
            });

            // Table links to event snapshot removed (tables are pure structural objects)

            expect(batch.commit).toHaveBeenCalledOnce();
        });

        test('returns table snapshot with table data', async () => {
            const timestampToken = Symbol('server-timestamp');
            const eventDocRef = {id: 'evt-id', kind: 'event-ref'};
            const snapshotDocRef = {id: 'snap-id', kind: 'snapshot-ref'};
            const batch: MockedBatch = {
                set: vi.fn(),
                update: vi.fn(),
                commit: vi.fn().mockResolvedValue(undefined),
            };

            vi.mocked(floorMapsService.getFloorMap).mockResolvedValue(floorMapDoc);
            vi.mocked(tablesService.getTablesByFloorMap).mockResolvedValue(mockTables);
            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.docMock
                .mockReturnValueOnce(eventDocRef)
                .mockReturnValueOnce(snapshotDocRef);
            firestoreModuleMocks.writeBatchMock.mockReturnValue(batch);
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);

            await createEventWithSnapshot(eventInput, floorMapId);

            const canvasDataCall = batch.set.mock.calls.find(
                (call: unknown[]) => call[0] === snapshotDocRef
            );
            const canvasData = JSON.parse(canvasDataCall![1].canvasData);

            expect(canvasData.tables).toHaveLength(2);
            expect(canvasData.tables[0].label).toBe(mockTables[0].label);
            expect(canvasData.tables[1].label).toBe(mockTables[1].label);
        });

        test('captures both floors with table identity even when no zones exist', async () => {
            const batch: MockedBatch = {set: vi.fn(), update: vi.fn(), commit: vi.fn().mockResolvedValue(undefined)};
            const secondLevel = {canvasWidth: 700, canvasHeight: 600, gridStep: 10, backgroundColor: '#112233',
                objectOrder: ['table:table-2']};

            vi.mocked(floorMapsService.getFloorMap).mockResolvedValue({...floorMapDoc, objectOrder: ['table:table-1'], secondLevel});
            vi.mocked(tablesService.getTablesByFloorMap).mockResolvedValue([mockTables[0], {...mockTables[1], level: 2}]);
            firestoreModuleMocks.docMock.mockReturnValueOnce({id: 'evt'}).mockReturnValueOnce({id: 'snap'});
            firestoreModuleMocks.writeBatchMock.mockReturnValue(batch);
            await createEventWithSnapshot(eventInput, floorMapId);

            const data = JSON.parse(batch.set.mock.calls[1][1].canvasData);
            expect(data.objectOrder).toEqual(['table:0']);
            expect(data.secondLevel).toEqual({...secondLevel, objectOrder: ['table:1']});
            expect(data.tables).toMatchObject([{id: 'table-1'}, {id: 'table-2', level: 2}]);
        });

        test('preserves zone assignments and table IDs in event snapshots', async () => {
            const snapshotDocRef = {id: 'snap-id'};
            const batch: MockedBatch = {set: vi.fn(), update: vi.fn(), commit: vi.fn().mockResolvedValue(undefined)};
            const zone = {id: 'zone-1', type: 'zone' as const, name: 'Dining', x: 10, y: 20,
                width: 100, height: 80, rotation: 0, locked: false,
                zone: {tableIds: ['table-1'], color: '#123456', visible: true}};

            vi.mocked(floorMapsService.getFloorMap).mockResolvedValue({...floorMapDoc, decorElements: [zone]});
            vi.mocked(tablesService.getTablesByFloorMap).mockResolvedValue(mockTables);
            firestoreModuleMocks.docMock.mockReturnValueOnce({id: 'evt-id'}).mockReturnValueOnce(snapshotDocRef);
            firestoreModuleMocks.writeBatchMock.mockReturnValue(batch);

            await createEventWithSnapshot(eventInput, floorMapId);

            const snapshotCall = batch.set.mock.calls.find((call: unknown[]) => call[0] === snapshotDocRef);
            const canvasData = JSON.parse(snapshotCall![1].canvasData);
            expect(canvasData.decorElements).toEqual([zone]);
            expect(canvasData.tables.map((table: {id: string}) => table.id)).toEqual(['table-1', 'table-2']);
        });

        test('uses Date.now() for originalFloorMapVersion', async () => {
            const timestampToken = Symbol('server-timestamp');
            const eventDocRef = {id: 'new-event-id', kind: 'event-ref'};
            const snapshotDocRef = {id: 'new-snapshot-id', kind: 'snapshot-ref'};
            const batch: MockedBatch = {
                set: vi.fn(),
                update: vi.fn(),
                commit: vi.fn().mockResolvedValue(undefined),
            };

            const floorMapNoUpdatedAt = {
                ...floorMapDoc,
                updatedAt: undefined,
            } as unknown as FloorMap;

            vi.mocked(floorMapsService.getFloorMap).mockResolvedValue(floorMapNoUpdatedAt);
            vi.mocked(tablesService.getTablesByFloorMap).mockResolvedValue(mockTables);
            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.docMock
                .mockReturnValueOnce(eventDocRef)
                .mockReturnValueOnce(snapshotDocRef);
            firestoreModuleMocks.writeBatchMock.mockReturnValue(batch);
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);

            await createEventWithSnapshot(eventInput, floorMapId);

            expect(batch.set).toHaveBeenCalledWith(snapshotDocRef, expect.objectContaining({
                originalFloorMapVersion: expect.any(Number),
            }));
        });

        test('throws when floor map is not found', async () => {
            vi.mocked(floorMapsService.getFloorMap).mockResolvedValue(null);

            await expect(
                createEventWithSnapshot(eventInput, floorMapId)
            ).rejects.toThrow(FirestoreServiceError);
        });

        test('throws FirestoreServiceError on SDK error', async () => {
            vi.mocked(floorMapsService.getFloorMap).mockResolvedValue(floorMapDoc);
            vi.mocked(tablesService.getTablesByFloorMap).mockResolvedValue(mockTables);
            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.docMock
                .mockReturnValueOnce({id: 'evt', kind: 'event-ref'})
                .mockReturnValueOnce({id: 'snap', kind: 'snapshot-ref'})
                .mockReturnValueOnce({id: 't1', kind: 'table-ref'})
                .mockReturnValueOnce({id: 't2', kind: 'table-ref'});
            firestoreModuleMocks.writeBatchMock.mockImplementation(() => {
                throw {
                    code: 'firestore/permission-denied',
                    message: 'No write permission.',
                };
            });

            await expect(
                createEventWithSnapshot(eventInput, floorMapId)
            ).rejects.toThrow(FirestoreServiceError);
        });
    });
});

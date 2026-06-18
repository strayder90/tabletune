import {beforeEach, describe, expect, test, vi} from 'vitest';

import {
    getEventFloorMap,
    getEventFloorMapsByEvent,
    createEventFloorMap,
    deleteEventFloorMap,
    createEventWithSnapshot,
} from '@/services/eventFloorMaps';
import {FirestoreServiceError} from '@/services/errors';
import type {MockedFirestoreModule, MockedFirebaseInstance, MockedBatch} from '@/services/__tests__/types';
import type {FloorMap} from '@/types/firestore';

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

vi.mock('@/services/floorMaps', () => ({
    getFloorMap: vi.fn(),
}));

import * as floorMapsService from '@/services/floorMaps';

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
                createdAt: "18/06/2026",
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

            const result = await getEventFloorMapsByEvent(eventId);

            expect(result).toHaveLength(2);
            expect(result[0].id).toBe('s1');
            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledWith('eventId', '==', eventId);
        });

        test('returns empty array when no snapshots exist', async () => {
            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({docs: []});

            const result = await getEventFloorMapsByEvent(eventId);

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

            await expect(getEventFloorMapsByEvent(eventId)).rejects.toThrow(FirestoreServiceError);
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
            createdAt: "18/06/2026",
            updatedAt: "18/06/2026",
        } as FloorMap;

        const eventInput = {
            organizationId: orgId,
            venueId,
            name: 'Event with Snapshot',
            startDate: {seconds: 3000, nanoseconds: 0},
            endDate: {seconds: 6000, nanoseconds: 0},
        };

        test('creates event and snapshot atomically in batch', async () => {
            const timestampToken = Symbol('server-timestamp');
            const eventDocRef = {id: 'new-event-id', kind: 'event-ref'};
            const snapshotDocRef = {id: 'new-snapshot-id', kind: 'snapshot-ref'};
            const batch: MockedBatch = {
                set: vi.fn(),
                update: vi.fn(),
                commit: vi.fn().mockResolvedValue(undefined),
            };

            vi.mocked(floorMapsService.getFloorMap).mockResolvedValue(floorMapDoc);
            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.docMock
                .mockReturnValueOnce(eventDocRef)
                .mockReturnValueOnce(snapshotDocRef);
            firestoreModuleMocks.writeBatchMock.mockReturnValue(batch);
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);

            const result = await createEventWithSnapshot(eventInput, floorMapId);

            expect(result).toBe('new-event-id');
            expect(floorMapsService.getFloorMap).toHaveBeenCalledWith(floorMapId);

            // Event document set
            expect(batch.set).toHaveBeenCalledWith(eventDocRef, {
                ...eventInput,
                description: '',
                status: 'draft',
                floorMapSnapshotId: null,
                createdAt: timestampToken,
                updatedAt: timestampToken,
            });

            // Snapshot document set
            const expectedCanvasData = JSON.stringify({
                canvasWidth: 1920,
                canvasHeight: 1080,
                gridStep: 24,
                backgroundColor: '#ffffff',
                tables: [],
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

            expect(batch.commit).toHaveBeenCalledOnce();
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
            } as FloorMap;

            vi.mocked(floorMapsService.getFloorMap).mockResolvedValue(floorMapNoUpdatedAt);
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
            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.docMock
                .mockReturnValueOnce({id: 'evt', kind: 'event-ref'})
                .mockReturnValueOnce({id: 'snap', kind: 'snapshot-ref'});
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

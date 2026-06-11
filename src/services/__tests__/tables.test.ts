import {beforeEach, describe, expect, test, vi} from 'vitest';

import {
    getTable,
    getTablesByVenue,
    getTablesByFloorMap,
    createTable,
    updateTable,
    deleteTable,
} from '@/services/tables';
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

describe('tables service', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    const tableId = 'table-1';
    const venueId = 'venue-1';
    const floorMapId = 'map-1';
    const docRef = {kind: 'doc-ref'};

    describe('getTable', () => {
        test('returns table data when document exists', async () => {
            const tableData = {
                venueId,
                floorMapId: null,
                label: 'T1',
                capacity: 4,
                shape: 'round' as const,
                status: 'free' as const,
                currentReservationId: null,
                positionX: null,
                positionY: null,
                width: null,
                height: null,
                rotation: null,
                createdAt: {toDate: vi.fn()},
                updatedAt: {toDate: vi.fn()},
            };

            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockResolvedValue({
                id: tableId,
                exists: () => true,
                data: () => tableData,
            });

            const result = await getTable(tableId);

            expect(result).toEqual({id: tableId, ...tableData});
        });

        test('returns null when document does not exist', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockResolvedValue({
                id: tableId,
                exists: () => false,
                data: () => undefined,
            });

            const result = await getTable(tableId);

            expect(result).toBeNull();
        });

        test('throws FirestoreServiceError on SDK error', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockRejectedValue({
                code: 'firestore/permission-denied',
                message: 'Missing permissions.',
            });

            await expect(getTable(tableId)).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('getTablesByVenue', () => {
        test('returns all tables for a venue', async () => {
            const tables = [
                {id: 't1', label: 'T1', venueId, status: 'free'},
                {id: 't2', label: 'T2', venueId, status: 'reserved'},
            ];

            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({
                docs: tables.map((t) => ({
                    id: t.id,
                    data: () => ({label: t.label, venueId: t.venueId, status: t.status}),
                })),
            });

            const result = await getTablesByVenue(venueId);

            expect(result).toHaveLength(2);
            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledWith('venueId', '==', venueId);
        });

        test('filters by status when provided', async () => {
            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({docs: []});

            await getTablesByVenue(venueId, 'free');

            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledTimes(2);
            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledWith('venueId', '==', venueId);
            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledWith('status', '==', 'free');
        });

        test('returns empty array when no tables exist', async () => {
            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({docs: []});

            const result = await getTablesByVenue(venueId);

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

            await expect(getTablesByVenue(venueId)).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('getTablesByFloorMap', () => {
        test('returns tables assigned to a floor map', async () => {
            const tables = [
                {id: 't1', label: 'T1', floorMapId, venueId},
                {id: 't2', label: 'T2', floorMapId, venueId},
            ];

            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({
                docs: tables.map((t) => ({
                    id: t.id,
                    data: () => ({label: t.label, floorMapId: t.floorMapId, venueId: t.venueId}),
                })),
            });

            const result = await getTablesByFloorMap(floorMapId);

            expect(result).toHaveLength(2);
            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledWith('floorMapId', '==', floorMapId);
        });

        test('returns empty array when no tables assigned', async () => {
            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({docs: []});

            const result = await getTablesByFloorMap(floorMapId);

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

            await expect(getTablesByFloorMap(floorMapId)).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('createTable', () => {
        test('creates table with auto-ID and returns the ID', async () => {
            const timestampToken = Symbol('server-timestamp');
            const inputData = {
                venueId,
                label: 'New Table',
                capacity: 6,
                shape: 'rectangle' as const,
            };
            const newDocRef = {id: 'new-table-1', kind: 'doc-ref'};

            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.addDocMock.mockResolvedValue(newDocRef);
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);

            const result = await createTable(inputData);

            expect(result).toBe('new-table-1');
            expect(firestoreModuleMocks.addDocMock).toHaveBeenCalledWith(
                {kind: 'collection'},
                {
                    ...inputData,
                    status: 'free',
                    currentReservationId: null,
                    createdAt: timestampToken,
                    updatedAt: timestampToken,
                }
            );
        });

        test('creates table with optional fields', async () => {
            const timestampToken = Symbol('server-timestamp');
            const inputData = {
                venueId,
                floorMapId: 'map-1',
                label: 'VIP-01',
                capacity: 8,
                shape: 'vip_booth' as const,
                positionX: 100,
                positionY: 200,
                width: 80,
                height: 60,
                rotation: 0,
            };
            const newDocRef = {id: 'vip-table-1', kind: 'doc-ref'};

            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.addDocMock.mockResolvedValue(newDocRef);
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);

            const result = await createTable(inputData);

            expect(result).toBe('vip-table-1');
            expect(firestoreModuleMocks.addDocMock).toHaveBeenCalledWith(
                {kind: 'collection'},
                {
                    ...inputData,
                    status: 'free',
                    currentReservationId: null,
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
                createTable({venueId, label: 'T1', capacity: 4, shape: 'round'})
            ).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('updateTable', () => {
        test('updates table with partial data and server timestamp', async () => {
            const timestampToken = Symbol('server-timestamp');

            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);
            firestoreModuleMocks.updateDocMock.mockResolvedValue(undefined);

            await updateTable(tableId, {label: 'Updated Table', capacity: 6});

            expect(firestoreModuleMocks.updateDocMock).toHaveBeenCalledWith(docRef, {
                label: 'Updated Table',
                capacity: 6,
                updatedAt: timestampToken,
            });
        });

        test('updates table with nullable fields', async () => {
            const timestampToken = Symbol('server-timestamp');

            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);
            firestoreModuleMocks.updateDocMock.mockResolvedValue(undefined);

            await updateTable(tableId, {floorMapId: null, currentReservationId: null});

            expect(firestoreModuleMocks.updateDocMock).toHaveBeenCalledWith(docRef, {
                floorMapId: null,
                currentReservationId: null,
                updatedAt: timestampToken,
            });
        });

        test('throws FirestoreServiceError on SDK error', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.updateDocMock.mockRejectedValue({
                code: 'firestore/not-found',
                message: 'Not found.',
            });

            await expect(updateTable(tableId, {label: 'Test'})).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('deleteTable', () => {
        test('deletes table document', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.deleteDocMock.mockResolvedValue(undefined);

            await deleteTable(tableId);

            expect(firestoreModuleMocks.deleteDocMock).toHaveBeenCalledWith(docRef);
        });

        test('throws FirestoreServiceError on SDK error', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.deleteDocMock.mockRejectedValue({
                code: 'firestore/permission-denied',
                message: 'No permission.',
            });

            await expect(deleteTable(tableId)).rejects.toThrow(FirestoreServiceError);
        });
    });
});

import {beforeEach, describe, expect, test, vi} from 'vitest';

import {
    getReservation,
    getReservationsByEvent,
    getReservationsByEventWithStatus,
    getReservationsByVenue,
    getReservationsByGuest,
    createReservation,
    updateReservation,
    moveReservationToWaitingList,
    deleteReservation,
    createReservationWithTableAssignment,
    updateReservationWithTableSync,
} from '@/services/reservations';
import {FirestoreServiceError} from '@/services/errors';
import type {MockedFirestoreModule, MockedFirebaseInstance} from '@/services/__tests__/types';
import type {ReservationStatus} from '@/types/firestore';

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

describe('reservations service', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    const reservationId = 'res-1';
    const eventId = 'event-1';
    const venueId = 'venue-1';
    const guestId = 'guest-1';
    const tableId = 'table-1';
    const docRef = {kind: 'doc-ref'};

    const mockReservationData = {
        organizationId: 'org-1',
        venueId,
        eventId,
        guestId,
        tableId: null,
        status: 'pending' as ReservationStatus,
        guestsCount: 4,
        deposit: 0,
        depositCurrency: 'USD',
        notes: '',
        createdAt: '18/06/2026',
        updatedAt: '18/06/2026',
        createdBy: 'user-1',
    };

    describe('getReservation', () => {
        test('returns reservation data when document exists', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockResolvedValue({
                id: reservationId,
                exists: () => true,
                data: () => mockReservationData,
            });

            const result = await getReservation(reservationId);

            expect(result).toEqual({id: reservationId, ...mockReservationData});
        });

        test('returns null when document does not exist', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockResolvedValue({
                id: reservationId,
                exists: () => false,
                data: () => undefined,
            });

            const result = await getReservation(reservationId);

            expect(result).toBeNull();
        });

        test('throws FirestoreServiceError on SDK error', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockRejectedValue({
                code: 'firestore/permission-denied',
                message: 'Missing permissions.',
            });

            await expect(getReservation(reservationId)).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('getReservationsByEvent', () => {
        test('returns reservations for the event', async () => {
            const reservations = [
                {id: 'r1', eventId, venueId, guestId: 'g1', status: 'pending' as ReservationStatus},
                {id: 'r2', eventId, venueId, guestId: 'g2', status: 'confirmed' as ReservationStatus},
            ];

            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({
                docs: reservations.map((r) => ({
                    id: r.id,
                    data: () => r,
                })),
            });

            const result = await getReservationsByEvent(eventId);

            expect(result).toHaveLength(2);
            expect(result[0].id).toBe('r1');
            expect(result[1].id).toBe('r2');
            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledWith('eventId', '==', eventId);
        });

        test('returns empty array when no reservations exist', async () => {
            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({docs: []});

            const result = await getReservationsByEvent(eventId);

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

            await expect(getReservationsByEvent(eventId)).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('getReservationsByEventWithStatus', () => {
        test('returns reservations for event filtered by status', async () => {
            const status = 'pending' as ReservationStatus;
            const reservations = [
                {id: 'r1', eventId, venueId, guestId: 'g1', status},
                {id: 'r2', eventId, venueId, guestId: 'g2', status},
            ];

            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({
                docs: reservations.map((r) => ({
                    id: r.id,
                    data: () => r,
                })),
            });

            const result = await getReservationsByEventWithStatus(eventId, status);

            expect(result).toHaveLength(2);
            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledWith('eventId', '==', eventId);
            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledWith('status', '==', status);
        });

        test('returns empty array when no reservations match', async () => {
            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({docs: []});

            const result = await getReservationsByEventWithStatus(eventId, 'confirmed' as ReservationStatus);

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

            await expect(
                getReservationsByEventWithStatus(eventId, 'pending' as ReservationStatus)
            ).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('getReservationsByVenue', () => {
        test('returns reservations for the venue', async () => {
            const reservations = [
                {id: 'r1', eventId, venueId, guestId: 'g1', status: 'pending' as ReservationStatus},
            ];

            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({
                docs: reservations.map((r) => ({
                    id: r.id,
                    data: () => r,
                })),
            });

            const result = await getReservationsByVenue(venueId);

            expect(result).toHaveLength(1);
            expect(result[0].id).toBe('r1');
            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledWith('venueId', '==', venueId);
        });

        test('returns empty array when no reservations exist', async () => {
            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({docs: []});

            const result = await getReservationsByVenue(venueId);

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

            await expect(getReservationsByVenue(venueId)).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('getReservationsByGuest', () => {
        test('returns reservations for the guest', async () => {
            const reservations = [
                {id: 'r1', eventId, venueId, guestId, status: 'pending' as ReservationStatus},
            ];

            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({
                docs: reservations.map((r) => ({
                    id: r.id,
                    data: () => r,
                })),
            });

            const result = await getReservationsByGuest(guestId);

            expect(result).toHaveLength(1);
            expect(result[0].id).toBe('r1');
            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledWith('guestId', '==', guestId);
        });

        test('returns empty array when no guest reservations exist', async () => {
            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({docs: []});

            const result = await getReservationsByGuest(guestId);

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

            await expect(getReservationsByGuest(guestId)).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('createReservation', () => {
        test('creates reservation with auto-generated ID and server timestamps', async () => {
            const timestampToken = Symbol('server-timestamp');
            const inputData = {
                organizationId: 'org-1',
                venueId,
                eventId,
                guestId,
                guestsCount: 2,
                createdBy: 'user-1',
            };
            const newDocRef = {id: 'new-res-1', kind: 'doc-ref'};

            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.addDocMock.mockResolvedValue(newDocRef);
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);

            const result = await createReservation(inputData);

            expect(result).toBe('new-res-1');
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
                createReservation({
                    organizationId: 'org-1',
                    venueId,
                    eventId,
                    guestId,
                    guestsCount: 2,
                    createdBy: 'user-1',
                })
            ).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('updateReservation', () => {
        test('updates reservation with partial data and server timestamp', async () => {
            const timestampToken = Symbol('server-timestamp');

            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);
            firestoreModuleMocks.updateDocMock.mockResolvedValue(undefined);

            await updateReservation(reservationId, {guestsCount: 6, notes: 'Updated notes'});

            expect(firestoreModuleMocks.updateDocMock).toHaveBeenCalledWith(docRef, {
                guestsCount: 6,
                notes: 'Updated notes',
                updatedAt: timestampToken,
            });
        });

        test('throws FirestoreServiceError on SDK error', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.updateDocMock.mockRejectedValue({
                code: 'firestore/not-found',
                message: 'Not found.',
            });

            await expect(
                updateReservation(reservationId, {guestsCount: 4})
            ).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('moveReservationToWaitingList', () => {
        test('writes waiting status and nulls the tableId with a server timestamp', async () => {
            const timestampToken = Symbol('server-timestamp');

            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);
            firestoreModuleMocks.updateDocMock.mockResolvedValue(undefined);

            await moveReservationToWaitingList(reservationId);

            expect(firestoreModuleMocks.updateDocMock).toHaveBeenCalledWith(docRef, {
                status: 'waiting',
                tableId: null,
                updatedAt: timestampToken,
            });
        });

        test('passes extraUpdates through while keeping status waiting and tableId hardcoded', async () => {
            const timestampToken = Symbol('server-timestamp');
            const extraUpdates = {
                guestsCount: 6,
                notes: 'Window seat',
                date: '2026-06-02',
                time: '20:00',
                tag: 'VIP' as const,
                reservedBy: 'staff-2',
            };

            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);
            firestoreModuleMocks.updateDocMock.mockResolvedValue(undefined);

            await moveReservationToWaitingList(reservationId, extraUpdates);

            expect(firestoreModuleMocks.updateDocMock).toHaveBeenCalledWith(docRef, {
                status: 'waiting',
                tableId: null,
                ...extraUpdates,
                updatedAt: timestampToken,
            });
        });

        test('throws FirestoreServiceError on SDK error', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.updateDocMock.mockRejectedValue({
                code: 'firestore/permission-denied',
                message: 'No permission.',
            });

            await expect(moveReservationToWaitingList(reservationId)).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('deleteReservation', () => {
        test('deletes reservation document', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.deleteDocMock.mockResolvedValue(undefined);

            await deleteReservation(reservationId);

            expect(firestoreModuleMocks.deleteDocMock).toHaveBeenCalledWith(docRef);
        });

        test('throws FirestoreServiceError on SDK error', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.deleteDocMock.mockRejectedValue({
                code: 'firestore/permission-denied',
                message: 'No permission.',
            });

            await expect(deleteReservation(reservationId)).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('createReservationWithTableAssignment', () => {
        test('delegates to createReservation (no table doc mutation)', async () => {
            const timestampToken = Symbol('server-timestamp');
            const newReservationId = 'auto-id-1';
            const inputData = {
                organizationId: 'org-1',
                venueId,
                eventId,
                guestId,
                guestsCount: 2,
                createdBy: 'user-1',
            };
            const newDocRef = {id: newReservationId, kind: 'doc-ref'};

            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.addDocMock.mockResolvedValue(newDocRef);
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);

            const result = await createReservationWithTableAssignment(inputData);

            expect(result).toBe(newReservationId);
            expect(firestoreModuleMocks.addDocMock).toHaveBeenCalledWith(
                {kind: 'collection'},
                {
                    ...inputData,
                    createdAt: timestampToken,
                    updatedAt: timestampToken,
                }
            );
            // No batch/table doc writes
            expect(firestoreModuleMocks.writeBatchMock).not.toHaveBeenCalled();
        });

        test('throws FirestoreServiceError on SDK error', async () => {
            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.addDocMock.mockRejectedValue({
                code: 'firestore/aborted',
                message: 'Aborted.',
            });

            await expect(
                createReservationWithTableAssignment({
                    organizationId: 'org-1',
                    venueId,
                    eventId,
                    guestId,
                    guestsCount: 2,
                    createdBy: 'user-1',
                })
            ).rejects.toThrow(FirestoreServiceError);
        });

        test('rejects with duplicate-table when an active reservation already uses the table', async () => {
            const inputData = {
                organizationId: 'org-1',
                venueId,
                eventId,
                guestId,
                tableId,
                guestsCount: 2,
                createdBy: 'user-1',
            };
            const existingDoc = {
                id: 'existing-res',
                data: () => ({tableId, eventId, status: 'confirmed'}),
            };

            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({empty: false, docs: [existingDoc]});

            await expect(createReservationWithTableAssignment(inputData)).rejects.toThrow(
                expect.objectContaining({code: 'reservation/duplicate-table'})
            );

            // Query filtered on eventId, tableId, and ACTIVE statuses
            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledWith('eventId', '==', eventId);
            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledWith('tableId', '==', tableId);
            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledWith(
                'status',
                'in',
                expect.arrayContaining(['pending', 'confirmed'])
            );
            // createReservation was never called — no doc created
            expect(firestoreModuleMocks.addDocMock).not.toHaveBeenCalled();
        });

        test('allows seating after table detach (old reservation has tableId null)', async () => {
            const timestampToken = Symbol('server-timestamp');
            const newReservationId = 'new-after-detach';
            const inputData = {
                organizationId: 'org-1',
                venueId,
                eventId,
                guestId,
                tableId,
                guestsCount: 3,
                createdBy: 'user-1',
            };
            const newDocRef = {id: newReservationId, kind: 'doc-ref'};

            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            // Empty snapshot — old reservation's tableId is null, so where(tableId == tableId) misses it
            firestoreModuleMocks.getDocsMock.mockResolvedValue({empty: true, docs: []});
            firestoreModuleMocks.addDocMock.mockResolvedValue(newDocRef);
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);

            const result = await createReservationWithTableAssignment(inputData);

            expect(result).toBe(newReservationId);
            // Validation passed, so createReservation was invoked
            expect(firestoreModuleMocks.addDocMock).toHaveBeenCalledWith(
                {kind: 'collection'},
                {
                    ...inputData,
                    createdAt: timestampToken,
                    updatedAt: timestampToken,
                }
            );
        });
    });

    describe('updateReservationWithTableSync', () => {
        test('delegates to updateReservation (no table doc mutation)', async () => {
            const timestampToken = Symbol('server-timestamp');

            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.updateDocMock.mockResolvedValue(undefined);
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);

            await updateReservationWithTableSync(reservationId, 'cancelled' as ReservationStatus);

            expect(firestoreModuleMocks.updateDocMock).toHaveBeenCalledWith(docRef, {
                status: 'cancelled',
                updatedAt: timestampToken,
            });
            // No batch writes to table doc
            expect(firestoreModuleMocks.writeBatchMock).not.toHaveBeenCalled();
        });

        test('throws FirestoreServiceError on SDK error', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.updateDocMock.mockRejectedValue({
                code: 'firestore/not-found',
                message: 'Not found.',
            });

            await expect(
                updateReservationWithTableSync(reservationId, 'cancelled' as ReservationStatus)
            ).rejects.toThrow(FirestoreServiceError);
        });
    });
});

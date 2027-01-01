import {beforeEach, describe, expect, test, vi} from 'vitest';

import {
    findReservedTable,
    getReservation,
    getReservationsByEvent,
    getReservationsByEventWithStatus,
    getReservationsByVenue,
    getServiceReservations,
    getReservationsByGuest,
    renameGuestOnBookings,
    getScheduleReservations,
    createServiceReservation,
    updateServiceReservation,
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

const atomicWrite = vi.hoisted(() => vi.fn());

vi.mock('@/services/reservation-transactions', () => ({
    writeReservationAtomically: atomicWrite,
}));

vi.mock('firebase/firestore', () => ({
    doc: firestoreModuleMocks.docMock,
    getDoc: firestoreModuleMocks.getDocMock,
    getDocsFromServer: firestoreModuleMocks.getDocsMock,
    limit: vi.fn(),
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
        firestoreModuleMocks.getDocsMock.mockReset();
        atomicWrite.mockReset();
    });

    const reservationId = 'res-1';
    const orgId = 'org-1';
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

    test.each([
        ['reservation/table-conflict', 'This table is already reserved during that time.'],
        ['reservation/capacity', 'Guest count exceeds table capacity'],
    ])('passes the message of a %s refusal on unchanged for restaurant creates and updates', async (code, message) => {
        const conflict = new FirestoreServiceError(code, message);
        const input = {organizationId: 'org-1', venueId, guestId, guestName: {firstName: 'John', lastName: 'Doe'}, tableId, status: 'confirmed' as const, guestsCount: 2,
            serviceDate: '2026-06-10', startsAt: '2026-06-10T12:00:00Z', endsAt: '2026-06-10T13:00:00Z',
            createdBy: 'user-1', reservedBy: 'user-1'};

        atomicWrite.mockRejectedValue(conflict);
        await expect(createServiceReservation(input)).rejects.toBe(conflict);
        await expect(updateServiceReservation(reservationId, {status: 'confirmed'})).rejects.toBe(conflict);
    });

    describe('schedule reads', () => {
        test('falls back to scoped service bookings when the service-date index is unavailable', async () => {
            const records = [
                {id: 'service', organizationId: 'org-1', venueId, bookingType: 'service', serviceDate: '2026-06-10'},
                {id: 'event', organizationId: 'org-1', venueId, date: '2026-06-10'},
                {id: 'other-venue', organizationId: 'org-1', venueId: 'other', bookingType: 'service', serviceDate: '2026-06-10'},
                {id: 'other-org', organizationId: 'other', venueId, bookingType: 'service', serviceDate: '2026-06-10'},
                {id: 'other-date', organizationId: 'org-1', venueId, bookingType: 'service', serviceDate: '2026-06-11'},
            ];

            firestoreModuleMocks.getDocsMock
                .mockRejectedValueOnce({code: 'failed-precondition', message: 'Index required'})
                .mockResolvedValueOnce({docs: records.map((record) => ({id: record.id, data: () => record}))});

            const result = await getServiceReservations('org-1', venueId, '2026-06-10', '2026-06-10');

            expect(result.map((record) => record.id)).toEqual(['service']);
            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledWith('organizationId', '==', 'org-1');
            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledWith('venueId', '==', venueId);
        });

        test('propagates service query errors other than a missing index', async () => {
            firestoreModuleMocks.getDocsMock.mockRejectedValue({code: 'permission-denied', message: 'Denied'});
            await expect(getServiceReservations('org-1', venueId, '2026-06-10', '2026-06-10'))
                .rejects.toMatchObject({code: 'permission-denied'});
            expect(firestoreModuleMocks.getDocsMock).toHaveBeenCalledTimes(1);
        });

        test('falls back to a tenant-scoped read when the date index is unavailable', async () => {
            const records = [
                {id: 'service', organizationId: 'org-1', venueId, bookingType: 'service', serviceDate: '2026-06-10'},
                {id: 'event', organizationId: 'org-1', venueId, date: '2026-06-10'},
                {id: 'other-venue', organizationId: 'org-1', venueId: 'other', date: '2026-06-10'},
                {id: 'other-org', organizationId: 'other', venueId, date: '2026-06-10'},
                {id: 'other-date', organizationId: 'org-1', venueId, date: '2026-06-11'},
            ];
            firestoreModuleMocks.getDocsMock
                .mockRejectedValueOnce({code: 'failed-precondition', message: 'Index required'})
                .mockResolvedValueOnce({docs: []})
                .mockResolvedValueOnce({docs: records.map((record) => ({id: record.id, data: () => record}))});

            const result = await getScheduleReservations('org-1', venueId, '2026-06-10', '2026-06-10');
            expect(result.map((record) => record.id)).toEqual(['service', 'event']);
            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledWith('organizationId', '==', 'org-1');
            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledWith('venueId', '==', venueId);
        });

        test('uses the single-field tenant query if the equality index also fails', async () => {
            firestoreModuleMocks.getDocsMock
                .mockRejectedValueOnce({code: 'failed-precondition', message: 'Index required'})
                .mockResolvedValueOnce({docs: []})
                .mockRejectedValueOnce({code: 'failed-precondition', message: 'Index required'})
                .mockResolvedValueOnce({docs: []});
            await expect(getScheduleReservations('org-1', venueId, '2026-06-10', '2026-06-10')).resolves.toEqual([]);
            expect(firestoreModuleMocks.getDocsMock).toHaveBeenCalledTimes(4);
        });

        test('does not hide a refusal of the second question either, or the day would look empty', async () => {
            firestoreModuleMocks.getDocsMock
                .mockRejectedValueOnce({code: 'failed-precondition', message: 'Index required'})
                .mockResolvedValueOnce({docs: []})
                .mockRejectedValue({code: 'permission-denied', message: 'Denied'});
            await expect(getScheduleReservations('org-1', venueId, '2026-06-10', '2026-06-10')).rejects.toMatchObject({code: 'permission-denied'});
            expect(firestoreModuleMocks.getDocsMock).toHaveBeenCalledTimes(3);
        });

        test('does not hide permission errors', async () => {
            firestoreModuleMocks.getDocsMock.mockRejectedValue({code: 'permission-denied', message: 'Denied'});
            await expect(getScheduleReservations('org-1', venueId, '2026-06-10', '2026-06-10'))
                .rejects.toMatchObject({code: 'permission-denied'});
            expect(firestoreModuleMocks.getDocsMock).toHaveBeenCalledTimes(2);
        });
    });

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

            const result = await getReservationsByEvent(eventId, orgId);

            expect(result).toHaveLength(2);
            expect(result[0].id).toBe('r1');
            expect(result[1].id).toBe('r2');
            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledWith('eventId', '==', eventId);
            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledWith('organizationId', '==', orgId);
        });

        test('returns empty array when no reservations exist', async () => {
            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({docs: []});

            const result = await getReservationsByEvent(eventId, orgId);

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

            await expect(getReservationsByEvent(eventId, orgId)).rejects.toThrow(FirestoreServiceError);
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

            const result = await getReservationsByEventWithStatus(eventId, status, orgId);

            expect(result).toHaveLength(2);
            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledWith('eventId', '==', eventId);
            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledWith('status', '==', status);
            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledWith('organizationId', '==', orgId);
        });

        test('returns empty array when no reservations match', async () => {
            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({docs: []});

            const result = await getReservationsByEventWithStatus(eventId, 'confirmed' as ReservationStatus, orgId);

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
                getReservationsByEventWithStatus(eventId, 'pending' as ReservationStatus, orgId)
            ).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('getReservationsByVenue', () => {
        const created = {start: '2026-06-01', end: '2026-06-30'};

        test('asks for event bookings alone, made on these days in the calendar of the venue', async () => {
            const booking = {eventId, venueId, guestId: 'g1', reservedBy: 'u1', date: '2026-06-05', time: '21:00', tag: 'Walk-in', notes: 'Window seat'};
            firestoreModuleMocks.getDocsMock.mockResolvedValue({docs: [{id: 'event-1', data: () => booking}]});

            // Only what a report needs is kept: a year of bookings stays in memory.
            expect(await getReservationsByVenue(venueId, 'org-1', {...created, timeZone: 'Asia/Tokyo'}))
                .toEqual([{id: 'event-1', eventId, guestId: 'g1', reservedBy: 'u1', date: '2026-06-05', time: '21:00', tag: 'Walk-in'}]);
            expect(new Set(firestoreModuleMocks.whereMock.mock.calls)).toEqual(new Set([
                ['organizationId', '==', 'org-1'],
                ['venueId', '==', venueId],
                ['createdAt', '>=', new Date('2026-05-31T15:00:00Z')],
                ['createdAt', '<', new Date('2026-06-30T15:00:00Z')],
                ['eventId', '>=', ''],
            ]));
        });

        test('projects report timestamps and keeps the document identity even with a legacy id field', async () => {
            const timestamp = {toDate: () => new Date('2026-06-02T10:00:00Z')};

            firestoreModuleMocks.getDocsMock.mockResolvedValue({docs: [{id: 'actual', data: () => ({
                id: 'legacy', eventId, createdAt: timestamp, updatedAt: timestamp, notes: 'private',
            })}]});

            expect(await getReservationsByVenue(venueId, 'org-1', created)).toEqual([
                {id: 'actual', eventId, createdAt: '2026-06-02T10:00:00.000Z', updatedAt: '2026-06-02T10:00:00.000Z'},
            ]);
        });

        test('asks for more than it needs while an index is not deployed yet, and leaves restaurant bookings out itself', async () => {
            const missing = {code: 'failed-precondition', message: 'The query requires an index.'};
            const docs = [
                {id: 'service-1', bookingType: 'service', venueId, createdAt: '2026-06-10T12:00:00Z'},
                {id: 'event-1', eventId, venueId, createdAt: '2026-06-10T12:00:00Z'},
            ].map((item) => ({id: item.id, data: () => item}));

            firestoreModuleMocks.getDocsMock.mockRejectedValueOnce(missing).mockResolvedValueOnce({docs});
            await expect(getReservationsByVenue(venueId, 'org-1', created)).resolves.toMatchObject([{id: 'event-1'}]);

            firestoreModuleMocks.getDocsMock.mockRejectedValueOnce(missing).mockRejectedValueOnce(missing).mockResolvedValueOnce({docs});
            await expect(getReservationsByVenue(venueId, 'org-1', created)).resolves.toMatchObject([{id: 'event-1'}]);
            expect(firestoreModuleMocks.getDocsMock).toHaveBeenCalledTimes(5);
        });

        test('gives every booking to one month only, also while no index is there and the whole list is read for each', async () => {
            const docs = [
                {id: 'last of May', eventId, createdAt: '2026-05-31T14:59:59Z'},
                {id: 'first of June', eventId, createdAt: '2026-05-31T15:00:00Z'},
                {id: 'last of June', eventId, createdAt: '2026-06-30T14:59:59Z'},
                {id: 'first of July', eventId, createdAt: '2026-06-30T15:00:00Z'},
            ].map((item) => ({id: item.id, data: () => item}));
            const idsOf = async (start: string, end: string) => {
                const missing = {code: 'failed-precondition', message: 'The query requires an index.'};
                firestoreModuleMocks.getDocsMock.mockRejectedValueOnce(missing).mockRejectedValueOnce(missing).mockResolvedValueOnce({docs});

                return (await getReservationsByVenue(venueId, 'org-1', {start, end, timeZone: 'Asia/Tokyo'})).map(({id}) => id);
            };

            expect(await idsOf('2026-05-01', '2026-05-31')).toEqual(['last of May']);
            expect(await idsOf('2026-06-01', '2026-06-30')).toEqual(['first of June', 'last of June']);
        });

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

            const result = await getReservationsByVenue(venueId, 'org-1', created);

            expect(result).toHaveLength(1);
            expect(result[0].id).toBe('r1');
            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledWith('venueId', '==', venueId);
        });

        test('returns empty array when no reservations exist', async () => {
            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({docs: []});

            const result = await getReservationsByVenue(venueId, 'org-1', created);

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

            await expect(getReservationsByVenue(venueId, 'org-1', created)).rejects.toThrow(FirestoreServiceError);
        });
    });

    test('findReservedTable asks about 30 tables at a time within the organization', async () => {
        const ids = Array.from({length: 65}, (_, index) => `t${index}`);

        firestoreModuleMocks.getDocsMock.mockResolvedValue({docs: []});
        await expect(findReservedTable(ids, 'org-1')).resolves.toBeNull();
        const chunks = firestoreModuleMocks.whereMock.mock.calls.filter(([field]) => field === 'tableId').map(([, , values]) => values);

        expect(chunks.map((values) => values.length)).toEqual([30, 30, 5]);
        expect(chunks.flat()).toEqual(ids);
        expect(firestoreModuleMocks.whereMock.mock.calls.filter(([field]) => field === 'organizationId')).toHaveLength(3);
        firestoreModuleMocks.getDocsMock.mockResolvedValueOnce({docs: []}).mockResolvedValueOnce({docs: [{data: () => ({tableId: 't40'})}]});
        await expect(findReservedTable(ids, 'org-1')).resolves.toBe('t40');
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

            const result = await getReservationsByGuest(guestId, orgId);

            expect(result).toHaveLength(1);
            expect(result[0].id).toBe('r1');
            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledWith('guestId', '==', guestId);
            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledWith('organizationId', '==', orgId);
        });

        test('returns empty array when no guest reservations exist', async () => {
            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({docs: []});

            const result = await getReservationsByGuest(guestId, orgId);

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

            await expect(getReservationsByGuest(guestId, orgId)).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('reservation writes', () => {
        const input = {
            organizationId: 'org-1', venueId, eventId, guestId, guestName: {firstName: 'John', lastName: 'Doe'}, guestsCount: 2, createdBy: 'user-1',
        };

        test('creates through the atomic writer', async () => {
            atomicWrite.mockResolvedValue('new-res');
            await expect(createReservation(input)).resolves.toBe('new-res');
            expect(atomicWrite).toHaveBeenCalledWith({create: input});
        });

        test('updates, detaches and deletes through the atomic writer', async () => {
            atomicWrite.mockResolvedValue(reservationId);
            await updateReservation(reservationId, {guestsCount: 6, notes: 'Updated notes'});
            await moveReservationToWaitingList(reservationId, {notes: 'Window seat'});
            await deleteReservation(reservationId);
            await updateReservationWithTableSync(reservationId, 'cancelled');
            expect(atomicWrite).toHaveBeenNthCalledWith(1, {id: reservationId, changes: {guestsCount: 6, notes: 'Updated notes'}});
            expect(atomicWrite).toHaveBeenNthCalledWith(2, {id: reservationId, changes: {status: 'waiting', tableId: null, notes: 'Window seat'}});
            expect(atomicWrite).toHaveBeenNthCalledWith(3, {id: reservationId, remove: true});
            expect(atomicWrite).toHaveBeenNthCalledWith(4, {id: reservationId, changes: {status: 'cancelled'}});
        });

        test('writes a new guest name on the coming bookings that still have another one', async () => {
            const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
            const guestName = {firstName: 'New', lastName: 'Name'};
            const docs = [
                {id: 'service', bookingType: 'service', serviceDate: day(1), guestName: {firstName: 'Old', lastName: 'Name'}},
                {id: 'unnamed-event', date: day(0)},
                {id: 'renamed', date: day(0), guestName},
                {id: 'edited', date: day(0)},
                {id: 'over', bookingType: 'service', serviceDate: day(-3)},
                {id: 'late', bookingType: 'service', serviceDate: day(0), tableId: 'table-1', status: 'confirmed',
                    startsAt: new Date(Date.now() - 2 * 3_600_000).toISOString(), endsAt: null},
            ].map(({id, ...data}) => ({id, data: () => data}));

            firestoreModuleMocks.getDocsMock.mockResolvedValue({empty: false, docs});
            atomicWrite.mockRejectedValueOnce(new Error('denied')).mockResolvedValue('unnamed-event');

            await renameGuestOnBookings(guestId, 'org-1', guestName, 'edited');

            expect(atomicWrite.mock.calls).toEqual([[{id: 'service', changes: {guestName}}], [{id: 'unnamed-event', changes: {guestName}}]]);
        });

        test('maps writer failures for each operation', async () => {
            atomicWrite.mockRejectedValue(new Error('Unavailable'));
            await expect(createReservation(input)).rejects.toThrow(FirestoreServiceError);
            await expect(updateReservation(reservationId, {})).rejects.toThrow(FirestoreServiceError);
            await expect(moveReservationToWaitingList(reservationId)).rejects.toThrow(FirestoreServiceError);
            await expect(deleteReservation(reservationId)).rejects.toThrow(FirestoreServiceError);
        });

        test('creates an event assignment when the table is free', async () => {
            firestoreModuleMocks.getDocsMock.mockResolvedValue({empty: true, docs: []});
            atomicWrite.mockResolvedValue('new-res');
            await expect(createReservationWithTableAssignment({...input, tableId})).resolves.toBe('new-res');
            expect(atomicWrite).toHaveBeenCalledWith({create: {...input, tableId}});
        });
    });
});

import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';

import {
    getEvent,
    getEventsByVenue,
    getCurrentEvents,
    getEventsByOrganization,
    createEvent,
    updateEvent,
    deleteEvent,
} from '@/services/events';
import {deleteEventWithContents} from '@/services/cascadeDelete';
import {FirestoreServiceError} from '@/services/errors';
import type {MockedFirestoreModule, MockedFirebaseInstance} from '@/services/__tests__/types';

vi.mock('@/services/cascadeDelete', () => ({deleteEventWithContents: vi.fn()}));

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

describe('events service', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    const eventId = 'event-1';
    const venueId = 'venue-1';
    const orgId = 'org-1';
    const docRef = {kind: 'doc-ref'};

    describe('getEvent', () => {
        test('returns event data when document exists', async () => {
            const eventData = {
                name: 'Friday Night',
                description: 'Big party',
                venueId,
                organizationId: orgId,
                startDate: '18/06/2026',
                endDate: '19/06/2026',
                floorMapSnapshotId: null,
                status: 'published',
                createdAt: '18/06/2026',
                updatedAt: '18/06/2026',
            };

            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockResolvedValue({
                id: eventId,
                exists: () => true,
                data: () => eventData,
            });

            const result = await getEvent(eventId);

            expect(result).toEqual({id: eventId, ...eventData});
        });

        test('returns null when document does not exist', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockResolvedValue({
                id: eventId,
                exists: () => false,
                data: () => undefined,
            });

            const result = await getEvent(eventId);

            expect(result).toBeNull();
        });

        test('throws FirestoreServiceError on SDK error', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockRejectedValue({
                code: 'firestore/permission-denied',
                message: 'Missing permissions.',
            });

            await expect(getEvent(eventId)).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('getCurrentEvents', () => {
        const party = {docs: [{id: 'e1', data: () => ({name: 'Party', status: 'confirmed'})}]};

        afterEach(() => vi.useRealTimers());

        // Whoever takes the start date away makes every page read years of old events again.
        test('leaves the years before on the server, within the organization', async () => {
            vi.useFakeTimers({now: Date.parse('2026-03-02T00:30:00Z')});
            firestoreModuleMocks.getDocsMock.mockResolvedValue(party);

            await expect(getCurrentEvents(orgId)).resolves.toMatchObject([{id: 'e1', name: 'Party'}]);
            expect(firestoreModuleMocks.whereMock.mock.calls).toEqual([['organizationId', '==', orgId], ['startDate', '>=', '2026-02-27']]);
            // The order of the index in firestore.indexes.json. The other one would need an index of its own.
            expect(firestoreModuleMocks.orderByMock).toHaveBeenCalledExactlyOnceWith('startDate', 'desc');
        });

        test('takes all events of the organization while the index is being built, but hides no other error', async () => {
            firestoreModuleMocks.getDocsMock.mockRejectedValueOnce({code: 'failed-precondition', message: 'The query requires an index.'})
                .mockResolvedValueOnce(party);
            await expect(getCurrentEvents(orgId)).resolves.toMatchObject([{id: 'e1'}]);
            expect(firestoreModuleMocks.whereMock).toHaveBeenLastCalledWith('organizationId', '==', orgId);

            firestoreModuleMocks.getDocsMock.mockClear().mockRejectedValueOnce({code: 'permission-denied', message: 'No.'});
            await expect(getCurrentEvents(orgId)).rejects.toThrow(FirestoreServiceError);
            expect(firestoreModuleMocks.getDocsMock).toHaveBeenCalledOnce();
        });
    });

    describe('getEventsByVenue', () => {
        test('returns events for the venue', async () => {
            const events = [
                {id: 'e1', name: 'Event 1', venueId, organizationId: orgId, status: 'draft' as const},
                {id: 'e2', name: 'Event 2', venueId, organizationId: orgId, status: 'published' as const},
            ];

            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({
                docs: events.map((e) => ({
                    id: e.id,
                    data: () => ({
                        name: e.name,
                        venueId: e.venueId,
                        organizationId: e.organizationId,
                        status: e.status,
                    }),
                })),
            });

            const result = await getEventsByVenue(venueId, orgId);

            expect(result).toHaveLength(2);
            expect(result[0].id).toBe('e1');
            expect(result[1].id).toBe('e2');
            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledWith('venueId', '==', venueId);
            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledWith('organizationId', '==', orgId);
        });

        test('returns empty array when no events exist', async () => {
            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({docs: []});

            const result = await getEventsByVenue(venueId, orgId);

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

            await expect(getEventsByVenue(venueId, orgId)).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('getEventsByOrganization', () => {
        test('returns events for the organization', async () => {
            const events = [
                {id: 'e1', name: 'Event 1', venueId, organizationId: orgId, status: 'active' as const},
                {id: 'e2', name: 'Event 2', venueId, organizationId: orgId, status: 'draft' as const},
            ];

            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({
                docs: events.map((e) => ({
                    id: e.id,
                    data: () => ({
                        name: e.name,
                        venueId: e.venueId,
                        organizationId: e.organizationId,
                        status: e.status,
                    }),
                })),
            });

            const result = await getEventsByOrganization(orgId);

            expect(result).toHaveLength(2);
            expect(result[0].id).toBe('e1');
            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledWith('organizationId', '==', orgId);
        });

        test('returns empty array when no events exist', async () => {
            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({docs: []});

            const result = await getEventsByOrganization(orgId);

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

            await expect(getEventsByOrganization(orgId)).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('createEvent', () => {
        test('creates event with auto-generated ID and defaults', async () => {
            const timestampToken = Symbol('server-timestamp');
            const inputData = {
                organizationId: orgId,
                venueId,
                name: 'New Event',
                description: 'Some description',
                startDate: '19/06/2026',
                endDate: '19/06/2026',
            };
            const newDocRef = {id: 'new-event-1', kind: 'doc-ref'};

            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.addDocMock.mockResolvedValue(newDocRef);
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);

            const result = await createEvent(inputData);

            expect(result).toBe('new-event-1');
            expect(firestoreModuleMocks.addDocMock).toHaveBeenCalledWith(
                {kind: 'collection'},
                {
                    ...inputData,
                    description: 'Some description',
                    status: 'draft',
                    category: '',
                    entryPrice: 0,
                    coverImageUrl: null,
                    floorMapSnapshotId: null,
                    createdAt: timestampToken,
                    updatedAt: timestampToken,
                }
            );
        });

        test('creates event with provided optional fields', async () => {
            const timestampToken = Symbol('server-timestamp');
            const inputData = {
                organizationId: orgId,
                venueId,
                name: 'VIP Night',
                description: 'Exclusive event',
                startDate: '19/06/2026',
                endDate: '19/06/2026',
                coverImageUrl: 'https://example.com/img.jpg',
            };
            const newDocRef = {id: 'vip-event-1', kind: 'doc-ref'};

            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.addDocMock.mockResolvedValue(newDocRef);
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);

            const result = await createEvent(inputData);

            expect(result).toBe('vip-event-1');
            expect(firestoreModuleMocks.addDocMock).toHaveBeenCalledWith(
                {kind: 'collection'},
                {
                    ...inputData,
                    description: 'Exclusive event',
                    status: 'draft',
                    category: '',
                    entryPrice: 0,
                    coverImageUrl: 'https://example.com/img.jpg',
                    floorMapSnapshotId: null,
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
                createEvent({
                    organizationId: orgId,
                    venueId,
                    name: 'Test',
                    startDate: '19/06/2026',
                    endDate: '19/06/2026',
                })
            ).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('updateEvent', () => {
        test('updates event with partial data and server timestamp', async () => {
            const timestampToken = Symbol('server-timestamp');

            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);
            firestoreModuleMocks.updateDocMock.mockResolvedValue(undefined);

            await updateEvent(eventId, {name: 'Updated Event'});

            expect(firestoreModuleMocks.updateDocMock).toHaveBeenCalledWith(docRef, {
                name: 'Updated Event',
                updatedAt: timestampToken,
            });
        });

        test('allows clearing floorMapSnapshotId via null', async () => {
            const timestampToken = Symbol('server-timestamp');

            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);
            firestoreModuleMocks.updateDocMock.mockResolvedValue(undefined);

            await updateEvent(eventId, {floorMapSnapshotId: null});

            expect(firestoreModuleMocks.updateDocMock).toHaveBeenCalledWith(docRef, {
                floorMapSnapshotId: null,
                updatedAt: timestampToken,
            });
        });

        test('throws FirestoreServiceError on SDK error', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.updateDocMock.mockRejectedValue({
                code: 'firestore/not-found',
                message: 'Not found.',
            });

            await expect(updateEvent(eventId, {name: 'Test'})).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('deleteEvent', () => {
        beforeEach(() => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
        });

        test('does nothing when it is already gone', async () => {
            firestoreModuleMocks.getDocMock.mockResolvedValue({exists: () => false});

            await deleteEvent(eventId);

            expect(deleteEventWithContents).not.toHaveBeenCalled();
        });

        test('throws FirestoreServiceError when a part can not be deleted', async () => {
            firestoreModuleMocks.getDocMock.mockResolvedValue({exists: () => true, data: () => ({organizationId: 'org-1'})});
            vi.mocked(deleteEventWithContents).mockRejectedValueOnce({code: 'unavailable', message: 'No connection.'});

            await expect(deleteEvent(eventId)).rejects.toMatchObject({code: 'unavailable'});
        });
    });
});

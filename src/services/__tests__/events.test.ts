import {beforeEach, describe, expect, test, vi} from 'vitest';

import {
    getEvent,
    getEventsByVenue,
    getEventsByOrganization,
    createEvent,
    updateEvent,
    deleteEvent,
    setActiveEvent,
} from '@/services/events';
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

            const result = await getEventsByVenue(venueId);

            expect(result).toHaveLength(2);
            expect(result[0].id).toBe('e1');
            expect(result[1].id).toBe('e2');
            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledWith('venueId', '==', venueId);
        });

        test('returns empty array when no events exist', async () => {
            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({docs: []});

            const result = await getEventsByVenue(venueId);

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

            await expect(getEventsByVenue(venueId)).rejects.toThrow(FirestoreServiceError);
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
                    capacity: null,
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
                    capacity: null,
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
        test('deletes event document', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.deleteDocMock.mockResolvedValue(undefined);

            await deleteEvent(eventId);

            expect(firestoreModuleMocks.deleteDocMock).toHaveBeenCalledWith(docRef);
        });

        test('throws FirestoreServiceError on SDK error', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.deleteDocMock.mockRejectedValue({
                code: 'firestore/permission-denied',
                message: 'No permission.',
            });

            await expect(deleteEvent(eventId)).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('setActiveEvent', () => {
        const timestampToken = Symbol('server-timestamp');

        beforeEach(() => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);
        });

        test('toggles isActive from false to true', async () => {
            firestoreModuleMocks.getDocMock.mockResolvedValue({
                id: eventId,
                exists: () => true,
                data: () => ({isActive: false}),
            });
            firestoreModuleMocks.updateDocMock.mockResolvedValue(undefined);

            await setActiveEvent(venueId, eventId);

            expect(firestoreModuleMocks.updateDocMock).toHaveBeenCalledWith(docRef, {
                isActive: true,
                updatedAt: timestampToken,
            });
        });

        test('toggles isActive from true to false', async () => {
            firestoreModuleMocks.getDocMock.mockResolvedValue({
                id: eventId,
                exists: () => true,
                data: () => ({isActive: true}),
            });
            firestoreModuleMocks.updateDocMock.mockResolvedValue(undefined);

            await setActiveEvent(venueId, eventId);

            expect(firestoreModuleMocks.updateDocMock).toHaveBeenCalledWith(docRef, {
                isActive: false,
                updatedAt: timestampToken,
            });
        });

        test('defaults to false when isActive is undefined', async () => {
            firestoreModuleMocks.getDocMock.mockResolvedValue({
                id: eventId,
                exists: () => true,
                data: () => ({}),
            });
            firestoreModuleMocks.updateDocMock.mockResolvedValue(undefined);

            await setActiveEvent(venueId, eventId);

            expect(firestoreModuleMocks.updateDocMock).toHaveBeenCalledWith(docRef, {
                isActive: true,
                updatedAt: timestampToken,
            });
        });

        test('throws FirestoreServiceError when event not found', async () => {
            firestoreModuleMocks.getDocMock.mockResolvedValue({
                id: eventId,
                exists: () => false,
                data: () => undefined,
            });

            await expect(setActiveEvent(venueId, eventId)).rejects.toThrow(FirestoreServiceError);
            expect(firestoreModuleMocks.updateDocMock).not.toHaveBeenCalled();
        });

        test('throws FirestoreServiceError on getDoc SDK error', async () => {
            firestoreModuleMocks.getDocMock.mockRejectedValue({
                code: 'firestore/permission-denied',
                message: 'No permission.',
            });

            await expect(setActiveEvent(venueId, eventId)).rejects.toThrow(FirestoreServiceError);
        });

        test('throws FirestoreServiceError on updateDoc SDK error', async () => {
            firestoreModuleMocks.getDocMock.mockResolvedValue({
                id: eventId,
                exists: () => true,
                data: () => ({isActive: false}),
            });
            firestoreModuleMocks.updateDocMock.mockRejectedValue({
                code: 'firestore/aborted',
                message: 'Write aborted.',
            });

            await expect(setActiveEvent(venueId, eventId)).rejects.toThrow(FirestoreServiceError);
        });
    });
});

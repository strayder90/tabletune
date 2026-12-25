import {beforeEach, describe, expect, test, vi} from 'vitest';

import {
    getVenue,
    getVenuesByOwner,
    getVenuesByIds,
    createAssignedVenue,
    createVenue,
    updateVenue,
    deleteVenue,
} from '@/services/venues';
import {deleteVenueWithContents} from '@/services/cascadeDelete';
import {FirestoreServiceError} from '@/services/errors';
import type {MockedFirestoreModule, MockedFirebaseInstance} from '@/services/__tests__/types';

vi.mock('@/services/cascadeDelete', () => ({deleteVenueWithContents: vi.fn()}));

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
        arrayUnionMock: vi.fn(),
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
    arrayUnion: firestoreModuleMocks.arrayUnionMock,
    arrayRemove: vi.fn(),
}));

vi.mock('@/firebase/firebase', () => ({
    db: firebaseInstanceMocks.dbMock,
}));

describe('venues service', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    const venueId = 'venue-1';
    const ownerId = 'user-1';
    const docRef = {kind: 'doc-ref'};

    describe('createAssignedVenue', () => {
        const batch = {set: vi.fn(), update: vi.fn(), commit: vi.fn()};
        const data = {name: 'New', type: 'nightclub', address: 'Street 1', ownerId: 'owner', organizationId: 'org', active: true} as const;

        test('creates the venue and assigns it to its creator in one commit', async () => {
            firestoreModuleMocks.writeBatchMock.mockReturnValue(batch);
            firestoreModuleMocks.docMock.mockReturnValueOnce({id: 'new-venue'}).mockReturnValueOnce({id: 'member'});
            firestoreModuleMocks.arrayUnionMock!.mockImplementation((id: string) => ({union: id}));
            batch.commit.mockResolvedValue(undefined);

            await expect(createAssignedVenue(data, 'member')).resolves.toBe('new-venue');
            expect(batch.set).toHaveBeenCalledWith({id: 'new-venue'}, expect.objectContaining(data));
            expect(batch.update).toHaveBeenCalledWith({id: 'member'}, expect.objectContaining({venueIds: {union: 'new-venue'}}));
            expect(batch.commit).toHaveBeenCalledTimes(1);
        });

        test('reports a refused commit', async () => {
            firestoreModuleMocks.writeBatchMock.mockReturnValue(batch);
            firestoreModuleMocks.docMock.mockReturnValue({id: 'new-venue'});
            batch.commit.mockRejectedValue(new Error('denied'));

            await expect(createAssignedVenue(data, 'member')).rejects.toBeInstanceOf(FirestoreServiceError);
        });
    });

    describe('getVenue', () => {
        test('returns venue data when document exists', async () => {
            const venueData = {
                name: 'Main Venue',
                type: 'nightclub',
                address: '123 Main St',
                ownerId,
                createdAt: '18/06/2026',
                updatedAt: '18/06/2026',
            };

            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockResolvedValue({
                id: venueId,
                exists: () => true,
                data: () => venueData,
            });

            const result = await getVenue(venueId);

            expect(result).toEqual({id: venueId, ...venueData});
        });

        test('returns null when document does not exist', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockResolvedValue({
                id: venueId,
                exists: () => false,
                data: () => undefined,
            });

            const result = await getVenue(venueId);

            expect(result).toBeNull();
        });

        test('throws FirestoreServiceError on SDK error', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockRejectedValue({
                code: 'firestore/permission-denied',
                message: 'Missing permissions.',
            });

            await expect(getVenue(venueId)).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('getVenuesByOwner', () => {
        test('returns venues for the owner', async () => {
            const venues = [
                {id: 'v1', name: 'Venue 1', type: 'bar' as const, address: 'Addr 1', ownerId},
                {id: 'v2', name: 'Venue 2', type: 'restaurant' as const, address: 'Addr 2', ownerId},
            ];

            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({
                docs: venues.map((v) => ({
                    id: v.id,
                    data: () => ({
                        name: v.name,
                        type: v.type,
                        address: v.address,
                        ownerId: v.ownerId,
                    }),
                })),
            });

            const result = await getVenuesByOwner(ownerId);

            expect(result).toHaveLength(2);
            expect(result[0].id).toBe('v1');
            expect(result[1].id).toBe('v2');
            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledWith('ownerId', '==', ownerId);
        });

        test('returns empty array when no venues exist', async () => {
            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({docs: []});

            const result = await getVenuesByOwner(ownerId);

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

            await expect(getVenuesByOwner(ownerId)).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('getVenuesByIds', () => {
        const venueData = {
            name: 'Main Venue',
            type: 'nightclub',
            address: '123 Main St',
            ownerId,
        };

        test('returns matched venues and drops missing documents', async () => {
            firestoreModuleMocks.docMock
                .mockReturnValueOnce({kind: 'doc-ref-1'})
                .mockReturnValueOnce({kind: 'doc-ref-2'})
                .mockReturnValueOnce({kind: 'doc-ref-3'});
            firestoreModuleMocks.getDocMock
                .mockResolvedValueOnce({id: 'v1', exists: () => true, data: () => venueData})
                .mockResolvedValueOnce({id: 'v2', exists: () => false, data: () => undefined})
                .mockResolvedValueOnce({id: 'v3', exists: () => true, data: () => venueData});

            const result = await getVenuesByIds(['v1', 'v2', 'v3']);

            expect(result.map((v) => v.id)).toEqual(['v1', 'v3']);
            expect(result[0]).toMatchObject(venueData);
            expect(firestoreModuleMocks.docMock).toHaveBeenCalledTimes(3);
            expect(firestoreModuleMocks.getDocMock).toHaveBeenCalledTimes(3);
        });

        test('returns empty array when no ids are provided', async () => {
            const result = await getVenuesByIds([]);

            expect(result).toEqual([]);
            expect(firestoreModuleMocks.docMock).not.toHaveBeenCalled();
            expect(firestoreModuleMocks.getDocMock).not.toHaveBeenCalled();
        });

        test('throws FirestoreServiceError when a venue read fails', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockRejectedValue({
                code: 'firestore/permission-denied',
                message: 'Missing permissions.',
            });

            await expect(getVenuesByIds(['v1'])).rejects.toThrow(FirestoreServiceError);
        });

        // ── M11: one denied read must not collapse the whole batch ──
        //
        // `Promise.all` turned a single rules denial (stale `venueIds` entry
        // after an org reassignment) into `[]` — indistinguishable from "this
        // account owns no venues", while `useVenuesQuery` shows an error for the
        // very same read.

        test('returns the readable subset when only one id fails', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock
                .mockResolvedValueOnce({id: 'v1', exists: () => true, data: () => venueData})
                .mockRejectedValueOnce({
                    code: 'firestore/permission-denied',
                    message: 'Missing permissions.',
                })
                .mockResolvedValueOnce({id: 'v3', exists: () => true, data: () => venueData});

            const result = await getVenuesByIds(['v1', 'v2', 'v3']);

            expect(result.map((v) => v.id)).toEqual(['v1', 'v3']);
        });

        test('drops a missing document without counting it as a failure', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock
                .mockResolvedValueOnce({id: 'v1', exists: () => false, data: () => undefined})
                .mockResolvedValueOnce({id: 'v2', exists: () => true, data: () => venueData});

            const result = await getVenuesByIds(['v1', 'v2']);

            // A nonexistent doc is not an error — it is simply dropped
            expect(result.map((v) => v.id)).toEqual(['v2']);
        });

        test('throws when EVERY read fails', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockRejectedValue({
                code: 'firestore/permission-denied',
                message: 'Missing permissions.',
            });

            // A total failure stays an error rather than a silent empty list
            await expect(getVenuesByIds(['v1', 'v2'])).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('createVenue', () => {
        test('creates venue with auto-generated ID and server timestamps', async () => {
            const timestampToken = Symbol('server-timestamp');
            const inputData = {
                name: 'New Venue',
                type: 'lounge' as const,
                organizationId: 'org-1',
                active: false,
                address: '456 Oak Ave',
                ownerId,
            };
            const newDocRef = {id: 'new-venue-1', kind: 'doc-ref'};

            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.addDocMock.mockResolvedValue(newDocRef);
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);

            const result = await createVenue(inputData);

            expect(result).toBe('new-venue-1');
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
                createVenue({name: 'Test', type: 'bar',organizationId: 'org-1', active: false, address: 'Addr', ownerId})
            ).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('updateVenue', () => {
        test('updates venue with partial data and server timestamp', async () => {
            const timestampToken = Symbol('server-timestamp');

            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);
            firestoreModuleMocks.updateDocMock.mockResolvedValue(undefined);

            await updateVenue(venueId, {name: 'Updated Venue'});

            expect(firestoreModuleMocks.updateDocMock).toHaveBeenCalledWith(docRef, {
                name: 'Updated Venue',
                updatedAt: timestampToken,
            });
        });

        test('throws FirestoreServiceError on SDK error', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.updateDocMock.mockRejectedValue({
                code: 'firestore/not-found',
                message: 'Not found.',
            });

            await expect(updateVenue(venueId, {name: 'Test'})).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('deleteVenue', () => {
        beforeEach(() => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
        });

        test('does nothing when it is already gone', async () => {
            firestoreModuleMocks.getDocMock.mockResolvedValue({exists: () => false});

            await deleteVenue(venueId);

            expect(deleteVenueWithContents).not.toHaveBeenCalled();
        });

        test('takes the venue off the people who were assigned to it', async () => {
            const [assigned, other] = [{id: 'assigned'}, {id: 'other'}];

            firestoreModuleMocks.getDocMock.mockResolvedValue({exists: () => true, data: () => ({organizationId: 'org-1'})});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({docs: [
                {ref: assigned, data: () => ({venueIds: [venueId, 'venue-2']})},
                {ref: other, data: () => ({venueIds: ['venue-2']})},
            ]});
            firestoreModuleMocks.updateDocMock.mockResolvedValue(undefined);

            await deleteVenue(venueId);

            expect(firestoreModuleMocks.updateDocMock).toHaveBeenCalledTimes(1);
            expect(firestoreModuleMocks.updateDocMock.mock.calls[0]?.[0]).toBe(assigned);
        });

        test('succeeds when the team list can not be read after the venue is gone', async () => {
            firestoreModuleMocks.getDocMock.mockResolvedValue({exists: () => true, data: () => ({organizationId: 'org-1'})});
            firestoreModuleMocks.getDocsMock.mockRejectedValue({code: 'permission-denied', message: 'No permission.'});

            await expect(deleteVenue(venueId)).resolves.toBeUndefined();
        });

        test('throws FirestoreServiceError when a part can not be deleted', async () => {
            firestoreModuleMocks.getDocMock.mockResolvedValue({exists: () => true, data: () => ({organizationId: 'org-1'})});
            vi.mocked(deleteVenueWithContents).mockRejectedValueOnce({code: 'unavailable', message: 'No connection.'});

            await expect(deleteVenue(venueId)).rejects.toMatchObject({code: 'unavailable'});
        });
    });
});

import {beforeEach, describe, expect, test, vi} from 'vitest';

import {
    getActivityLog,
    getActivityLogsByVenue,
    getActivityLogsByOrganization,
    createActivityLog,
    deleteActivityLog,
    logActivity,
} from '@/services/activityLogs';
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

describe('activityLogs service', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    const logId = 'log-1';
    const docRef = {kind: 'doc-ref'};

    describe('getActivityLog', () => {
        test('returns activity log data when document exists', async () => {
            const logData = {
                organizationId: 'org-1',
                venueId: 'venue-1',
                userId: 'user-1',
                entityType: 'event' as const,
                entityId: 'event-1',
                action: 'event.created',
                diff: null,
                createdAt: '18/06/2026',
            };

            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockResolvedValue({
                id: logId,
                exists: () => true,
                data: () => logData,
            });

            const result = await getActivityLog(logId);

            expect(result).toEqual({id: logId, ...logData});
        });

        test('returns null when document does not exist', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockResolvedValue({
                id: logId,
                exists: () => false,
                data: () => undefined,
            });

            const result = await getActivityLog(logId);

            expect(result).toBeNull();
        });

        test('throws FirestoreServiceError on SDK error', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockRejectedValue({
                code: 'firestore/permission-denied',
                message: 'Missing permissions.',
            });

            await expect(getActivityLog(logId)).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('getActivityLogsByVenue', () => {
        const venueId = 'venue-1';

        test('returns activity logs for the venue', async () => {
            const logs = [
                {id: 'log-1', organizationId: 'org-1', venueId, userId: 'user-1', entityType: 'event' as const, entityId: 'event-1', action: 'event.created', diff: null},
                {id: 'log-2', organizationId: 'org-1', venueId, userId: 'user-1', entityType: 'reservation' as const, entityId: 'res-1', action: 'reservation.created', diff: null},
            ];

            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({
                docs: logs.map((log) => ({
                    id: log.id,
                    data: () => ({
                        organizationId: log.organizationId,
                        venueId: log.venueId,
                        userId: log.userId,
                        entityType: log.entityType,
                        entityId: log.entityId,
                        action: log.action,
                        diff: log.diff,
                    }),
                })),
            });

            const result = await getActivityLogsByVenue(venueId);

            expect(result).toHaveLength(2);
            expect(result[0].id).toBe('log-1');
            expect(result[1].id).toBe('log-2');
            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledWith('venueId', '==', venueId);
        });

        test('returns empty array when no logs exist', async () => {
            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({docs: []});

            const result = await getActivityLogsByVenue(venueId);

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

            await expect(getActivityLogsByVenue(venueId)).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('getActivityLogsByOrganization', () => {
        const orgId = 'org-1';

        test('returns activity logs for the organization', async () => {
            const logs = [
                {id: 'log-1', organizationId: orgId, venueId: null, userId: 'user-1', entityType: 'organization' as const, entityId: orgId, action: 'org.created', diff: null},
            ];

            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({
                docs: logs.map((log) => ({
                    id: log.id,
                    data: () => ({
                        organizationId: log.organizationId,
                        venueId: log.venueId,
                        userId: log.userId,
                        entityType: log.entityType,
                        entityId: log.entityId,
                        action: log.action,
                        diff: log.diff,
                    }),
                })),
            });

            const result = await getActivityLogsByOrganization(orgId);

            expect(result).toHaveLength(1);
            expect(result[0].id).toBe('log-1');
            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledWith('organizationId', '==', orgId);
        });

        test('returns empty array when no logs exist', async () => {
            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({docs: []});

            const result = await getActivityLogsByOrganization(orgId);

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

            await expect(getActivityLogsByOrganization(orgId)).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('createActivityLog', () => {
        test('creates activity log with auto-generated ID and server timestamp only', async () => {
            const timestampToken = Symbol('server-timestamp');
            const inputData = {
                organizationId: 'org-1',
                venueId: 'venue-1',
                userId: 'user-1',
                entityType: 'event' as const,
                entityId: 'event-1',
                action: 'event.created',
                diff: {name: 'New Event'},
            };
            const newDocRef = {id: 'new-log-1', kind: 'doc-ref'};

            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.addDocMock.mockResolvedValue(newDocRef);
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);

            const result = await createActivityLog(inputData);

            expect(result).toBe('new-log-1');
            expect(firestoreModuleMocks.addDocMock).toHaveBeenCalledWith(
                {kind: 'collection'},
                {
                    ...inputData,
                    createdAt: timestampToken,
                }
            );
        });

        test('uses null diff when diff is undefined', async () => {
            const timestampToken = Symbol('server-timestamp');
            const inputData = {
                organizationId: 'org-1',
                venueId: null,
                userId: 'user-1',
                entityType: 'organization' as const,
                entityId: 'org-1',
                action: 'org.created',
            };
            const newDocRef = {id: 'new-log-2', kind: 'doc-ref'};

            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.addDocMock.mockResolvedValue(newDocRef);
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);

            const result = await createActivityLog(inputData);

            expect(result).toBe('new-log-2');
            expect(firestoreModuleMocks.addDocMock).toHaveBeenCalledWith(
                {kind: 'collection'},
                {
                    ...inputData,
                    diff: null,
                    createdAt: timestampToken,
                }
            );
        });

        test('does not set updatedAt', async () => {
            const timestampToken = Symbol('server-timestamp');
            const inputData = {
                organizationId: 'org-1',
                venueId: null,
                userId: 'user-1',
                entityType: 'event' as const,
                entityId: 'event-1',
                action: 'event.created',
            };

            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.addDocMock.mockResolvedValue({id: 'new-log', kind: 'doc-ref'});
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);

            await createActivityLog(inputData);

            const callArg = firestoreModuleMocks.addDocMock.mock.calls[0][1];
            expect(callArg).not.toHaveProperty('updatedAt');
        });

        test('throws FirestoreServiceError on SDK error', async () => {
            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.addDocMock.mockRejectedValue({
                code: 'firestore/aborted',
                message: 'Aborted.',
            });

            await expect(
                createActivityLog({
                    organizationId: 'org-1',
                    venueId: null,
                    userId: 'user-1',
                    entityType: 'guest',
                    entityId: 'guest-1',
                    action: 'guest.created',
                })
            ).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('deleteActivityLog', () => {
        test('deletes activity log document', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.deleteDocMock.mockResolvedValue(undefined);

            await deleteActivityLog(logId);

            expect(firestoreModuleMocks.deleteDocMock).toHaveBeenCalledWith(docRef);
        });

        test('throws FirestoreServiceError on SDK error', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.deleteDocMock.mockRejectedValue({
                code: 'firestore/permission-denied',
                message: 'No permission.',
            });

            await expect(deleteActivityLog(logId)).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('logActivity', () => {
        test('wraps createActivityLog with cleaner interface', async () => {
            const params = {
                organizationId: 'org-1',
                venueId: 'venue-1',
                userId: 'user-1',
                entityType: 'event' as const,
                entityId: 'event-1',
                action: 'event.updated',
                diff: {name: 'Updated Event'},
            };

            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.addDocMock.mockResolvedValue({id: 'log-from-helper', kind: 'doc-ref'});
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(Symbol('ts'));

            const result = await logActivity(params);

            expect(result).toBe('log-from-helper');
            expect(firestoreModuleMocks.addDocMock).toHaveBeenCalledWith(
                {kind: 'collection'},
                expect.objectContaining({
                    organizationId: 'org-1',
                    venueId: 'venue-1',
                    userId: 'user-1',
                    entityType: 'event',
                    entityId: 'event-1',
                    action: 'event.updated',
                    diff: {name: 'Updated Event'},
                })
            );
        });

        test('defaults diff to null when not provided', async () => {
            const params = {
                organizationId: 'org-1',
                venueId: null,
                userId: 'user-1',
                entityType: 'organization' as const,
                entityId: 'org-1',
                action: 'org.created',
            };

            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.addDocMock.mockResolvedValue({id: 'log-no-diff', kind: 'doc-ref'});
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(Symbol('ts'));

            await logActivity(params);

            const callArg = firestoreModuleMocks.addDocMock.mock.calls[0][1];
            expect(callArg.diff).toBeNull();
        });

        test('propagates FirestoreServiceError', async () => {
            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.addDocMock.mockRejectedValue({
                code: 'firestore/permission-denied',
                message: 'No permission.',
            });

            await expect(
                logActivity({
                    organizationId: 'org-1',
                    venueId: null,
                    userId: 'user-1',
                    entityType: 'guest',
                    entityId: 'guest-1',
                    action: 'guest.created',
                })
            ).rejects.toThrow(FirestoreServiceError);
        });
    });
});

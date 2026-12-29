import {beforeEach, describe, expect, test, vi} from 'vitest';

import {
    ensurePermissions,
    getPermission,
    getPermissions,
} from '@/services/permissions';
import {FirestoreServiceError} from '@/services/errors';
import type {MockedFirestoreModule, MockedFirebaseInstance} from '@/services/__tests__/types';
import type {PermissionDefinition} from '@/types/firestore';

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

describe('permissions service', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    const permissionId = 'dashboard.view';
    const docRef = {kind: 'doc-ref'};
    const colRef = {kind: 'collection-ref'};
    const timestampToken = Symbol('server-timestamp');

    const permissionData = {
        name: 'View Dashboard',
        description: 'View the operations dashboard.',
        groupId: 'dashboard' as const,
        groupLabel: 'Dashboard',
        createdAt: '18/06/2026',
        updatedAt: '18/06/2026',
    };

    describe('getPermission', () => {
        test('returns permission data when document exists', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockResolvedValue({
                id: permissionId,
                exists: () => true,
                data: () => permissionData,
            });

            const result = await getPermission(permissionId);

            expect(result).toEqual({id: permissionId, ...permissionData});
            expect(firestoreModuleMocks.docMock).toHaveBeenCalledWith(
                firebaseInstanceMocks.dbMock,
                'permissions',
                permissionId
            );
        });

        test('routes dotted ids through doc without splitting', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockResolvedValue({
                id: 'dashboard.view',
                exists: () => true,
                data: () => permissionData,
            });

            await getPermission('dashboard.view');

            expect(firestoreModuleMocks.docMock).toHaveBeenCalledWith(
                firebaseInstanceMocks.dbMock,
                'permissions',
                'dashboard.view'
            );
        });

        test('returns null when document does not exist', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockResolvedValue({
                id: permissionId,
                exists: () => false,
                data: () => undefined,
            });

            const result = await getPermission(permissionId);

            expect(result).toBeNull();
        });

        test('throws FirestoreServiceError on SDK error', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockRejectedValue({
                code: 'firestore/permission-denied',
                message: 'Missing permissions.',
            });

            await expect(getPermission(permissionId)).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('getPermissions', () => {
        test('returns all permissions sorted by id client-side without orderBy', async () => {
            firestoreModuleMocks.collectionMock.mockReturnValue(colRef);
            firestoreModuleMocks.getDocsMock.mockResolvedValue({
                docs: [
                    {id: 'reservations.view', data: () => ({...permissionData, name: 'View Reservations'})},
                    {id: 'dashboard.view', data: () => permissionData},
                    {id: 'activityLogs.view', data: () => ({...permissionData, name: 'View Activity Logs'})},
                ],
            });

            const result = await getPermissions();

            expect(result.map((p) => p.id)).toEqual(['activityLogs.view', 'dashboard.view', 'reservations.view']);
            expect(firestoreModuleMocks.collectionMock).toHaveBeenCalledWith(firebaseInstanceMocks.dbMock, 'permissions');
            expect(firestoreModuleMocks.orderByMock).not.toHaveBeenCalled();
            expect(firestoreModuleMocks.queryMock).not.toHaveBeenCalled();
        });

        test('returns empty array when collection is empty', async () => {
            firestoreModuleMocks.collectionMock.mockReturnValue(colRef);
            firestoreModuleMocks.getDocsMock.mockResolvedValue({docs: []});

            const result = await getPermissions();

            expect(result).toEqual([]);
        });

        test('throws FirestoreServiceError on SDK error', async () => {
            firestoreModuleMocks.collectionMock.mockReturnValue(colRef);
            firestoreModuleMocks.getDocsMock.mockRejectedValue({
                code: 'firestore/unavailable',
                message: 'Service unavailable.',
            });

            await expect(getPermissions()).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('ensurePermissions', () => {
        const catalog: PermissionDefinition[] = [
            {id: 'dashboard.view', name: 'View Dashboard', description: 'View dashboard.', groupId: 'dashboard', groupLabel: 'Dashboard', type: 'capability'},
            {id: 'staff.create', name: 'Create Staff', description: 'Create staff.', groupId: 'staff', groupLabel: 'Staff', type: 'crud'},
        ];

        beforeEach(() => {
            firestoreModuleMocks.getDocsMock.mockResolvedValue({docs: []});
        });

        function permissionSnapshot(exists: boolean): {exists: () => boolean; data: () => unknown} {
            return {exists: () => exists, data: () => ({})};
        }

        test('does not seed when the catalog cannot be read', async () => {
            firestoreModuleMocks.getDocsMock.mockRejectedValue(new Error('offline'));
            await expect(ensurePermissions(catalog)).rejects.toThrow(FirestoreServiceError);
            expect(firestoreModuleMocks.setDocMock).not.toHaveBeenCalled();
        });

        test('creates missing permissions and skips existing without overwriting', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);
            firestoreModuleMocks.getDocMock
                .mockResolvedValueOnce(permissionSnapshot(true))
                .mockResolvedValueOnce(permissionSnapshot(false));
            firestoreModuleMocks.setDocMock.mockResolvedValue(undefined);

            const result = await ensurePermissions(catalog, 'user-1');

            expect(result).toEqual({created: 1});
            expect(firestoreModuleMocks.setDocMock).toHaveBeenCalledTimes(1);
            expect(firestoreModuleMocks.setDocMock).toHaveBeenCalledWith(docRef, {
                id: 'staff.create',
                name: 'Create Staff',
                description: 'Create staff.',
                groupId: 'staff',
                groupLabel: 'Staff',
                type: 'crud',
                createdAt: timestampToken,
                updatedAt: timestampToken,
            });
        });

        test('does not persist createdBy on permission documents', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);
            firestoreModuleMocks.getDocMock.mockResolvedValue(permissionSnapshot(false));
            firestoreModuleMocks.setDocMock.mockResolvedValue(undefined);

            await ensurePermissions(catalog, 'user-1');

            expect(firestoreModuleMocks.setDocMock).toHaveBeenCalledWith(
                expect.anything(),
                expect.not.objectContaining({createdBy: expect.anything()})
            );
        });

        test('creates nothing when all permission docs exist', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocsMock.mockResolvedValue({docs: catalog.map(({id}) => ({id}))});

            const result = await ensurePermissions(catalog);

            expect(firestoreModuleMocks.getDocsMock).toHaveBeenCalledTimes(1);
            expect(firestoreModuleMocks.getDocMock).not.toHaveBeenCalled();

            expect(result).toEqual({created: 0});
            expect(firestoreModuleMocks.setDocMock).not.toHaveBeenCalled();
        });

        test('throws FirestoreServiceError on SDK error', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockRejectedValue({
                code: 'firestore/aborted',
                message: 'Transaction aborted.',
            });

            await expect(ensurePermissions(catalog)).rejects.toThrow(FirestoreServiceError);
        });
    });
});

import {beforeEach, describe, expect, test, vi} from 'vitest';

import {
    createRole,
    deleteRole,
    ensureSystemRoles,
    getCustomRoles,
    getRole,
    getRolesByOrganization,
    getSystemRoles,
    updateRole,
} from '@/services/roles';
import {FirestoreServiceError} from '@/services/errors';
import type {MockedFirestoreModule, MockedFirebaseInstance} from '@/services/__tests__/types';
import type {SystemRoleDefinition} from '@/types/firestore';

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

describe('roles service', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    const roleId = 'venue_owner';
    const orgId = 'org-1';
    const docRef = {kind: 'doc-ref'};
    const colRef = {kind: 'collection-ref'};
    const timestampToken = Symbol('server-timestamp');

    const systemRoleData = {
        name: 'Venue Owner',
        description: 'Full access to their venues and all management features.',
        type: 'system' as const,
        permissions: ['dashboard.view', 'reservations.view'],
        organizationId: null,
        createdAt: '18/06/2026',
        updatedAt: '18/06/2026',
        createdBy: null,
        updatedBy: null,
    };

    describe('getRole', () => {
        test('returns role data when document exists', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockResolvedValue({
                id: roleId,
                exists: () => true,
                data: () => systemRoleData,
            });

            const result = await getRole(roleId);

            expect(result).toEqual({id: roleId, ...systemRoleData});
            expect(firestoreModuleMocks.docMock).toHaveBeenCalledWith(
                firebaseInstanceMocks.dbMock,
                'roles',
                roleId
            );
        });

        test('returns null when document does not exist', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockResolvedValue({
                id: roleId,
                exists: () => false,
                data: () => undefined,
            });

            const result = await getRole(roleId);

            expect(result).toBeNull();
        });

        test('throws FirestoreServiceError on SDK error', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockRejectedValue({
                code: 'firestore/permission-denied',
                message: 'Missing permissions.',
            });

            await expect(getRole(roleId)).rejects.toThrow(FirestoreServiceError);
            await expect(getRole(roleId)).rejects.toMatchObject({
                code: 'firestore/permission-denied',
            });
        });
    });

    describe('getSystemRoles', () => {
        test('queries system roles by null organizationId and maps docs', async () => {
            firestoreModuleMocks.collectionMock.mockReturnValue(colRef);
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({
                docs: [
                    {id: 'venue_owner', data: () => systemRoleData},
                    {id: 'manager', data: () => ({...systemRoleData, name: 'Manager'})},
                ],
            });

            const result = await getSystemRoles();

            expect(result).toHaveLength(2);
            expect(result[0].id).toBe('venue_owner');
            expect(firestoreModuleMocks.collectionMock).toHaveBeenCalledWith(firebaseInstanceMocks.dbMock, 'roles');
            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledTimes(1);
            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledWith('organizationId', '==', null);
            expect(firestoreModuleMocks.queryMock).toHaveBeenCalledTimes(1);
        });

        test('returns empty array when no system roles exist', async () => {
            firestoreModuleMocks.collectionMock.mockReturnValue(colRef);
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({docs: []});

            const result = await getSystemRoles();

            expect(result).toEqual([]);
        });

        test('throws FirestoreServiceError on SDK error', async () => {
            firestoreModuleMocks.collectionMock.mockReturnValue(colRef);
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockRejectedValue({
                code: 'firestore/unavailable',
                message: 'Service unavailable.',
            });

            await expect(getSystemRoles()).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('getCustomRoles', () => {
        test('queries with a single where on organizationId', async () => {
            firestoreModuleMocks.collectionMock.mockReturnValue(colRef);
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({
                docs: [{id: 'custom-1', data: () => ({...systemRoleData, type: 'custom', organizationId: orgId})}],
            });

            const result = await getCustomRoles(orgId);

            expect(result).toHaveLength(1);
            expect(result[0].id).toBe('custom-1');
            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledTimes(1);
            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledWith('organizationId', '==', orgId);
        });

        test('throws FirestoreServiceError on SDK error', async () => {
            firestoreModuleMocks.collectionMock.mockReturnValue(colRef);
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockRejectedValue({
                code: 'firestore/permission-denied',
                message: 'No permission.',
            });

            await expect(getCustomRoles(orgId)).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('getRolesByOrganization', () => {
        test('merges system roles first then custom roles', async () => {
            const systemRoles = [{id: 'manager', data: () => ({...systemRoleData, name: 'Manager'})}];
            const customRoles = [{id: 'custom-1', data: () => ({...systemRoleData, type: 'custom', organizationId: orgId})}];
            const colRef = {kind: 'collection-ref'};

            firestoreModuleMocks.collectionMock.mockReturnValue(colRef);
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock
                .mockResolvedValueOnce({docs: systemRoles})
                .mockResolvedValueOnce({docs: customRoles});

            const result = await getRolesByOrganization(orgId);

            expect(result.map((r) => r.id)).toEqual(['manager', 'custom-1']);
            expect(firestoreModuleMocks.getDocsMock).toHaveBeenCalledTimes(2);
        });

        test('throws FirestoreServiceError when either query fails', async () => {
            firestoreModuleMocks.collectionMock.mockReturnValue(colRef);
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockRejectedValue({
                code: 'firestore/aborted',
                message: 'Transaction aborted.',
            });

            await expect(getRolesByOrganization(orgId)).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('createRole', () => {
        test('creates custom role with auto id, timestamps, and returns id', async () => {
            const autoDocRef = {kind: 'auto-doc-ref', id: 'auto-generated-id'};
            const inputData = {
                name: 'Bouncer',
                description: 'Door security',
                permissions: ['dashboard.view'],
                organizationId: orgId,
                createdBy: 'user-1',
            };

            firestoreModuleMocks.collectionMock.mockReturnValue(colRef);
            firestoreModuleMocks.docMock.mockReturnValue(autoDocRef);
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);
            firestoreModuleMocks.setDocMock.mockResolvedValue(undefined);

            const result = await createRole(inputData);

            expect(result).toBe('auto-generated-id');
            expect(firestoreModuleMocks.collectionMock).toHaveBeenCalledWith(firebaseInstanceMocks.dbMock, 'roles');
            expect(firestoreModuleMocks.docMock).toHaveBeenCalledWith(colRef);
            expect(firestoreModuleMocks.setDocMock).toHaveBeenCalledWith(autoDocRef, {
                ...inputData,
                type: 'custom',
                createdBy: 'user-1',
                createdAt: timestampToken,
                updatedAt: timestampToken,
            });
        });

        test('defaults createdBy to null when not provided', async () => {
            const autoDocRef = {kind: 'auto-doc-ref', id: 'auto-id-2'};

            firestoreModuleMocks.collectionMock.mockReturnValue(colRef);
            firestoreModuleMocks.docMock.mockReturnValue(autoDocRef);
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);
            firestoreModuleMocks.setDocMock.mockResolvedValue(undefined);

            await createRole({
                name: 'Bouncer',
                description: '',
                permissions: ['dashboard.view'],
                organizationId: orgId,
            });

            expect(firestoreModuleMocks.setDocMock).toHaveBeenCalledWith(autoDocRef, expect.objectContaining({
                type: 'custom',
                createdBy: null,
            }));
        });

        test('throws FirestoreServiceError on SDK error', async () => {
            firestoreModuleMocks.collectionMock.mockReturnValue(colRef);
            firestoreModuleMocks.docMock.mockReturnValue({kind: 'auto-doc-ref', id: 'err-id'});
            firestoreModuleMocks.setDocMock.mockRejectedValue({
                code: 'firestore/aborted',
                message: 'Transaction aborted.',
            });

            await expect(
                createRole({name: 'X', description: '', permissions: [], organizationId: orgId})
            ).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('updateRole', () => {
        function roleSnapshot(type: 'system' | 'custom' | 'missing'): {exists: () => boolean; data: () => unknown} {
            if (type === 'missing') {
                return {exists: () => false, data: () => undefined};
            }

            return {exists: () => true, data: () => ({...systemRoleData, type})};
        }

        test('updates with partial data and server timestamp, stripping undefined keys', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockResolvedValue(roleSnapshot('missing'));
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);
            firestoreModuleMocks.updateDocMock.mockResolvedValue(undefined);

            await updateRole(roleId, {description: 'Updated desc'});

            expect(firestoreModuleMocks.updateDocMock).toHaveBeenCalledWith(docRef, {
                description: 'Updated desc',
                updatedAt: timestampToken,
            });
        });

        test('strips undefined explicit fields such as name', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockResolvedValue(roleSnapshot('missing'));
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);
            firestoreModuleMocks.updateDocMock.mockResolvedValue(undefined);

            await updateRole(roleId, {name: undefined, permissions: ['a']});

            expect(firestoreModuleMocks.updateDocMock).toHaveBeenCalledWith(docRef, {
                permissions: ['a'],
                updatedAt: timestampToken,
            });
        });

        test('refuses to rename a system role before any write', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockResolvedValue(roleSnapshot('system'));

            await expect(updateRole(roleId, {name: 'Renamed System Role'})).rejects.toMatchObject({
                code: 'permission-denied',
                message: 'System role names cannot be changed',
            });
            expect(firestoreModuleMocks.updateDocMock).not.toHaveBeenCalled();
        });

        test('allows description and permission updates on a system role (reset path)', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockResolvedValue(roleSnapshot('system'));
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);
            firestoreModuleMocks.updateDocMock.mockResolvedValue(undefined);

            await updateRole(roleId, {permissions: ['dashboard.view'], updatedBy: 'user-1'});

            expect(firestoreModuleMocks.updateDocMock).toHaveBeenCalledWith(docRef, {
                permissions: ['dashboard.view'],
                updatedBy: 'user-1',
                updatedAt: timestampToken,
            });
        });

        test('allows renaming a custom role', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockResolvedValue(roleSnapshot('custom'));
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);
            firestoreModuleMocks.updateDocMock.mockResolvedValue(undefined);

            await updateRole(roleId, {name: 'New Custom Name'});

            expect(firestoreModuleMocks.updateDocMock).toHaveBeenCalledTimes(1);
        });

        test('throws FirestoreServiceError on SDK error', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockResolvedValue(roleSnapshot('missing'));
            firestoreModuleMocks.updateDocMock.mockRejectedValue({
                code: 'firestore/not-found',
                message: 'Document not found.',
            });

            await expect(updateRole(roleId, {description: 'X'})).rejects.toThrow(FirestoreServiceError);
        });

        test('throws FirestoreServiceError when the guard lookup fails', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockRejectedValue({
                code: 'firestore/unavailable',
                message: 'Down.',
            });

            await expect(updateRole(roleId, {description: 'X'})).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('deleteRole', () => {
        function roleSnapshot(type: 'system' | 'custom' | 'missing'): {exists: () => boolean; data: () => unknown} {
            if (type === 'missing') {
                return {exists: () => false, data: () => undefined};
            }

            return {exists: () => true, data: () => ({...systemRoleData, type})};
        }

        test('deletes a custom role document', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockResolvedValue(roleSnapshot('custom'));
            firestoreModuleMocks.deleteDocMock.mockResolvedValue(undefined);

            await deleteRole(roleId);

            expect(firestoreModuleMocks.deleteDocMock).toHaveBeenCalledWith(docRef);
        });

        test('deletes a missing document (idempotent delete)', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockResolvedValue(roleSnapshot('missing'));
            firestoreModuleMocks.deleteDocMock.mockResolvedValue(undefined);

            await deleteRole(roleId);

            expect(firestoreModuleMocks.deleteDocMock).toHaveBeenCalledWith(docRef);
        });

        test('refuses to delete a system role before any write', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockResolvedValue(roleSnapshot('system'));

            await expect(deleteRole(roleId)).rejects.toMatchObject({
                code: 'permission-denied',
                message: 'System roles cannot be deleted',
            });
            expect(firestoreModuleMocks.deleteDocMock).not.toHaveBeenCalled();
        });

        test('throws FirestoreServiceError on SDK error', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockResolvedValue(roleSnapshot('missing'));
            firestoreModuleMocks.deleteDocMock.mockRejectedValue({
                code: 'firestore/permission-denied',
                message: 'No permission.',
            });

            await expect(deleteRole(roleId)).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('ensureSystemRoles', () => {
        const catalog: SystemRoleDefinition[] = [
            {id: 'venue_owner', name: 'Venue Owner', description: 'Full access.', permissions: ['a']},
            {id: 'manager', name: 'Manager', description: 'Manages ops.', permissions: ['b']},
        ];

        function roleSnapshot(exists: boolean): {exists: () => boolean; data: () => unknown} {
            return {exists: () => exists, data: () => ({})};
        }

        test('creates missing roles and skips existing without overwriting', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);
            firestoreModuleMocks.getDocMock
                .mockResolvedValueOnce(roleSnapshot(true))  // venue_owner exists → skip
                .mockResolvedValueOnce(roleSnapshot(false)); // manager missing → create
            firestoreModuleMocks.setDocMock.mockResolvedValue(undefined);

            const result = await ensureSystemRoles(catalog, 'user-1');

            expect(result).toEqual({created: 1});
            expect(firestoreModuleMocks.setDocMock).toHaveBeenCalledTimes(1);
            expect(firestoreModuleMocks.setDocMock).toHaveBeenCalledWith(docRef, {
                id: 'manager',
                name: 'Manager',
                description: 'Manages ops.',
                type: 'system',
                permissions: ['b'],
                organizationId: null,
                createdBy: 'user-1',
                updatedBy: 'user-1',
                createdAt: timestampToken,
                updatedAt: timestampToken,
            });
        });

        test('does not call setDoc when all roles exist (idempotent double-run)', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock
                .mockResolvedValueOnce(roleSnapshot(true))
                .mockResolvedValueOnce(roleSnapshot(true));

            const result = await ensureSystemRoles(catalog);

            expect(result).toEqual({created: 0});
            expect(firestoreModuleMocks.setDocMock).not.toHaveBeenCalled();
            expect(firestoreModuleMocks.getDocMock).toHaveBeenCalledTimes(2);
        });

        test('creates all roles when none exist', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);
            firestoreModuleMocks.getDocMock.mockResolvedValue(roleSnapshot(false));
            firestoreModuleMocks.setDocMock.mockResolvedValue(undefined);

            const result = await ensureSystemRoles(catalog);

            expect(result).toEqual({created: 2});
            expect(firestoreModuleMocks.setDocMock).toHaveBeenCalledTimes(2);
        });

        test('throws FirestoreServiceError on SDK error', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockRejectedValue({
                code: 'firestore/unavailable',
                message: 'Down.',
            });

            await expect(ensureSystemRoles(catalog)).rejects.toThrow(FirestoreServiceError);
        });
    });
});
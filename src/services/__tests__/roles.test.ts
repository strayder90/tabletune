import {beforeEach, describe, expect, test, vi} from 'vitest';

import {
    createRole,
    deleteRole,
    ensureOrgDefaultRoles,
    findDefaultRoleByKind,
    getRole,
    getRolesByOrganization,
    updateRole,
} from '@/services/roles';
import {FirestoreServiceError} from '@/services/errors';
import type {MockedFirestoreModule, MockedFirebaseInstance} from '@/services/__tests__/types';
import type {Role, RoleKind} from '@/types/firestore';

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

    const roleId = 'org-1:manager';
    const orgId = 'org-1';
    const docRef = {kind: 'doc-ref'};
    const colRef = {kind: 'collection-ref'};
    const timestampToken = Symbol('server-timestamp');

    const orgRoleData = {
        name: 'Manager',
        description: 'Manages daily operations for one venue.',
        type: 'custom' as const,
        kind: 'manager' as const,
        permissions: ['dashboard.view', 'reservations.view'],
        organizationId: orgId,
        createdAt: '18/06/2026',
        updatedAt: '18/06/2026',
        createdBy: 'user-1',
        updatedBy: 'user-1',
    };

    describe('getRole', () => {
        test('returns role data when document exists', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockResolvedValue({
                id: roleId,
                exists: () => true,
                data: () => orgRoleData,
            });

            const result = await getRole(roleId);

            expect(result).toEqual({id: roleId, ...orgRoleData});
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

    describe('getRolesByOrganization', () => {
        test('runs ONE org-scoped query and maps docs (single where on organizationId)', async () => {
            firestoreModuleMocks.collectionMock.mockReturnValue(colRef);
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({
                docs: [
                    {id: 'org-1:manager', data: () => orgRoleData},
                    {id: 'custom-1', data: () => ({...orgRoleData, id: 'custom-1', kind: undefined})},
                ],
            });

            const result = await getRolesByOrganization(orgId);

            expect(result).toHaveLength(2);
            expect(result[0].id).toBe('org-1:manager');
            // Exactly one query — there is no separate system/custom split anymore.
            expect(firestoreModuleMocks.getDocsMock).toHaveBeenCalledTimes(1);
            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledTimes(1);
            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledWith('organizationId', '==', orgId);
        });

        test('returns empty array when no org roles exist', async () => {
            firestoreModuleMocks.collectionMock.mockReturnValue(colRef);
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({docs: []});

            const result = await getRolesByOrganization(orgId);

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
        test('updates with partial data and server timestamp, stripping undefined keys', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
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
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);
            firestoreModuleMocks.updateDocMock.mockResolvedValue(undefined);

            await updateRole(roleId, {name: undefined, permissions: ['a']});

            expect(firestoreModuleMocks.updateDocMock).toHaveBeenCalledWith(docRef, {
                permissions: ['a'],
                updatedAt: timestampToken,
            });
        });

        test('writes through for any org role — no client-side system guard (rules enforce org ownership)', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);
            firestoreModuleMocks.updateDocMock.mockResolvedValue(undefined);

            // Renaming any role — including seeded defaults — is a plain update;
            // the service does not special-case id/type/name anymore.
            await updateRole(roleId, {name: 'Renamed Manager', permissions: ['a', 'b'], updatedBy: 'user-1'});

            expect(firestoreModuleMocks.updateDocMock).toHaveBeenCalledTimes(1);
            expect(firestoreModuleMocks.getDocMock).not.toHaveBeenCalled();
        });

        test('throws FirestoreServiceError on SDK error', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.updateDocMock.mockRejectedValue({
                code: 'firestore/not-found',
                message: 'Document not found.',
            });

            await expect(updateRole(roleId, {description: 'X'})).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('deleteRole', () => {
        test('deletes a role document', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.deleteDocMock.mockResolvedValue(undefined);

            await deleteRole(roleId);

            expect(firestoreModuleMocks.deleteDocMock).toHaveBeenCalledWith(docRef);
        });

        test('deletes a missing document (idempotent delete)', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.deleteDocMock.mockResolvedValue(undefined);

            await deleteRole(roleId);

            expect(firestoreModuleMocks.deleteDocMock).toHaveBeenCalledWith(docRef);
        });

        test('writes through for any org role — no client-side system guard (rules gate venue_owner of the owning org)', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.deleteDocMock.mockResolvedValue(undefined);

            await deleteRole(roleId);

            expect(firestoreModuleMocks.deleteDocMock).toHaveBeenCalledTimes(1);
            expect(firestoreModuleMocks.getDocMock).not.toHaveBeenCalled();
        });

        test('throws FirestoreServiceError on SDK error', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.deleteDocMock.mockRejectedValue({
                code: 'firestore/permission-denied',
                message: 'No permission.',
            });

            await expect(deleteRole(roleId)).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('ensureOrgDefaultRoles', () => {
        test('creates the org-scoped Manager/Hostess/Staff docs with independent ids and skips existing', async () => {
            // doc ids: org-1:manager (exists, skip), org-1:hostess (missing, create), org-1:staff (missing, create)
            firestoreModuleMocks.docMock.mockImplementation(
                (_db: unknown, _col: unknown, id: string) => ({kind: 'doc-ref', id})
            );
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);
            firestoreModuleMocks.getDocMock.mockImplementation((ref: {id: string}) => Promise.resolve({
                id: ref.id,
                exists: () => ref.id === 'org-1:manager',
                data: () => ({}),
            }));
            firestoreModuleMocks.setDocMock.mockResolvedValue(undefined);

            const result = await ensureOrgDefaultRoles(orgId, 'user-1');

            expect(result).toEqual({created: 2});
            expect(firestoreModuleMocks.docMock).toHaveBeenCalledWith(firebaseInstanceMocks.dbMock, 'roles', 'org-1:manager');
            expect(firestoreModuleMocks.docMock).toHaveBeenCalledWith(firebaseInstanceMocks.dbMock, 'roles', 'org-1:hostess');
            expect(firestoreModuleMocks.docMock).toHaveBeenCalledWith(firebaseInstanceMocks.dbMock, 'roles', 'org-1:staff');
            expect(firestoreModuleMocks.setDocMock).toHaveBeenCalledTimes(2);
            // Created docs are organization-anchored + type custom (never system/global).
            expect(firestoreModuleMocks.setDocMock).toHaveBeenCalledWith(
                {kind: 'doc-ref', id: 'org-1:hostess'},
                expect.objectContaining({
                    type: 'custom',
                    organizationId: orgId,
                    kind: 'hostess',
                    createdBy: 'user-1',
                    updatedBy: 'user-1',
                })
            );
        });

        test('seeds a different org under DIFFERENT doc ids with the same catalog (independence)', async () => {
            firestoreModuleMocks.docMock.mockImplementation(
                (_db: unknown, _col: unknown, id: string) => ({kind: 'doc-ref', id})
            );
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);
            firestoreModuleMocks.getDocMock.mockResolvedValue({
                exists: () => false,
                data: () => ({}),
            });
            firestoreModuleMocks.setDocMock.mockResolvedValue(undefined);

            await ensureOrgDefaultRoles('org-2', null);

            expect(firestoreModuleMocks.docMock).toHaveBeenCalledWith(firebaseInstanceMocks.dbMock, 'roles', 'org-2:manager');
            expect(firestoreModuleMocks.docMock).not.toHaveBeenCalledWith(firebaseInstanceMocks.dbMock, 'roles', 'org-1:manager');
        });

        test('does nothing when all three defaults already exist (idempotent double-run)', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockResolvedValue({
                exists: () => true,
                data: () => ({}),
            });

            const result = await ensureOrgDefaultRoles(orgId);

            expect(result).toEqual({created: 0});
            expect(firestoreModuleMocks.setDocMock).not.toHaveBeenCalled();
            expect(firestoreModuleMocks.getDocMock).toHaveBeenCalledTimes(3);
        });

        test('throws FirestoreServiceError on SDK error', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockRejectedValue({
                code: 'firestore/unavailable',
                message: 'Down.',
            });

            await expect(ensureOrgDefaultRoles(orgId)).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('findDefaultRoleByKind', () => {
        function role(id: string, kind?: RoleKind): Role {
            return {
                id,
                name: id,
                description: '',
                type: 'custom',
                kind,
                permissions: [],
                organizationId: orgId,
                createdAt: '',
                updatedAt: '',
                createdBy: '',
                updatedBy: '',
            };
        }

        test('returns the org role matching the seeded kind', () => {
            const roles = [role('org-1:hostess', 'hostess'), role('org-1:manager', 'manager')];

            expect(findDefaultRoleByKind(roles, 'manager')?.id).toBe('org-1:manager');
            expect(findDefaultRoleByKind(roles, 'hostess')?.id).toBe('org-1:hostess');
        });

        test('returns null when the org renamed/deleted its copy of the default', () => {
            const roles = [role('custom-1', undefined), role('org-1:staff', 'staff')];

            expect(findDefaultRoleByKind(roles, 'manager')).toBeNull();
        });

        test('returns null when the role list is not loaded yet', () => {
            expect(findDefaultRoleByKind(undefined, 'manager')).toBeNull();
        });

        test('returns null for an empty role list', () => {
            expect(findDefaultRoleByKind([], 'staff')).toBeNull();
        });
    });
});
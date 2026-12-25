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
import {DEFAULT_ROLE_MASK_BY_KIND} from '@/modules/permissions/constants/roleCatalog';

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

describe('roles service', () => {
    beforeEach(() => {
        // resetAllMocks (not clearAllMocks): a rejected mock from one test must
        // never leak into a later test (e.g. updateDoc rejection from the SDK
        // error test would otherwise poison the seeding tests' legacy-upgrade
        // path, which also calls updateDoc).
        vi.resetAllMocks();
    });

    const roleId = 'org-1:manager';
    const orgId = 'org-1';
    const docRef = {kind: 'doc-ref'};
    const colRef = {kind: 'collection-ref'};
    const timestampToken = Symbol('server-timestamp');

    const orgRoleData = {
        name: 'Manager',
        description: 'Manages daily operations for one venue.',
        kind: 'manager' as const,
        permissions: {reservations: 7, staff: 1},
        capabilities: {'dashboard.view': true},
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

            // No scheduler permission stored yet: it follows `reservations`.
            expect(result).toEqual({id: roleId, ...orgRoleData, permissions: {...orgRoleData.permissions, schedule: 7}});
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

        test('defaults missing permissions/capabilities on legacy docs', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockResolvedValue({
                id: roleId,
                exists: () => true,
                data: () => {
                    const {permissions, capabilities, ...legacy} = orgRoleData;
                    return legacy;
                },
            });

            const result = await getRole(roleId);

            // The legacy doc (no permissions/capabilities maps) is normalized so
            // downstream consumers (RoleCard stats, edit prefill) never crash.
            expect(result).toMatchObject({
                id: roleId,
                name: 'Manager',
                description: 'Manages daily operations for one venue.',
                kind: 'manager',
                organizationId: orgId,
                permissions: {},
                capabilities: {},
            });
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

        test.each([
            ['takes the reservations permission when the role has no scheduler permission yet', {reservations: 7}, 7],
            ['keeps a stored scheduler permission, also when it is 0', {reservations: 7, schedule: 0}, 0],
        ])('%s', async (_name, permissions, expected) => {
            firestoreModuleMocks.collectionMock.mockReturnValue(colRef);
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({
                docs: [{id: 'role', data: () => ({...orgRoleData, permissions})}],
            });

            const [role] = await getRolesByOrganization(orgId);

            expect(role.permissions.schedule).toBe(expected);
        });

        test('normalizes legacy docs missing permissions/capabilities maps', async () => {
            firestoreModuleMocks.collectionMock.mockReturnValue(colRef);
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({
                docs: [
                    {
                        id: 'legacy-role',
                        data: () => {
                            const {permissions, capabilities, ...legacy} = orgRoleData;
                            return {...legacy, id: 'legacy-role', kind: undefined};
                        },
                    },
                ],
            });

            const result = await getRolesByOrganization(orgId);

            expect(result).toHaveLength(1);
            expect(result[0]).toMatchObject({
                id: 'legacy-role',
                permissions: {},
                capabilities: {},
            });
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

    test('creates a custom role with timestamps', async () => {
        firestoreModuleMocks.collectionMock.mockReturnValue(colRef);
        firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);
        firestoreModuleMocks.addDocMock.mockResolvedValue({id: 'custom-1'});
        const data = {name: 'Bouncer', description: '', permissions: {events: 1}, capabilities: {}, organizationId: orgId, createdBy: 'owner'};

        await expect(createRole(data)).resolves.toBe('custom-1');
        expect(firestoreModuleMocks.addDocMock).toHaveBeenCalledWith(colRef, {
            ...data, updatedBy: 'owner', createdAt: timestampToken, updatedAt: timestampToken,
        });
    });

    describe('deleteRole', () => {
        test('deletes a role that nobody has', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocsMock.mockResolvedValue({size: 0});

            await deleteRole('custom-1', orgId);

            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledWith('organizationId', '==', orgId);
            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledWith('roleId', '==', 'custom-1');
            expect(firestoreModuleMocks.deleteDocMock).toHaveBeenCalledWith(docRef);
        });

        test('refuses while somebody still has it, because they would lose all access', async () => {
            firestoreModuleMocks.getDocsMock.mockResolvedValue({size: 1});

            await expect(deleteRole('custom-1', orgId)).rejects.toMatchObject({
                code: 'role-in-use',
                message: '1 person has this role. Give them another role on the Users page first.',
            });
            expect(firestoreModuleMocks.deleteDocMock).not.toHaveBeenCalled();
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

        test('strips undefined explicit fields and writes through mask maps', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);
            firestoreModuleMocks.updateDocMock.mockResolvedValue(undefined);

            await updateRole(roleId, {name: undefined, permissions: {reservations: 15}, capabilities: {'roles.manage': true}});

            expect(firestoreModuleMocks.updateDocMock).toHaveBeenCalledWith(docRef, {
                permissions: {reservations: 15},
                capabilities: {'roles.manage': true},
                updatedAt: timestampToken,
            });
        });

        test('writes through for any org role — no client-side system guard (rules enforce org ownership)', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);
            firestoreModuleMocks.updateDocMock.mockResolvedValue(undefined);

            await updateRole(roleId, {
                name: 'Renamed Manager',
                permissions: {reservations: 15},
                capabilities: {'roles.manage': true},
                updatedBy: 'user-1',
            });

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

    describe('ensureOrgDefaultRoles', () => {
        test('creates the org-scoped Manager/Hostess/Staff docs with bitmask defaults and skips existing', async () => {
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
            // Created docs are organization-anchored, bitmask-shaped, kind-marked,
            // and seeded with the canonical per-kind masks (no `type` field).
            expect(firestoreModuleMocks.setDocMock).toHaveBeenCalledWith(
                {kind: 'doc-ref', id: 'org-1:hostess'},
                expect.objectContaining({
                    organizationId: orgId,
                    kind: 'hostess',
                    permissions: DEFAULT_ROLE_MASK_BY_KIND.hostess.permissions,
                    capabilities: DEFAULT_ROLE_MASK_BY_KIND.hostess.capabilities,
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

        test('upgrades a legacy string[] role doc in place to the bitmask shape', async () => {
            firestoreModuleMocks.docMock.mockImplementation(
                (_db: unknown, _col: unknown, id: string) => ({kind: 'doc-ref', id})
            );
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);
            // Legacy docs: `permissions` is a string[] and there is no `capabilities`.
            firestoreModuleMocks.getDocMock.mockResolvedValue({
                id: 'org-1:manager',
                exists: () => true,
                data: () => ({
                    name: 'Manager',
                    permissions: ['dashboard.view', 'reservations.view'],
                }),
            });
            firestoreModuleMocks.updateDocMock.mockResolvedValue(undefined);

            const result = await ensureOrgDefaultRoles(orgId);

            expect(result).toEqual({created: 0});
            expect(firestoreModuleMocks.updateDocMock).toHaveBeenCalledWith(
                {kind: 'doc-ref', id: 'org-1:manager'},
                {
                    permissions: DEFAULT_ROLE_MASK_BY_KIND.manager.permissions,
                    capabilities: DEFAULT_ROLE_MASK_BY_KIND.manager.capabilities,
                    updatedAt: timestampToken,
                }
            );
        });

        test('leaves a canonical-shape existing doc untouched (no overwrite, no upgrade)', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockResolvedValue({
                exists: () => true,
                data: () => ({
                    permissions: {reservations: 7},
                    // Complete capability map — a canonical doc must stay read-only
                    // (a doc missing any key is additively completed below).
                    capabilities: {
                        'dashboard.view': true,
                        'activityLogs.view': true,
                        'floorPreview.view': true,
                        'analytics.view': true,
                        'roles.manage': true,
                    },
                }),
            });

            const result = await ensureOrgDefaultRoles(orgId);

            expect(result).toEqual({created: 0});
            expect(firestoreModuleMocks.setDocMock).not.toHaveBeenCalled();
            expect(firestoreModuleMocks.updateDocMock).not.toHaveBeenCalled();
        });

        test('backfills ONLY the missing capability keys, with the kind defaults, in one write per doc', async () => {
            // GIVEN three canonical docs written before `floorPreview.view` and
            // `analytics.view`, with an admin-disabled activity feed (false must survive)
            firestoreModuleMocks.docMock.mockImplementation(
                (_db: unknown, _col: unknown, id: string) => ({kind: 'doc-ref', id})
            );
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);
            firestoreModuleMocks.getDocMock.mockImplementation((ref: {id: string}) => Promise.resolve({
                id: ref.id,
                exists: () => true,
                data: () => ({
                    permissions: {reservations: 7},
                    capabilities: {
                        'dashboard.view': true,
                        'activityLogs.view': false,
                    },
                }),
            }));
            firestoreModuleMocks.updateDocMock.mockResolvedValue(undefined);

            // WHEN the seeding pass runs
            const result = await ensureOrgDefaultRoles(orgId);

            // THEN it resolves with no creations and one update per kind
            expect(result).toEqual({created: 0});
            expect(firestoreModuleMocks.updateDocMock).toHaveBeenCalledTimes(3);

            // Manager gets its kind default `roles.manage: true`; explicit
            // `activityLogs.view: false` is untouched.
            expect(firestoreModuleMocks.updateDocMock).toHaveBeenCalledWith(
                {kind: 'doc-ref', id: 'org-1:manager'},
                {
                    capabilities: {
                        'dashboard.view': true,
                        'activityLogs.view': false,
                        'floorPreview.view': true,
                        'analytics.view': true,
                        'roles.manage': true,
                    },
                    updatedAt: timestampToken,
                }
            );
            expect(firestoreModuleMocks.updateDocMock).toHaveBeenCalledWith(
                {kind: 'doc-ref', id: 'org-1:hostess'},
                {
                    capabilities: {
                        'dashboard.view': true,
                        'activityLogs.view': false,
                        'floorPreview.view': true,
                        'analytics.view': false,
                        'roles.manage': false,
                    },
                    updatedAt: timestampToken,
                }
            );
            expect(firestoreModuleMocks.updateDocMock).toHaveBeenCalledWith(
                {kind: 'doc-ref', id: 'org-1:staff'},
                {
                    capabilities: {
                        'dashboard.view': true,
                        'activityLogs.view': false,
                        'floorPreview.view': true,
                        'analytics.view': false,
                        'roles.manage': false,
                    },
                    updatedAt: timestampToken,
                }
            );
            expect(firestoreModuleMocks.setDocMock).not.toHaveBeenCalled();
        });

        test('never flips an explicit false — a complete map is a read-only no-op', async () => {
            // GIVEN an admin deliberately turned the preview OFF and every key exists
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockResolvedValue({
                exists: () => true,
                data: () => ({
                    permissions: {reservations: 7},
                    capabilities: {
                        'dashboard.view': true,
                        'activityLogs.view': true,
                        'floorPreview.view': false,
                        'analytics.view': false,
                        'roles.manage': false,
                    },
                }),
            });

            // WHEN the seeding pass runs
            const result = await ensureOrgDefaultRoles(orgId);

            // THEN no write happens and the explicit `false` is not resurrected
            expect(result).toEqual({created: 0});
            expect(firestoreModuleMocks.updateDocMock).not.toHaveBeenCalled();
        });

        test('does not write when every capability key is already present', async () => {
            // GIVEN a complete map (all six keys, any values)
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockResolvedValue({
                exists: () => true,
                data: () => ({
                    permissions: {},
                    capabilities: {
                        'dashboard.view': false,
                        'activityLogs.view': false,
                        'floorPreview.view': false,
                        'analytics.view': false,
                        'roles.manage': false,
                    },
                }),
            });

            // WHEN the seeding pass runs
            await ensureOrgDefaultRoles(orgId);

            // THEN the function stays read-only for canonical docs
            expect(firestoreModuleMocks.updateDocMock).not.toHaveBeenCalled();
        });

        test('is idempotent across runs — the second pass writes nothing', async () => {
            // GIVEN a stateful store seeded with a pre-`floorPreview.view` map
            const preExistingDoc = {
                permissions: {reservations: 7},
                capabilities: {
                    'dashboard.view': true,
                    'activityLogs.view': true,
                    'roles.manage': true,
                },
            };
            const stored = new Map<string, Record<string, unknown>>([
                ['org-1:manager', structuredClone(preExistingDoc)],
                ['org-1:hostess', structuredClone(preExistingDoc)],
                ['org-1:staff', structuredClone(preExistingDoc)],
            ]);

            firestoreModuleMocks.docMock.mockImplementation(
                (_db: unknown, _col: unknown, id: string) => ({kind: 'doc-ref', id})
            );
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);
            firestoreModuleMocks.getDocMock.mockImplementation((ref: {id: string}) => Promise.resolve({
                id: ref.id,
                exists: () => true,
                data: () => stored.get(ref.id) ?? {},
            }));
            // The mock APPLIES the payload so the next read observes it.
            firestoreModuleMocks.updateDocMock.mockImplementation(
                (ref: {id: string}, payload: Record<string, unknown>) => {
                    stored.set(ref.id, {...stored.get(ref.id), ...payload});

                    return Promise.resolve(undefined);
                }
            );

            // WHEN the seeding pass runs twice
            await ensureOrgDefaultRoles(orgId);
            await ensureOrgDefaultRoles(orgId);

            // THEN only the first pass wrote — one update per doc, no re-write
            expect(firestoreModuleMocks.updateDocMock).toHaveBeenCalledTimes(3);
            expect(firestoreModuleMocks.updateDocMock).toHaveBeenCalledWith(
                {kind: 'doc-ref', id: 'org-1:staff'},
                expect.objectContaining({
                    capabilities: expect.objectContaining({
                        'floorPreview.view': true,
                        'analytics.view': false,
                    }),
                })
            );
        });

        test('upgrades a doc with null capabilities instead of throwing (seed must settle)', async () => {
            // GIVEN docs whose capabilities field is null (other client wrote it),
            // which used to throw a TypeError out of the loop and abort seeding
            firestoreModuleMocks.docMock.mockImplementation(
                (_db: unknown, _col: unknown, id: string) => ({kind: 'doc-ref', id})
            );
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);
            firestoreModuleMocks.getDocMock.mockResolvedValue({
                exists: () => true,
                data: () => ({
                    permissions: {reservations: 7},
                    capabilities: null,
                }),
            });
            firestoreModuleMocks.updateDocMock.mockResolvedValue(undefined);

            // WHEN the seeding pass runs
            const result = await ensureOrgDefaultRoles(orgId);

            // THEN it resolves and performs exactly ONE canonical upgrade per doc
            expect(result).toEqual({created: 0});
            expect(firestoreModuleMocks.updateDocMock).toHaveBeenCalledTimes(3);
            expect(firestoreModuleMocks.updateDocMock).toHaveBeenCalledWith(
                {kind: 'doc-ref', id: 'org-1:manager'},
                {
                    permissions: DEFAULT_ROLE_MASK_BY_KIND.manager.permissions,
                    capabilities: DEFAULT_ROLE_MASK_BY_KIND.manager.capabilities,
                    updatedAt: timestampToken,
                }
            );
        });

        test('preserves unknown/legacy capability keys while adding the new one', async () => {
            // GIVEN a doc carrying a stale key from an older build
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);
            firestoreModuleMocks.getDocMock.mockResolvedValue({
                exists: () => true,
                data: () => ({
                    permissions: {reservations: 7},
                    capabilities: {
                        'dashboard.view': true,
                        'activityLogs.view': true,
                        'roles.manage': false,
                        'legacy.feature': true,
                    },
                }),
            });
            firestoreModuleMocks.updateDocMock.mockResolvedValue(undefined);

            // WHEN the seeding pass backfills
            await ensureOrgDefaultRoles(orgId);

            // THEN the stale key survives and only the absent key is added
            expect(firestoreModuleMocks.updateDocMock).toHaveBeenCalledTimes(3);
            expect(firestoreModuleMocks.updateDocMock).toHaveBeenCalledWith(
                docRef,
                {
                    capabilities: {
                        'dashboard.view': true,
                        'activityLogs.view': true,
                        'roles.manage': false,
                        'legacy.feature': true,
                        'floorPreview.view': true,
                        'analytics.view': true,
                    },
                    updatedAt: timestampToken,
                }
            );
        });

        test('emits exactly one updateDoc per existing doc', async () => {
            // GIVEN all three docs exist with a map missing one key
            firestoreModuleMocks.docMock.mockImplementation(
                (_db: unknown, _col: unknown, id: string) => ({kind: 'doc-ref', id})
            );
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);
            firestoreModuleMocks.getDocMock.mockImplementation(() => Promise.resolve({
                exists: () => true,
                data: () => ({
                    permissions: {},
                    capabilities: {
                        'dashboard.view': true,
                        'activityLogs.view': true,
                        'roles.manage': false,
                    },
                }),
            }));
            firestoreModuleMocks.updateDocMock.mockResolvedValue(undefined);

            // WHEN the seeding pass runs
            await ensureOrgDefaultRoles(orgId);

            // THEN each doc is written once (no per-key write, no double write)
            expect(firestoreModuleMocks.updateDocMock).toHaveBeenCalledTimes(3);
            expect(firestoreModuleMocks.getDocMock).toHaveBeenCalledTimes(3);
            expect(firestoreModuleMocks.setDocMock).not.toHaveBeenCalled();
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
                kind,
                permissions: {reservations: 7},
                capabilities: {'dashboard.view': true},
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
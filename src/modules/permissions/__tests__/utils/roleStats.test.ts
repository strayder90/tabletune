import {describe, expect, test} from 'vitest';

import {
    countRoleActions,
    countRoleAssignments,
    deriveGroupSelectionStats,
    deriveRoleStats,
    filterPermissionsBySearch,
    filterRolesBySearch,
} from '@/modules/permissions/utils/roleStats';
import type {AppUser, Permission, Role} from '@/types/firestore';
import type {CapRowDef, CrudRowDef} from '@/modules/permissions/types';
import {CRUD_ACTION_BITS, PermissionAction} from '@/utils/permission';

const defaultRole: Role = {
    id: 'org-1:manager',
    name: 'Manager',
    description: 'Org default manager',
    kind: 'manager',
    permissions: {reservations: 7, staff: 1},
    capabilities: {'dashboard.view': true, 'roles.manage': false},
    organizationId: 'org-1',
    createdAt: '',
    updatedAt: '',
    createdBy: '',
    updatedBy: '',
};

const customRole: Role = {
    id: 'door_host',
    name: 'Door Host',
    description: 'Custom door host',
    permissions: {events: 1},
    capabilities: {},
    organizationId: 'org-1',
    createdAt: '',
    updatedAt: '',
    createdBy: '',
    updatedBy: '',
};

function makeUser(id: string, role: string, roleId?: string): AppUser {
    return {
        id,
        firstName: 'User',
        lastName: id,
        email: `${id}@test.com`,
        organizationId: 'org-1',
        role: role as AppUser['role'],
        roleId,
        isActive: true,
        venueIds: [],
        createdAt: '',
        updatedAt: '',
        createdBy: null,
        updatedBy: null,
    };
}

const users: AppUser[] = [
    makeUser('u1', 'manager', 'org-1:manager'),
    makeUser('u2', 'hostess', 'org-1:hostess'),
    makeUser('u3', 'staff', 'door_host'),
    makeUser('u4', 'manager'), // role enum alone — NOT assigned to the org role doc
];

const permissions: Permission[] = [
    {id: 'staff', name: 'Staff', description: 'Manage staff', groupId: 'staff', groupLabel: 'Staff', type: 'crud', resource: 'staff', actions: [1, 2, 4, 8], createdAt: '', updatedAt: ''},
    {id: 'dashboard.view', name: 'View Dashboard', description: 'See the dashboard', groupId: 'dashboard', groupLabel: 'Dashboard', type: 'capability', capability: 'dashboard.view', createdAt: '', updatedAt: ''},
];

const crudRows: CrudRowDef[] = [
    {key: 'staff', name: 'Staff', description: 'Manage staff'},
    {key: 'events', name: 'Events', description: 'Manage events'},
];

const capRows: CapRowDef[] = [
    {key: 'dashboard.view', name: 'View Dashboard', description: 'See the dashboard'},
    {key: 'roles.manage', name: 'Manage Roles', description: 'Edit roles'},
];

describe('roleStats', () => {
    describe('countRoleAssignments', () => {
        test('counts users assigned via the org-scoped roleId field', () => {
            expect(countRoleAssignments(users, defaultRole)).toBe(1);
            expect(countRoleAssignments(users, customRole)).toBe(1);
        });

        test('never counts the coarse role enum alone — assignment is roleId-only', () => {
            const enumOnly = [makeUser('u9', 'manager')];
            expect(countRoleAssignments(enumOnly, defaultRole)).toBe(0);
        });

        test('returns 0 when no user is assigned', () => {
            const unused: Role = {...defaultRole, id: 'org-1:bouncer'};
            expect(countRoleAssignments(users, unused)).toBe(0);
        });

        test('never counts super_admin users against any role', () => {
            const admins = [makeUser('sa-1', 'super_admin')];

            expect(countRoleAssignments(admins, defaultRole)).toBe(0);
            expect(countRoleAssignments(admins, customRole)).toBe(0);
        });
    });

    describe('countRoleActions', () => {
        test('sums the popcount of every CRUD mask plus enabled capabilities', () => {
            // reservations=7 (3) + staff=1 (1) = 4 CRUD actions, 1 capability.
            expect(countRoleActions(defaultRole)).toBe(5);
            // events=1 (1), no capabilities.
            expect(countRoleActions(customRole)).toBe(1);
        });

        test('returns 0 for a role with no permissions or capabilities', () => {
            const empty: Role = {...defaultRole, permissions: {}, capabilities: {}};
            expect(countRoleActions(empty)).toBe(0);
        });

        test('does not crash when capabilities is missing (legacy doc shape)', () => {
            const legacy: Role = {...defaultRole, capabilities: undefined as unknown as Role['capabilities']};
            expect(countRoleActions(legacy)).toBe(4); // reservations=7 (3) + staff=1 (1), no capabilities
        });

        test('does not crash when permissions is missing (legacy doc shape)', () => {
            const legacy: Role = {...defaultRole, permissions: undefined as unknown as Role['permissions']};
            expect(countRoleActions(legacy)).toBe(1); // dashboard.view capability only
        });

        test('does not crash when both maps are missing', () => {
            const legacy: Role = {
                ...defaultRole,
                permissions: undefined as unknown as Role['permissions'],
                capabilities: undefined as unknown as Role['capabilities'],
            };
            expect(countRoleActions(legacy)).toBe(0);
        });
    });

    describe('deriveGroupSelectionStats', () => {
        test('reports none selected with allChecked and partial false', () => {
            expect(deriveGroupSelectionStats({}, {}, crudRows, capRows)).toEqual({
                selectedCount: 0,
                totalCount: 10, // 2 CRUD rows × 4 actions + 2 capability flags
                allChecked: false,
                partial: false,
            });
        });

        test('reports partial selection from masks and capabilities', () => {
            // staff mask 7 → 3 actions; dashboard.view enabled → 1.
            expect(
                deriveGroupSelectionStats(
                    {staff: 7},
                    {'dashboard.view': true},
                    crudRows,
                    capRows
                )
            ).toEqual({
                selectedCount: 4,
                totalCount: 10,
                allChecked: false,
                partial: true,
            });
        });

        test('reports all selected only when every CRUD mask is ALL and every cap is true', () => {
            expect(
                deriveGroupSelectionStats(
                    {staff: 15, events: 15},
                    {'dashboard.view': true, 'roles.manage': true},
                    crudRows,
                    capRows
                )
            ).toEqual({
                selectedCount: 10,
                totalCount: 10,
                allChecked: true,
                partial: false,
            });
        });

        test('allChecked stays false when a capability is off even if masks are ALL', () => {
            expect(
                deriveGroupSelectionStats(
                    {staff: 15, events: 15},
                    {'dashboard.view': true, 'roles.manage': false},
                    crudRows,
                    capRows
                )
            ).toEqual({
                selectedCount: 9,
                totalCount: 10,
                allChecked: false,
                partial: true,
            });
        });

        test('returns zeroed stats for empty rows', () => {
            expect(deriveGroupSelectionStats({stations: 15}, {'dashboard.view': true}, [], [])).toEqual({
                selectedCount: 0,
                totalCount: 0,
                allChecked: false,
                partial: false,
            });
        });

        test('counts only visible CRUD actions for a restricted Venue group', () => {
            const venueCrudRows: CrudRowDef[] = [
                {key: 'venues', name: 'Venues', description: 'Manage venues'},
            ];
            const venueCapRows: CapRowDef[] = [
                {key: 'dashboard.view', name: 'View Dashboard', description: 'See dashboard'},
            ];
            const readOnly = [PermissionAction.READ];

            expect(
                deriveGroupSelectionStats({venues: 15}, {'dashboard.view': false}, venueCrudRows, venueCapRows, readOnly)
            ).toEqual({selectedCount: 1, totalCount: 2, allChecked: false, partial: true});

            expect(
                deriveGroupSelectionStats({venues: 5}, {'dashboard.view': true}, venueCrudRows, venueCapRows, readOnly)
            ).toEqual({selectedCount: 2, totalCount: 2, allChecked: true, partial: false});

            expect(
                deriveGroupSelectionStats({venues: 4}, {'dashboard.view': false}, venueCrudRows, venueCapRows, readOnly)
            ).toEqual({selectedCount: 0, totalCount: 2, allChecked: false, partial: false});
        });

        test('explicit CRUD_ACTION_BITS visibleActions equals the default 4-arg result', () => {
            const args = [{staff: 7}, {'dashboard.view': true}, crudRows, capRows] as const;
            expect(deriveGroupSelectionStats(...args, CRUD_ACTION_BITS)).toEqual(
                deriveGroupSelectionStats(...args)
            );
        });
    });

    describe('deriveRoleStats', () => {
        test('derives totals and per-role assignment counts', () => {
            const stats = deriveRoleStats([defaultRole, customRole], permissions, users);

            expect(stats.totalRoles).toBe(2);
            expect(stats.defaultRoles).toBe(1);
            expect(stats.customRoles).toBe(1);
            expect(stats.totalPermissions).toBe(2);
            expect(stats.usersPerRole).toEqual({'org-1:manager': 1, door_host: 1});
        });

        test('classifies roles without a kind as custom', () => {
            const stats = deriveRoleStats([customRole], [], []);

            expect(stats.defaultRoles).toBe(0);
            expect(stats.customRoles).toBe(1);
        });

        test('handles empty inputs', () => {
            const stats = deriveRoleStats([], [], []);

            expect(stats).toEqual({
                totalRoles: 0,
                defaultRoles: 0,
                customRoles: 0,
                totalPermissions: 0,
                usersPerRole: {},
            });
        });
    });

    describe('filterRolesBySearch', () => {
        const roles = [defaultRole, customRole];

        test('returns all roles for an empty query', () => {
            expect(filterRolesBySearch(roles, '  ')).toEqual(roles);
        });

        test('matches name case-insensitively', () => {
            expect(filterRolesBySearch(roles, 'MANAGER')).toEqual([defaultRole]);
        });

        test('matches description text', () => {
            expect(filterRolesBySearch(roles, 'door')).toEqual([customRole]);
        });

        test('returns an empty array when nothing matches', () => {
            expect(filterRolesBySearch(roles, 'zzz')).toEqual([]);
        });
    });

    describe('filterPermissionsBySearch', () => {
        test('returns everything for an empty query', () => {
            expect(filterPermissionsBySearch(permissions, '')).toEqual(permissions);
        });

        test('matches name case-insensitively', () => {
            expect(filterPermissionsBySearch(permissions, 'STAFF')).toEqual([permissions[0]]);
        });

        test('matches description text', () => {
            expect(filterPermissionsBySearch(permissions, 'dashboard')).toEqual([permissions[1]]);
        });

        test('returns an empty array when nothing matches', () => {
            expect(filterPermissionsBySearch(permissions, 'zzz')).toEqual([]);
        });
    });
});
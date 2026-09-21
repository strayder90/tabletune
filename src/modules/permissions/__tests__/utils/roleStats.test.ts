import {describe, expect, test} from 'vitest';

import {
    countRoleAssignments,
    deriveGroupSelectionStats,
    deriveRoleStats,
    filterPermissionsBySearch,
    filterRolesBySearch,
} from '@/modules/permissions/utils/roleStats';
import type {AppUser, Permission, Role} from '@/types/firestore';

const defaultRole: Role = {
    id: 'org-1:manager',
    name: 'Manager',
    description: 'Org default manager',
    type: 'custom',
    kind: 'manager',
    permissions: ['a', 'b'],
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
    type: 'custom',
    permissions: ['a'],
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
    {id: 'staff.view', name: 'View Staff', description: 'See staff', groupId: 'staff', groupLabel: 'Staff', createdAt: '', updatedAt: ''},
    {id: 'staff.update', name: 'Update Staff', description: 'Edit staff', groupId: 'staff', groupLabel: 'Staff', createdAt: '', updatedAt: ''},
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

        test('counts a user with a roleId in their own org against that role only', () => {
            const dual = [makeUser('u1', 'hostess', 'org-1:manager')];

            expect(countRoleAssignments(dual, customRole)).toBe(0);
            expect(countRoleAssignments(dual, defaultRole)).toBe(1);
        });
    });

    describe('deriveGroupSelectionStats', () => {
        test('reports none selected with allChecked and partial false', () => {
            expect(deriveGroupSelectionStats([], permissions)).toEqual({
                selectedCount: 0,
                totalCount: 2,
                allChecked: false,
                partial: false,
            });
        });

        test('reports partial selection', () => {
            expect(deriveGroupSelectionStats(['staff.view'], permissions)).toEqual({
                selectedCount: 1,
                totalCount: 2,
                allChecked: false,
                partial: true,
            });
        });

        test('reports all selected', () => {
            expect(deriveGroupSelectionStats(['staff.view', 'staff.update'], permissions)).toEqual({
                selectedCount: 2,
                totalCount: 2,
                allChecked: true,
                partial: false,
            });
        });

        test('counts only ids belonging to the group', () => {
            expect(deriveGroupSelectionStats(['staff.view', 'unrelated.one', 'unrelated.two'], permissions)).toEqual({
                selectedCount: 1,
                totalCount: 2,
                allChecked: false,
                partial: true,
            });
        });

        test('returns zeroed stats for an empty permissions array', () => {
            expect(deriveGroupSelectionStats([], [])).toEqual({
                selectedCount: 0,
                totalCount: 0,
                allChecked: false,
                partial: false,
            });
        });

        test('never reports allChecked when the group is empty even with checked ids', () => {
            expect(deriveGroupSelectionStats(['staff.view'], [])).toEqual({
                selectedCount: 0,
                totalCount: 0,
                allChecked: false,
                partial: false,
            });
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
            expect(filterPermissionsBySearch(permissions, 'VIEW STAFF')).toEqual([permissions[0]]);
        });

        test('matches description text', () => {
            expect(filterPermissionsBySearch(permissions, 'edit')).toEqual([permissions[1]]);
        });

        test('returns an empty array when nothing matches', () => {
            expect(filterPermissionsBySearch(permissions, 'zzz')).toEqual([]);
        });
    });
});
import {describe, expect, test} from 'vitest';

import {
    countRoleAssignments,
    deriveGroupSelectionStats,
    deriveRoleStats,
    filterPermissionsBySearch,
    filterRolesBySearch,
} from '@/modules/permissions/utils/roleStats';
import type {AppUser, Permission, Role} from '@/types/firestore';

const systemRole: Role = {
    id: 'manager',
    name: 'Manager',
    description: 'System manager',
    type: 'system',
    permissions: ['a', 'b'],
    organizationId: null,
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
    makeUser('u1', 'manager'),
    makeUser('u2', 'hostess'),
    makeUser('u3', 'staff', 'door_host'),
    makeUser('u4', 'manager'),
];

const permissions: Permission[] = [
    {id: 'staff.view', name: 'View Staff', description: 'See staff', groupId: 'staff', groupLabel: 'Staff', createdAt: '', updatedAt: ''},
    {id: 'staff.update', name: 'Update Staff', description: 'Edit staff', groupId: 'staff', groupLabel: 'Staff', createdAt: '', updatedAt: ''},
];

describe('roleStats', () => {
    describe('countRoleAssignments', () => {
        test('counts system roles via the legacy role field', () => {
            expect(countRoleAssignments(users, systemRole)).toBe(2);
        });

        test('counts custom roles via the additive roleId field', () => {
            expect(countRoleAssignments(users, customRole)).toBe(1);
        });

        test('returns 0 when no user is assigned', () => {
            const unused: Role = {...systemRole, id: 'bouncer'};
            expect(countRoleAssignments(users, unused)).toBe(0);
        });

        test('never counts super_admin users against any role', () => {
            const admins = [makeUser('sa-1', 'super_admin')];

            expect(countRoleAssignments(admins, systemRole)).toBe(0);
            expect(countRoleAssignments(admins, customRole)).toBe(0);
        });

        test('counts a dual-assigned user once per role (system via role, custom via roleId)', () => {
            const dual = [makeUser('u1', 'staff', 'door_host')];
            const staffSystemRole: Role = {...systemRole, id: 'staff'};

            expect(countRoleAssignments(dual, staffSystemRole)).toBe(1);
            expect(countRoleAssignments(dual, customRole)).toBe(1);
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
            const stats = deriveRoleStats([systemRole, customRole], permissions, users);

            expect(stats.totalRoles).toBe(2);
            expect(stats.systemRoles).toBe(1);
            expect(stats.customRoles).toBe(1);
            expect(stats.totalPermissions).toBe(2);
            expect(stats.usersPerRole).toEqual({manager: 2, door_host: 1});
        });

        test('handles empty inputs', () => {
            const stats = deriveRoleStats([], [], []);

            expect(stats).toEqual({
                totalRoles: 0,
                systemRoles: 0,
                customRoles: 0,
                totalPermissions: 0,
                usersPerRole: {},
            });
        });
    });

    describe('filterRolesBySearch', () => {
        const roles = [systemRole, customRole];

        test('returns all roles for an empty query', () => {
            expect(filterRolesBySearch(roles, '  ')).toEqual(roles);
        });

        test('matches name case-insensitively', () => {
            expect(filterRolesBySearch(roles, 'MANAGER')).toEqual([systemRole]);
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
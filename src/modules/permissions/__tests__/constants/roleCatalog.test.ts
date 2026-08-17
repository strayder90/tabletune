import {describe, expect, test} from 'vitest';

import {
    DEFAULT_PERMISSIONS_CATALOG,
    PERMISSION_GROUPS,
    ROLE_LABELS,
    SYSTEM_ROLE_CATALOG,
    SYSTEM_ROLE_IDS,
} from '@/modules/permissions/constants/roleCatalog';

describe('roleCatalog', () => {
    test('defines exactly 15 global permission ids', () => {
        expect(DEFAULT_PERMISSIONS_CATALOG).toHaveLength(15);
    });

    test('permission ids are unique and deterministic', () => {
        const ids = DEFAULT_PERMISSIONS_CATALOG.map((permission) => permission.id);

        expect(new Set(ids).size).toBe(ids.length);
        expect(ids.sort()).toEqual([...ids].sort());
    });

    test('permission ids are deterministic, dotted and group-scoped', () => {
        for (const permission of DEFAULT_PERMISSIONS_CATALOG) {
            expect(permission.id).toContain('.');
            expect(PERMISSION_GROUPS.some((group) => group.id === permission.groupId)).toBe(true);
        }
    });

    test('defines the 4 permission display groups', () => {
        expect(PERMISSION_GROUPS.map((group) => group.id)).toEqual([
            'dashboard',
            'venue',
            'reservations',
            'staff',
        ]);
    });

    test('defines the 4 system role ids', () => {
        expect(SYSTEM_ROLE_IDS).toEqual(['venue_owner', 'manager', 'hostess', 'staff']);
    });

    test('maps every system role id to a display label', () => {
        for (const roleId of SYSTEM_ROLE_IDS) {
            expect(ROLE_LABELS[roleId]).toBeTruthy();
        }
    });

    test('venue_owner gets all 15 permissions', () => {
        const venueOwner = SYSTEM_ROLE_CATALOG.find((role) => role.id === 'venue_owner');

        expect(venueOwner?.permissions).toHaveLength(15);
        expect([...venueOwner!.permissions].sort()).toEqual(
            DEFAULT_PERMISSIONS_CATALOG.map((permission) => permission.id).sort()
        );
    });

    test('manager gets 12 permissions (excludes venue management)', () => {
        const manager = SYSTEM_ROLE_CATALOG.find((role) => role.id === 'manager');

        expect(manager?.permissions).toHaveLength(12);
        expect(manager?.permissions).not.toContain('venues.manage');
        expect(manager?.permissions).not.toContain('venues.switch');
        expect(manager?.permissions).not.toContain('floors.manage');
    });

    test('hostess gets 8 permissions', () => {
        const hostess = SYSTEM_ROLE_CATALOG.find((role) => role.id === 'hostess');

        expect(hostess?.permissions).toHaveLength(8);
    });

    test('staff gets 5 permissions', () => {
        const staff = SYSTEM_ROLE_CATALOG.find((role) => role.id === 'staff');

        expect(staff?.permissions).toHaveLength(5);
        expect(staff?.permissions).toContain('dashboard.view');
    });

    test('every system role permission references a real catalog id', () => {
        const catalogIds = new Set(DEFAULT_PERMISSIONS_CATALOG.map((permission) => permission.id));

        for (const role of SYSTEM_ROLE_CATALOG) {
            for (const permissionId of role.permissions) {
                expect(catalogIds.has(permissionId)).toBe(true);
            }
        }
    });

    test('system role definitions have name and description', () => {
        for (const role of SYSTEM_ROLE_CATALOG) {
            expect(role.name.length).toBeGreaterThan(0);
            expect(role.description.length).toBeGreaterThan(0);
        }
    });
});
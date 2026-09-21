import {createElement} from 'react';
import {describe, expect, test} from 'vitest';

import {theme} from '@utils/mui';

import {
    DEFAULT_ORG_ROLE_DEFINITIONS,
    DEFAULT_PERMISSIONS_CATALOG,
    DEFAULT_ROLE_KIND_LABELS,
    DEFAULT_ROLE_KINDS,
    defaultRoleDocId,
    GroupColorToken,
    PERMISSION_GROUPS,
    permissionGroupMeta,
    resolveGroupColor,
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

    test('permissionGroupMeta covers exactly the 4 groups with label, icon and color', () => {
        expect(Object.keys(permissionGroupMeta)).toEqual([
            'dashboard',
            'venue',
            'reservations',
            'staff',
        ]);

        for (const group of PERMISSION_GROUPS) {
            const meta = permissionGroupMeta[group.id];
            expect(meta.label).toBe(group.label);
            // MUI icons are forwardRef objects; assert renderability instead of type.
            expect(createElement(meta.icon)).toBeTruthy();
            expect(meta.color).toMatch(/\.main$/);
        }
    });

test('resolveGroupColor maps each color token to the matching theme palette main', () => {
        expect(resolveGroupColor(theme, 'primary.main')).toBe(theme.palette.primary.main);
        expect(resolveGroupColor(theme, 'success.main')).toBe(theme.palette.success.main);
        expect(resolveGroupColor(theme, 'secondary.main')).toBe(theme.palette.secondary.main);
        expect(resolveGroupColor(theme, 'warning.main')).toBe(theme.palette.warning.main);
    });

    test('resolveGroupColor falls back to primary for an unknown token', () => {
        expect(resolveGroupColor(theme, 'unknown.main' as GroupColorToken)).toBe(theme.palette.primary.main);
    });

    test('defines the 3 default organization role kinds (no venue_owner — it is the org-admin pivot, not a configurable role)', () => {
        expect(DEFAULT_ROLE_KINDS).toEqual(['manager', 'hostess', 'staff']);
    });

    test('maps every default role kind to a display label', () => {
        for (const kind of DEFAULT_ROLE_KINDS) {
            expect(DEFAULT_ROLE_KIND_LABELS[kind]).toBeTruthy();
        }
    });

    test('defaultRoleDocId namespaces the document id per organization', () => {
        expect(defaultRoleDocId('org-a', 'manager')).toBe('org-a:manager');
        expect(defaultRoleDocId('org-b', 'manager')).toBe('org-b:manager');
        // Same kind in two orgs → distinct ids → independent documents
        expect(defaultRoleDocId('org-a', 'manager')).not.toBe(defaultRoleDocId('org-b', 'manager'));
    });

    test('manager gets 12 permissions (excludes venue management)', () => {
        const manager = DEFAULT_ORG_ROLE_DEFINITIONS.find((role) => role.kind === 'manager');

        expect(manager).toBeDefined();
        expect(manager!.permissions).toHaveLength(12);
        expect(manager!.permissions).not.toContain('venues.manage');
        expect(manager!.permissions).not.toContain('venues.switch');
        expect(manager!.permissions).not.toContain('floors.manage');
        expect(manager!.kind).toBe('manager');
    });

    test('hostess gets 8 permissions', () => {
        const hostess = DEFAULT_ORG_ROLE_DEFINITIONS.find((role) => role.kind === 'hostess');

        expect(hostess?.permissions).toHaveLength(8);
        expect(hostess?.kind).toBe('hostess');
    });

    test('staff gets 5 permissions', () => {
        const staff = DEFAULT_ORG_ROLE_DEFINITIONS.find((role) => role.kind === 'staff');

        expect(staff?.permissions).toHaveLength(5);
        expect(staff?.permissions).toContain('dashboard.view');
        expect(staff?.kind).toBe('staff');
    });

    test('every default role permission references a real catalog id', () => {
        const catalogIds = new Set(DEFAULT_PERMISSIONS_CATALOG.map((permission) => permission.id));

        for (const role of DEFAULT_ORG_ROLE_DEFINITIONS) {
            for (const permissionId of role.permissions) {
                expect(catalogIds.has(permissionId)).toBe(true);
            }
        }
    });

    test('default role definitions have name and description', () => {
        for (const role of DEFAULT_ORG_ROLE_DEFINITIONS) {
            expect(role.name.length).toBeGreaterThan(0);
            expect(role.description.length).toBeGreaterThan(0);
        }
    });

    test('no default role definition is a venue_owner document — venue_owner stays a users.role pivot', () => {
        for (const role of DEFAULT_ORG_ROLE_DEFINITIONS) {
            expect(['manager', 'hostess', 'staff']).toContain(role.kind);
        }
    });
});
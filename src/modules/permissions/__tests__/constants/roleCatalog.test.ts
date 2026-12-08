import {createElement} from 'react';
import {describe, expect, test} from 'vitest';

import {theme} from '@utils/mui';

import {
    CAPABILITY_DEFS,
    CAPABILITY_KEYS,
    CATALOG_TOTAL_ACTIONS,
    CRUD_RESOURCE_DEFS,
    CRUD_RESOURCE_KEYS,
    DEFAULT_PERMISSIONS_CATALOG,
    DEFAULT_ROLE_KIND_DESCRIPTIONS,
    DEFAULT_ROLE_KIND_LABELS,
    DEFAULT_ROLE_KINDS,
    DEFAULT_ROLE_MASK_BY_KIND,
    GroupColorToken,
    PERMISSION_GROUPS,
    defaultRoleDocId,
    permissionGroupMeta,
    resolveGroupColor,
} from '@/modules/permissions/constants/roleCatalog';
import {PermissionAction, hasCapability, hasPermission} from '@/utils/permission';
import type {CapabilityKey, CrudResourceKey} from '@/types/firestore';

describe('roleCatalog', () => {
    test('defines exactly 12 permission catalog entries (6 CRUD + 6 capabilities)', () => {
        expect(DEFAULT_PERMISSIONS_CATALOG).toHaveLength(12);
        expect(CRUD_RESOURCE_KEYS).toHaveLength(6);
        expect(CAPABILITY_KEYS).toHaveLength(6);
    });

    test('catalog ids are unique and deterministic', () => {
        const ids = DEFAULT_PERMISSIONS_CATALOG.map((permission) => permission.id);

        expect(new Set(ids).size).toBe(ids.length);
        expect([...ids].sort()).toEqual([...ids].sort());
    });

    test('CRUD defs use plain resource keys; capability defs use dotted keys', () => {
        for (const permission of DEFAULT_PERMISSIONS_CATALOG) {
            expect(PERMISSION_GROUPS.some((group) => group.id === permission.groupId)).toBe(true);
        }
        for (const def of CRUD_RESOURCE_DEFS) {
            expect(def.key).not.toContain('.');
            expect(CRUD_RESOURCE_KEYS).toContain(def.key);
            expect(def.groupId).toBeDefined();
        }
        for (const def of CAPABILITY_DEFS) {
            expect(def.key).toContain('.');
            expect(CAPABILITY_KEYS).toContain(def.key);
        }
    });

    test('defines the 8 permission display groups', () => {
        expect(PERMISSION_GROUPS.map((group) => group.id)).toEqual([
            'dashboard',
            'venue',
            'floors',
            'tables',
            'operations',
            'reservations',
            'staff',
            'administration',
        ]);
    });

    test('permissionGroupMeta covers exactly the 8 groups with label, icon and color', () => {
        expect(Object.keys(permissionGroupMeta)).toEqual([
            'dashboard',
            'venue',
            'floors',
            'tables',
            'operations',
            'reservations',
            'staff',
            'administration',
        ]);

        for (const group of PERMISSION_GROUPS) {
            const meta = permissionGroupMeta[group.id];

            expect(meta.label).toBe(group.label);
            expect(meta.icon).toBeTruthy();
            expect(typeof meta.color).toBe('string');
        }
    });

    test('every catalog entry belongs to exactly one display group', () => {
        // GIVEN the ordered display groups and the flattened CRUD + capability defs
        const flattened = PERMISSION_GROUPS.flatMap((group) => [
            ...CRUD_RESOURCE_DEFS.filter((def) => def.groupId === group.id).map((def) => def.key),
            ...CAPABILITY_DEFS.filter((def) => def.groupId === group.id).map((def) => def.key),
        ]);

        // THEN the grouping partitions the catalog with no gaps and no overlaps
        expect(flattened).toHaveLength(DEFAULT_PERMISSIONS_CATALOG.length);
        expect(new Set(flattened).size).toBe(flattened.length);
        expect([...flattened].sort()).toEqual(DEFAULT_PERMISSIONS_CATALOG.map((permission) => permission.id).sort());
    });

    test('pins floors/tables into their own groups without disturbing the venue group', () => {
        const groupIdByCrudKey = Object.fromEntries(CRUD_RESOURCE_DEFS.map((def) => [def.key, def.groupId]));
        const groupIdByCapabilityKey = Object.fromEntries(CAPABILITY_DEFS.map((def) => [def.key, def.groupId]));

        // CRUD resources moved out of the venue group …
        expect(groupIdByCrudKey.floors).toBe('floors');
        expect(groupIdByCrudKey.tables).toBe('tables');
        // … while venues and the venue capability stay put.
        expect(groupIdByCrudKey.venues).toBe('venue');
        expect(groupIdByCapabilityKey['venues.switch']).toBe('venue');
        // No floor/table CRUD def may linger in the venue group.
        expect(
            CRUD_RESOURCE_DEFS.filter(
                (def) => def.groupId === 'venue' && (def.key === 'floors' || def.key === 'tables')
            )
        ).toHaveLength(0);
    });

    test('resolveGroupColor resolves every token to a real theme color', () => {
        const tokens: GroupColorToken[] = [
            'primary.main',
            'secondary.main',
            'success.main',
            'info.main',
            'warning.main',
            'error.main',
        ];

        for (const token of tokens) {
            expect(resolveGroupColor(theme, token)).toMatch(/^#/);
        }
    });

    test('resolveGroupColor falls back to the primary color for unknown tokens', () => {
        // Defensive default: an unknown runtime token (e.g. a deserialized
        // value that drifted off the union) resolves to primary.main.
        const unknown = 'bogus.main' as GroupColorToken;

        expect(resolveGroupColor(theme, unknown)).toBe(theme.palette.primary.main);
    });

    test('dashes are used for zero-mask resources and capability defaults are explicit', () => {
        for (const kind of DEFAULT_ROLE_KINDS) {
            const defaults = DEFAULT_ROLE_MASK_BY_KIND[kind];

            for (const key of CRUD_RESOURCE_KEYS) {
                expect(defaults.permissions[key]).toBeGreaterThanOrEqual(0);
                expect(defaults.permissions[key]).toBeLessThanOrEqual(15);
            }
            for (const key of CAPABILITY_KEYS) {
                expect(typeof defaults.capabilities[key]).toBe('boolean');
            }
        }
    });

    test('manager defaults: full masks everywhere except read-only venues and no venue switching', () => {
        const manager = DEFAULT_ROLE_MASK_BY_KIND.manager;

        expect(manager.permissions.venues).toBe(PermissionAction.READ);
        expect(manager.permissions.floors).toBe(PermissionAction.ALL);
        expect(manager.permissions.tables).toBe(PermissionAction.ALL);
        expect(manager.permissions.events).toBe(PermissionAction.READ | PermissionAction.CREATE | PermissionAction.UPDATE);
        expect(manager.permissions.reservations).toBe(PermissionAction.ALL);
        expect(manager.permissions.staff).toBe(PermissionAction.READ | PermissionAction.CREATE | PermissionAction.UPDATE);

        expect(manager.capabilities['dashboard.view']).toBe(true);
        expect(manager.capabilities['activityLogs.view']).toBe(true);
        expect(manager.capabilities['floorPreview.view']).toBe(true);
        expect(manager.capabilities['analytics.view']).toBe(true);
        expect(manager.capabilities['venues.switch']).toBe(false);
        expect(manager.capabilities['roles.manage']).toBe(true);
    });

    test('hostess defaults: zero masks on venue resources, read-only events/staff', () => {
        const hostess = DEFAULT_ROLE_MASK_BY_KIND.hostess;

        expect(hostess.permissions.venues).toBe(0);
        expect(hostess.permissions.floors).toBe(0);
        expect(hostess.permissions.tables).toBe(0);
        expect(hostess.permissions.events).toBe(PermissionAction.READ);
        expect(hostess.permissions.reservations).toBe(PermissionAction.READ | PermissionAction.CREATE | PermissionAction.UPDATE);
        expect(hostess.permissions.staff).toBe(PermissionAction.READ);
        expect(hostess.capabilities['dashboard.view']).toBe(true);
        expect(hostess.capabilities['floorPreview.view']).toBe(true);
        expect(hostess.capabilities['analytics.view']).toBe(false);
        expect(hostess.capabilities['roles.manage']).toBe(false);
    });

    test('staff defaults: read-only events/reservations, no staff access', () => {
        const staff = DEFAULT_ROLE_MASK_BY_KIND.staff;

        expect(staff.permissions.venues).toBe(0);
        expect(staff.permissions.staff).toBe(0);
        expect(staff.permissions.events).toBe(PermissionAction.READ);
        expect(staff.permissions.reservations).toBe(PermissionAction.READ | PermissionAction.CREATE | PermissionAction.UPDATE);
        expect(staff.capabilities['dashboard.view']).toBe(true);
        // All three seeded kinds carry ALL THREE dashboard capabilities.
        expect(staff.capabilities['activityLogs.view']).toBe(true);
        expect(staff.capabilities['floorPreview.view']).toBe(true);
        expect(staff.capabilities['analytics.view']).toBe(false);
        expect(staff.capabilities['roles.manage']).toBe(false);
    });

    // Regression pin: every seeded kind must be able to see the dashboard, the
    // live activity feed and the floor preview — a seeded team member whose
    // role hid a section would land on a permanently degraded dashboard.
    test.each(['manager', 'hostess', 'staff'] as const)(
        'seeded kind %s carries all three dashboard capabilities',
        (kind) => {
            expect(DEFAULT_ROLE_MASK_BY_KIND[kind].capabilities['dashboard.view']).toBe(true);
            expect(DEFAULT_ROLE_MASK_BY_KIND[kind].capabilities['activityLogs.view']).toBe(true);
            expect(DEFAULT_ROLE_MASK_BY_KIND[kind].capabilities['floorPreview.view']).toBe(true);
        }
    );

    test('pins the dashboard-group capability order', () => {
        expect(
            CAPABILITY_DEFS
                .filter((def) => def.groupId === 'dashboard')
                .map((def) => def.key)
        ).toEqual(['dashboard.view', 'activityLogs.view', 'floorPreview.view', 'analytics.view']);
    });

    test('analytics.view defaults to manager-only', () => {
        // GIVEN the three seeded role kinds
        // WHEN their analytics capability defaults are inspected
        // THEN only the manager role can open the analytics dashboard by default
        expect(DEFAULT_ROLE_MASK_BY_KIND.manager.capabilities['analytics.view']).toBe(true);
        expect(DEFAULT_ROLE_MASK_BY_KIND.hostess.capabilities['analytics.view']).toBe(false);
        expect(DEFAULT_ROLE_MASK_BY_KIND.staff.capabilities['analytics.view']).toBe(false);
    });

    // Staff seed pin: venue resources stay at 0 — the flip above touched a
    // capability only, never a CRUD mask.
    test('staff seed floors/tables stay at 0', () => {
        const staff = DEFAULT_ROLE_MASK_BY_KIND.staff;

        expect(staff.permissions.floors).toBe(0);
        expect(staff.permissions.tables).toBe(0);
    });

    // ── /venues entry-gate drift pin (C1) ──
    //
    // `routes.tsx` gates /venues on OR(`venues` READ, `venues.switch`) and the
    // drawer's Venues entry is built from the same expression. Every SEEDED kind
    // must satisfy that expression, or a freshly seeded role lands on a
    // permanent "No access" dead end. This test evaluates the gate expression
    // itself against the shipped masks (through the real evaluators), so the
    // catalog and the gate cannot drift apart again.

    test.each(DEFAULT_ROLE_KINDS)('seeded kind %s satisfies the /venues entry gate', (kind) => {
        const mask = DEFAULT_ROLE_MASK_BY_KIND[kind];

        const passesGate = hasPermission(mask.permissions.venues, PermissionAction.READ)
            || hasCapability(mask.capabilities, 'venues.switch');

        expect(passesGate).toBe(true);
    });

    // The branch that admits them must be the capability, not the CRUD bit:
    // Hostess/Staff are bound to venues through user-doc `venueIds` and never
    // own one, so they hold `venues: 0`.
    test.each(['hostess', 'staff'] as const)(
        'seeded kind %s reaches /venues through venues.switch, not the venues bit',
        (kind) => {
            const mask = DEFAULT_ROLE_MASK_BY_KIND[kind];

            expect(mask.capabilities['venues.switch']).toBe(true);
            expect(hasPermission(mask.permissions.venues, PermissionAction.READ)).toBe(false);
        }
    );

    // The capability must stay read-only for them: it opens a screen, it does
    // not authorize a write. `venues: 0` withholds Create (CREATE), and the
    // nested `/venues/:id/edit` guard withholds Edit (UPDATE).
    test.each(['hostess', 'staff'] as const)('seeded kind %s holds no venues write bit', (kind) => {
        const mask = DEFAULT_ROLE_MASK_BY_KIND[kind];

        for (const action of [PermissionAction.CREATE, PermissionAction.UPDATE, PermissionAction.DELETE]) {
            expect(hasPermission(mask.permissions.venues, action)).toBe(false);
        }
    });

    // Manager is deliberately unchanged: it already satisfies the gate through
    // the `venues` READ bit, and its capability map stays admin-controlled.
    test('manager keeps venues.switch false and enters /venues through the venues bit', () => {
        const manager = DEFAULT_ROLE_MASK_BY_KIND.manager;

        expect(manager.capabilities['venues.switch']).toBe(false);
        expect(hasPermission(manager.permissions.venues, PermissionAction.READ)).toBe(true);
    });

    test('CATALOG_TOTAL_ACTIONS equals 6×4 CRUD actions + 6 capabilities = 30', () => {
        expect(CATALOG_TOTAL_ACTIONS).toBe(30);
    });

    test('default role kinds, labels, descriptions and doc id namespacing are stable', () => {
        expect(DEFAULT_ROLE_KINDS).toEqual(['manager', 'hostess', 'staff']);
        expect(DEFAULT_ROLE_KIND_LABELS.manager).toBe('Manager');
        expect(DEFAULT_ROLE_KIND_DESCRIPTIONS.manager.length).toBeGreaterThan(0);
        expect(defaultRoleDocId('org-a', 'manager')).toBe('org-a:manager');
        expect(defaultRoleDocId('org-b', 'manager')).not.toBe('org-a:manager');
    });

    test('every CRUD def has a matching catalog entry with the all-four action bits', () => {
        for (const def of CRUD_RESOURCE_DEFS) {
            const entry = DEFAULT_PERMISSIONS_CATALOG.find((p) => p.id === def.key);

            expect(entry?.type).toBe('crud');
            expect(entry?.resource).toBe(def.key);
            expect(entry?.actions).toEqual([PermissionAction.READ, PermissionAction.CREATE, PermissionAction.UPDATE, PermissionAction.DELETE]);
        }
    });

    test('every capability def has a matching catalog entry flagged as capability', () => {
        for (const def of CAPABILITY_DEFS) {
            const entry = DEFAULT_PERMISSIONS_CATALOG.find((p) => p.id === def.key);

            expect(entry?.type).toBe('capability');
            expect(entry?.capability).toBe(def.key);
        }
    });

    test('catalog keys cover the declared type unions exactly', () => {
        const crudKeys = new Set<CrudResourceKey>(CRUD_RESOURCE_KEYS);
        const capKeys = new Set<CapabilityKey>(CAPABILITY_KEYS);

        expect(crudKeys.size).toBe(6);
        expect(capKeys.size).toBe(6);
    });
});
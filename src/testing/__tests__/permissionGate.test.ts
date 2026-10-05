import {describe, expect, test} from 'vitest';

import {createDenyAllGate, createPermissionGate, createRoleGate} from '@/testing/permissionGate';
import {CRUD_ACTION_BITS, PermissionAction} from '@/utils/permission';
import type {CrudResourceKey} from '@/types/firestore';

describe('createPermissionGate', () => {
    // Given the grant-everything factory
    // When it is built with no arguments
    // Then it is a resolved, non-bypass gate that answers true to everything
    test('defaults to a resolved, non-bypass, fully granting gate', () => {
        const gate = createPermissionGate();

        expect(gate.isReady).toBe(true);
        expect(gate.isBypass).toBe(false);
        expect(gate.can('reservations', PermissionAction.READ)).toBe(true);
        expect(gate.can('staff', PermissionAction.DELETE)).toBe(true);
        expect(gate.hasCapability('dashboard.view')).toBe(true);
    });

    // Given a partial override
    // When the gate is built
    // Then the override wins for that field and the rest keeps the defaults
    test('applies overrides without losing the remaining defaults', () => {
        const gate = createPermissionGate({isBypass: true});

        expect(gate.isBypass).toBe(true);
        expect(gate.isReady).toBe(true);
        expect(gate.can('reservations', PermissionAction.CREATE)).toBe(true);
        expect(gate.hasCapability('activityLogs.view')).toBe(true);
    });
});

describe('createDenyAllGate', () => {
    // Given the deny-everything factory
    // When it is built with no arguments
    // Then it is a resolved, non-bypass gate that answers false to everything
    test('defaults to a resolved, non-bypass, fully denying gate', () => {
        const gate = createDenyAllGate();

        expect(gate.isReady).toBe(true);
        expect(gate.isBypass).toBe(false);
        expect(gate.can('reservations', PermissionAction.READ)).toBe(false);
        expect(gate.can('venues', PermissionAction.CREATE)).toBe(false);
        expect(gate.hasCapability('dashboard.view')).toBe(false);
    });

    test('applies overrides without losing the remaining defaults', () => {
        const gate = createDenyAllGate({isBypass: true});

        expect(gate.isBypass).toBe(true);
        expect(gate.isReady).toBe(true);
        expect(gate.can('reservations', PermissionAction.READ)).toBe(false);
        expect(gate.hasCapability('activityLogs.view')).toBe(false);
    });
});

describe('createRoleGate', () => {
    // Given a role that owns exactly one resource
    // When the gate is built
    // Then every CRUD bit on that resource passes and the others fail
    test('grants all four CRUD bits for the listed resources only', () => {
        const gate = createRoleGate({resources: ['reservations']});

        for (const action of CRUD_ACTION_BITS) {
            expect(gate.can('reservations', action)).toBe(true);
            expect(gate.can('staff', action)).toBe(false);
        }
    });

    // Given a role with capabilities listed
    // When the gate is built
    // Then only those capabilities pass
    test('grants only the listed capabilities', () => {
        const gate = createRoleGate({capabilities: ['dashboard.view', 'activityLogs.view']});

        expect(gate.hasCapability('dashboard.view')).toBe(true);
        expect(gate.hasCapability('activityLogs.view')).toBe(true);
        expect(gate.hasCapability('venues.switch')).toBe(false);
    });

    // Given an empty role definition
    // When the gate is built
    // Then both lists default to empty — the most restrictive possible role
    test('denies everything when neither list is supplied', () => {
        const gate = createRoleGate({});

        expect(gate.can('reservations', PermissionAction.READ)).toBe(false);
        expect(gate.hasCapability('dashboard.view')).toBe(false);
    });

    test('denies everything when both lists are explicitly empty', () => {
        const gate = createRoleGate({resources: [], capabilities: []});

        expect(gate.can('reservations', PermissionAction.READ)).toBe(false);
        expect(gate.hasCapability('dashboard.view')).toBe(false);
    });

    // Given a multi-resource role
    // When an unlisted resource is checked
    // Then it is denied and the gate is still marked resolved and non-bypass
    test('denies unlisted resources while staying resolved and non-bypass', () => {
        const gate = createRoleGate({resources: ['reservations', 'staff', 'floors']});

        const unlisted: CrudResourceKey = 'venues';

        expect(gate.can(unlisted, PermissionAction.READ)).toBe(false);
        expect(gate.can('floors', PermissionAction.UPDATE)).toBe(true);
        expect(gate.isReady).toBe(true);
        expect(gate.isBypass).toBe(false);
    });
});

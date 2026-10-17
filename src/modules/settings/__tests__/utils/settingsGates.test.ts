import {describe, expect, test, vi} from 'vitest';

import type {PermissionGate} from '@/hooks/permissions.hooks';
import {createDenyAllGate, createPermissionGate} from '@/testing/permissionGate';
import {PermissionAction} from '@/utils/permission';
import {isSettingsGateSatisfied} from '@modules/settings/utils/settingsGates';
import type {SettingsGate} from '@modules/settings/types';

/** Records the (resource, action) pairs a gate was asked about. */
function spyGate(allowed: boolean, isReady = true) {
    const can = vi.fn().mockReturnValue(allowed);
    const gate: PermissionGate = {isReady, isBypass: false, can, hasCapability: () => false};

    return {gate, can};
}

describe('isSettingsGateSatisfied', () => {
    test('given no gate, when evaluated, then the entry is visible', () => {
        // GIVEN a category with no permission requirement (coming-soon)
        // WHEN it is evaluated against a fully denied role
        const result = isSettingsGateSatisfied(undefined, createDenyAllGate());

        // THEN it stays visible — ungated means "everyone"
        expect(result).toBe(true);
    });

    test('given an unresolved gate, when a CRUD entry is evaluated, then it is hidden', () => {
        // GIVEN the role document has not settled
        const {gate, can} = spyGate(true, false);

        // WHEN a CRUD entry is evaluated
        const result = isSettingsGateSatisfied({kind: 'crud', resource: 'staff', action: PermissionAction.READ}, gate);

        // THEN it is hidden and the role is never consulted
        expect(result).toBe(false);
        expect(can).not.toHaveBeenCalled();
    });

    test('given a resolved gate, when a CRUD entry is allowed, then the requested bit is forwarded', () => {
        // GIVEN a role that may read staff
        const {gate, can} = spyGate(true);

        // WHEN the Team & Access CRUD entry is evaluated
        const result = isSettingsGateSatisfied({kind: 'crud', resource: 'staff', action: PermissionAction.READ}, gate);

        // THEN it is visible and the check was the READ bit, not the whole mask
        expect(result).toBe(true);
        expect(can).toHaveBeenCalledWith('staff', PermissionAction.READ);
    });

    test('given a resolved gate, when a CRUD entry is denied, then it is hidden', () => {
        // GIVEN a role that may not read staff
        const {gate} = spyGate(false);

        // WHEN the Team & Access CRUD entry is evaluated
        const result = isSettingsGateSatisfied({kind: 'crud', resource: 'staff', action: PermissionAction.READ}, gate);

        // THEN it is hidden
        expect(result).toBe(false);
    });

    describe('any gate', () => {
        /** The live /venues expression: owner (READ bit) OR team member (capability). */
        const VENUES_GATE: SettingsGate = {
            kind: 'any',
            gates: [
                {resource: 'venues', action: PermissionAction.READ},
                {capability: 'venues.switch'},
            ],
        };

        test('given a satisfied CRUD entry, when evaluated, then the entry is visible', () => {
            // GIVEN an owner holding only the venues READ bit
            const {gate, can} = spyGate(true);

            // WHEN the /venues expression is evaluated
            const result = isSettingsGateSatisfied(VENUES_GATE, gate);

            // THEN it is visible, having asked for the venues READ bit
            expect(result).toBe(true);
            expect(can).toHaveBeenCalledWith('venues', PermissionAction.READ);
        });

        test('given a satisfied capability entry, when evaluated, then the entry is visible', () => {
            // GIVEN a hostess whose role holds venues: 0 but venues.switch: true
            const gate = createPermissionGate({
                userRole: 'hostess',
                can: () => false,
                hasCapability: (key) => key === 'venues.switch',
            });

            // WHEN the /venues expression is evaluated
            const result = isSettingsGateSatisfied(VENUES_GATE, gate);

            // THEN it is visible — the capability half admits the team member
            expect(result).toBe(true);
        });

        test('given both entries denied, when evaluated, then the entry is hidden', () => {
            // GIVEN a role with no venues bit and no venues.switch flag
            const {gate} = spyGate(false);

            // WHEN the /venues expression is evaluated
            const result = isSettingsGateSatisfied(VENUES_GATE, gate);

            // THEN it is hidden — the route guard would deny it too
            expect(result).toBe(false);
        });

        // Fail-closed: an OR over nothing is not a grant.
        test('given an empty expression, when evaluated, then the entry is hidden', () => {
            const gate = createPermissionGate();

            // WHEN an empty any gate is evaluated
            const result = isSettingsGateSatisfied({kind: 'any', gates: []}, gate);

            // THEN it is hidden and no permission is consulted
            expect(result).toBe(false);
        });

        // Ordering pin: the not-ready row must win over the OR, or the hub
        // shows every entry and then removes them once the role lands.
        test('given an unresolved gate, when an any entry is evaluated, then it is hidden', () => {
            const {gate, can} = spyGate(true, false);

            // WHEN the expression is evaluated before the role settles
            const result = isSettingsGateSatisfied(VENUES_GATE, gate);

            // THEN it is hidden (fail closed) and the role is never consulted
            expect(result).toBe(false);
            expect(can).not.toHaveBeenCalled();
        });

        test('given a roles allow-list on a capability entry, when the role is in it, then the entry is visible', () => {
            // GIVEN a manager-level role carrying roles.manage
            const gate = createPermissionGate({
                userRole: 'manager',
                can: () => false,
                hasCapability: (key) => key === 'roles.manage',
            });

            // WHEN the allow-listed capability entry is evaluated inside an OR
            const result = isSettingsGateSatisfied(
                {kind: 'any', gates: [{capability: 'roles.manage', roles: ['manager']}]},
                gate
            );

            // THEN it is visible
            expect(result).toBe(true);
        });

        // The allow-list is ANDed on top of the flag — a granted flag on an
        // unlisted role still hides the entry.
        test('given a roles allow-list on a capability entry, when the role is outside it, then the entry is hidden', () => {
            // GIVEN a staff-level role whose custom role doc holds roles.manage
            const gate = createPermissionGate({
                userRole: 'staff',
                can: () => false,
                hasCapability: (key) => key === 'roles.manage',
            });

            // WHEN the allow-listed capability entry is evaluated inside an OR
            const result = isSettingsGateSatisfied(
                {kind: 'any', gates: [{capability: 'roles.manage', roles: ['manager']}]},
                gate
            );

            // THEN it is hidden — the hub never out-shares the route guard
            expect(result).toBe(false);
        });

        test('given a bypass user, when an allow-listed capability entry is evaluated, then the entry is visible', () => {
            // GIVEN an org-admin bypass user whose level has not resolved yet
            const gate = createPermissionGate({isBypass: true, userRole: null, can: () => false});

            // WHEN the allow-listed capability entry is evaluated inside an OR
            const result = isSettingsGateSatisfied(
                {kind: 'any', gates: [{capability: 'roles.manage', roles: ['manager']}]},
                gate
            );

            // THEN it is visible — the allow-list never locks an admin out
            expect(result).toBe(true);
        });

        // One satisfied entry is enough — the OR must not require every element.
        test('given only the last entry satisfied, when evaluated, then the entry is visible', () => {
            // GIVEN a role that holds neither venues bit but DOES hold venues.switch
            const gate = createPermissionGate({
                can: () => false,
                hasCapability: (key) => key === 'venues.switch',
            });

            // WHEN a three-element expression is evaluated
            const result = isSettingsGateSatisfied(
                {
                    kind: 'any',
                    gates: [
                        {resource: 'venues', action: PermissionAction.CREATE},
                        {resource: 'venues', action: PermissionAction.UPDATE},
                        {capability: 'venues.switch'},
                    ],
                },
                gate
            );

            // THEN it is visible — a single satisfied element admits the entry
            expect(result).toBe(true);
        });
    });
});
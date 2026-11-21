import {describe, expect, test, vi} from 'vitest';

import {anyGate, crudReadGate, isNavGateSatisfied, isNavItemVisible} from '@modules/dashboard/utils/navGating';
import type {NavItem} from '@modules/dashboard/types';
import type {PermissionGate} from '@/hooks/permissions.hooks';
import {createDenyAllGate, createPermissionGate} from '@/testing/permissionGate';
import {PermissionAction} from '@/utils/permission';

/** Records the (resource, action) pairs a gate was asked about. */
function spyGate(allowed: boolean, isReady = true) {
    const can = vi.fn().mockReturnValue(allowed);
    const gate: PermissionGate = {isReady, isBypass: false, can, hasCapability: () => false};

    return {gate, can};
}

describe('crudReadGate', () => {
    test('given a resource, when a gate is built, then it requires the READ bit', () => {
        // GIVEN a CRUD-backed nav destination
        // WHEN the gate is built
        const gate = crudReadGate('venues');

        // THEN it demands READ, not the full mask
        expect(gate).toEqual({kind: 'crud', resource: 'venues', action: PermissionAction.READ});
    });
});

describe('isNavGateSatisfied', () => {
    test('given no gate, when evaluated, then the entry is visible', () => {
        // GIVEN a static placeholder with no permission requirement
        // WHEN it is evaluated against a fully denied role
        const result = isNavGateSatisfied(undefined, createDenyAllGate());

        // THEN it stays visible — ungated means "everyone"
        expect(result).toBe(true);
    });

    test('given an unresolved gate, when a CRUD entry is evaluated, then it is hidden', () => {
        // GIVEN the role document has not settled
        const {gate, can} = spyGate(true, false);

        // WHEN a CRUD entry is evaluated
        const result = isNavGateSatisfied(crudReadGate('events'), gate);

        // THEN it is hidden and the role is never consulted
        expect(result).toBe(false);
        expect(can).not.toHaveBeenCalled();
    });

    test('given an unresolved gate, when a capability entry is evaluated, then it is hidden', () => {
        // GIVEN the role document has not settled
        const gate: PermissionGate = {isReady: false, isBypass: false, can: () => true, hasCapability: () => true};

        // WHEN a capability entry is evaluated
        const result = isNavGateSatisfied({kind: 'capability', capability: 'dashboard.view'}, gate);

        // THEN it is hidden (fail closed) rather than optimistically shown
        expect(result).toBe(false);
    });

    test('given a resolved gate, when a CRUD entry is allowed, then the requested bit is forwarded', () => {
        // GIVEN a role that may read events
        const {gate, can} = spyGate(true);

        // WHEN a CRUD entry is evaluated
        const result = isNavGateSatisfied(crudReadGate('events'), gate);

        // THEN it is visible and the check was the READ bit, not the whole mask
        expect(result).toBe(true);
        expect(can).toHaveBeenCalledWith('events', PermissionAction.READ);
    });

    test('given a resolved gate, when a CRUD entry is denied, then it is hidden', () => {
        // GIVEN a role that may not read events
        const {gate} = spyGate(false);

        // WHEN a CRUD entry is evaluated
        const result = isNavGateSatisfied(crudReadGate('events'), gate);

        // THEN it is hidden
        expect(result).toBe(false);
    });

    test('given a capability entry, when the flag is set, then it is visible', () => {
        // GIVEN a role carrying only dashboard.view
        const gate = createPermissionGate({hasCapability: (key) => key === 'dashboard.view'});

        // WHEN the capability entry is evaluated
        const result = isNavGateSatisfied({kind: 'capability', capability: 'dashboard.view'}, gate);

        // THEN it is visible
        expect(result).toBe(true);
    });

    test('given a capability entry, when the flag is missing, then it is hidden', () => {
        // GIVEN a role with no capability flags at all
        const {gate} = spyGate(true);

        // WHEN the capability entry is evaluated
        const result = isNavGateSatisfied({kind: 'capability', capability: 'roles.manage'}, gate);

        // THEN it is hidden
        expect(result).toBe(false);
    });

    // Phase 2 route parity — /admin/roles* gates on `roles.manage` AND the
    // manager allow-list, so the nav gate carries the same `roles` allow-list.
    test('given a capability entry with an allow-list, when the role is in the list, then it is visible', () => {
        // GIVEN a manager-level role carrying roles.manage
        const gate = createPermissionGate({userRole: 'manager', hasCapability: (key) => key === 'roles.manage'});

        // WHEN the allow-listed entry is evaluated
        const result = isNavGateSatisfied({kind: 'capability', capability: 'roles.manage', roles: ['manager']}, gate);

        // THEN it is visible
        expect(result).toBe(true);
    });

    test('given a capability entry with an allow-list, when the role is outside it, then it is hidden', () => {
        // GIVEN a staff-level role whose custom role doc holds roles.manage —
        // the capability alone used to show a nav entry whose routes deny
        const gate = createPermissionGate({userRole: 'staff', hasCapability: (key) => key === 'roles.manage'});

        // WHEN the allow-listed entry is evaluated
        const result = isNavGateSatisfied({kind: 'capability', capability: 'roles.manage', roles: ['manager']}, gate);

        // THEN it is hidden — the nav never out-shares the route guard
        expect(result).toBe(false);
    });

    test('given a capability entry with an allow-list, when a bypass user is evaluated, then it is visible', () => {
        // GIVEN an org-admin bypass user whose level has not resolved yet
        const gate = createPermissionGate({isBypass: true, userRole: null});

        // WHEN the allow-listed entry is evaluated
        const result = isNavGateSatisfied({kind: 'capability', capability: 'roles.manage', roles: ['manager']}, gate);

        // THEN it is visible — the allow-list never locks an admin out
        expect(result).toBe(true);
    });

    test('given a capability entry without an allow-list, when the flag is set, then any role sees it', () => {
        // GIVEN a staff-level role carrying dashboard.view
        const gate = createPermissionGate({userRole: 'staff', hasCapability: (key) => key === 'dashboard.view'});

        // WHEN an allow-list-free capability entry is evaluated
        const result = isNavGateSatisfied({kind: 'capability', capability: 'dashboard.view'}, gate);

        // THEN it is visible — omitting roles leaves the flag as the only test
        expect(result).toBe(true);
    });

    // ── The OR expression (`kind: 'any'`) ──
    //
    // The drawer's Venues entry is built from the SAME expression the /venues
    // route guard uses, so the two must agree entry-for-entry: an entry the
    // drawer hides but the route allows is a reachable-but-invisible page, and
    // the reverse is a link that dead-ends on "No access". Each row below mirrors
    // a branch of `isExpressionSatisfied`.

    describe('any gate', () => {
        /** The live /venues expression: owner (READ bit) OR team member (capability). */
        const VENUES_GATE = anyGate([
            {resource: 'venues', action: PermissionAction.READ},
            {capability: 'venues.switch'},
        ]);

        test('given a satisfied CRUD entry, when evaluated, then the entry is visible', () => {
            // GIVEN an owner holding only the venues READ bit
            const {gate, can} = spyGate(true);

            // WHEN the /venues expression is evaluated
            const result = isNavGateSatisfied(VENUES_GATE, gate);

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
            const result = isNavGateSatisfied(VENUES_GATE, gate);

            // THEN it is visible — the capability half admits the team member
            expect(result).toBe(true);
        });

        test('given both entries denied, when evaluated, then the entry is hidden', () => {
            // GIVEN a role with no venues bit and no venues.switch flag
            const {gate} = spyGate(false);

            // WHEN the /venues expression is evaluated
            const result = isNavGateSatisfied(VENUES_GATE, gate);

            // THEN it is hidden — the route guard would deny it too
            expect(result).toBe(false);
        });

        // Fail-closed: an OR over nothing is not a grant.
        test('given an empty expression, when evaluated, then the entry is hidden', () => {
            const gate = createPermissionGate();

            // WHEN an empty any gate is evaluated
            const result = isNavGateSatisfied(anyGate([]), gate);

            // THEN it is hidden and no permission is consulted
            expect(result).toBe(false);
        });

        // Ordering pin: the not-ready row must win over the OR, or the drawer
        // shows every entry and then removes them once the role lands.
        test('given an unresolved gate, when an any entry is evaluated, then it is hidden', () => {
            const {gate, can} = spyGate(true, false);

            // WHEN the expression is evaluated before the role settles
            const result = isNavGateSatisfied(VENUES_GATE, gate);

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
            const result = isNavGateSatisfied(
                anyGate([{capability: 'roles.manage', roles: ['manager']}]),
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
            const result = isNavGateSatisfied(
                anyGate([{capability: 'roles.manage', roles: ['manager']}]),
                gate
            );

            // THEN it is hidden — the nav never out-shares the route guard
            expect(result).toBe(false);
        });

        test('given a bypass user, when an allow-listed capability entry is evaluated, then the entry is visible', () => {
            // GIVEN an org-admin bypass user whose level has not resolved yet
            const gate = createPermissionGate({isBypass: true, userRole: null, can: () => false});

            // WHEN the allow-listed capability entry is evaluated inside an OR
            const result = isNavGateSatisfied(
                anyGate([{capability: 'roles.manage', roles: ['manager']}]),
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
            const result = isNavGateSatisfied(
                anyGate([
                    {resource: 'venues', action: PermissionAction.CREATE},
                    {resource: 'venues', action: PermissionAction.UPDATE},
                    {capability: 'venues.switch'},
                ]),
                gate
            );

            // THEN it is visible — a single satisfied element admits the entry
            expect(result).toBe(true);
        });
    });
});

describe('isNavItemVisible', () => {
    test('given the capability-gated analytics item, when a denied role is evaluated, then it is hidden', () => {
        // GIVEN the enabled analytics navigation entry
        const item: NavItem = {
            label: 'Analytics & Reports',
            path: '/analytics',
            gate: {kind: 'capability', capability: 'analytics.view'},
        };

        // WHEN it is evaluated against a fully denied role
        const result = isNavItemVisible(item, createDenyAllGate());

        // THEN the entry is dropped, matching the route guard
        expect(result).toBe(false);
    });

    test('given a gated item the role may read, when evaluated, then it is visible', () => {
        // GIVEN a permitted venues list entry
        const item: NavItem = {label: 'Venues', path: '/venues', gate: crudReadGate('venues')};

        // WHEN it is evaluated
        const result = isNavItemVisible(item, createPermissionGate());

        // THEN it is listed
        expect(result).toBe(true);
    });

    test('given a gated item the role may not read, when evaluated, then it is hidden', () => {
        // GIVEN a venues list entry evaluated against a role without venues READ
        const item: NavItem = {label: 'Venues', path: '/venues', gate: crudReadGate('venues')};

        // WHEN it is evaluated
        const result = isNavItemVisible(item, createDenyAllGate());

        // THEN it is dropped
        expect(result).toBe(false);
    });

    test('given an ungated item, when a deny-all role is evaluated, then it stays visible', () => {
        // GIVEN the ungated Settings hub entry with no permission requirement
        const item: NavItem = {label: 'Settings', path: '/admin/settings'};

        // WHEN it is evaluated against a fully denied role
        const result = isNavItemVisible(item, createDenyAllGate());

        // THEN it survives — an ungated catalogue is not privileged data
        expect(result).toBe(true);
    });

    test('given a mutation-gated item, when the role has READ but not UPDATE, then it is hidden', () => {
        // GIVEN a hypothetical mutation-gated entry demanding venues UPDATE
        // (the Settings hub itself is ungated; this guards the generic
        // mutation-gate branch of `isNavGateSatisfied`)
        const item: NavItem = {
            label: 'Venue Admin',
            path: '/venue-admin',
            gate: {kind: 'crud', resource: 'venues', action: PermissionAction.UPDATE},
        };
        // ... and the role holds READ only
        const gate = createPermissionGate({
            can: (resource, action) => resource === 'venues' && action === PermissionAction.READ,
        });

        // WHEN it is evaluated
        const result = isNavItemVisible(item, gate);

        // THEN it is hidden — the bit requested is the bit checked
        expect(result).toBe(false);
    });
});

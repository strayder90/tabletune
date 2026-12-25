import {describe, expect, test, vi} from 'vitest';

import {
    PermissionAction,
    actionCount,
    canDeleteEvent,
    canDeleteVenue,
    hasCapability,
    hasPermission,
    isPermissionExpressionSatisfied,
    isRoleAllowed,
    maskHasAny,
} from '@/utils/permission';
import type {PermissionEvaluationContext} from '@/utils/permission';
import type {CapabilityKey, CapabilityMap, CrudResourceKey} from '@/types/firestore';

const ALL_SINGLE_BITS = [PermissionAction.READ, PermissionAction.CREATE, PermissionAction.UPDATE, PermissionAction.DELETE] as const;

describe('hasPermission', () => {
    test.each([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15])(
        'mask %i grants exactly the bits it contains',
        (mask) => {
            for (const bit of ALL_SINGLE_BITS) {
                const value = mask & bit;
                const expectGranted = value === bit;

                expect(hasPermission(mask, bit), `mask ${mask} vs bit ${bit}`).toBe(expectGranted);
            }
        }
    );

    test('ALL requires the exact 15 mask (not merely all four bits)', () => {
        expect(hasPermission(15, PermissionAction.ALL)).toBe(true);
        // Every combination that contains all four bits is exactly 15, so a
        // lower mask can never satisfy ALL — 15 is the only value that does.
        for (let mask = 0; mask < 15; mask += 1) {
            expect(hasPermission(mask, PermissionAction.ALL)).toBe(false);
        }
        expect(hasPermission(0, PermissionAction.ALL)).toBe(false);
    });

    test('mask 0 grants nothing', () => {
        for (const bit of ALL_SINGLE_BITS) {
            expect(hasPermission(0, bit)).toBe(false);
        }
    });

    test('compound masks grant every contained bit', () => {
        // READ|CREATE = 3
        expect(hasPermission(3, PermissionAction.READ)).toBe(true);
        expect(hasPermission(3, PermissionAction.CREATE)).toBe(true);
        expect(hasPermission(3, PermissionAction.UPDATE)).toBe(false);
        expect(hasPermission(3, PermissionAction.DELETE)).toBe(false);

        // READ|CREATE|UPDATE = 7
        expect(hasPermission(7, PermissionAction.READ)).toBe(true);
        expect(hasPermission(7, PermissionAction.CREATE)).toBe(true);
        expect(hasPermission(7, PermissionAction.UPDATE)).toBe(true);
        expect(hasPermission(7, PermissionAction.DELETE)).toBe(false);
    });
});

describe('actionCount', () => {
    test.each([
        [0, 0],
        [1, 1],
        [2, 1],
        [3, 2],
        [4, 1],
        [5, 2],
        [7, 3],
        [8, 1],
        [9, 2],
        [13, 3],
        [15, 4],
    ])('mask %i has %i actions', (mask, expected) => {
        expect(actionCount(mask)).toBe(expected);
    });
});

describe('maskHasAny', () => {
    test.each([
        [0, false],
        [1, true],
        [7, true],
        [15, true],
    ])('mask %i → %s', (mask, expected) => {
        expect(maskHasAny(mask)).toBe(expected);
    });
});
describe('hasCapability', () => {
    const ALL_CAPABILITIES: readonly CapabilityKey[] = [
        'dashboard.view',
        'activityLogs.view',
        'floorPreview.view',
        'analytics.view',
        'roles.manage',
    ];

    test('grants only the keys explicitly set to true', () => {
        const map: CapabilityMap = {
            'dashboard.view': true,
            'activityLogs.view': false,
        };

        expect(hasCapability(map, 'dashboard.view')).toBe(true);
        expect(hasCapability(map, 'activityLogs.view')).toBe(false);
        // Absent keys read as false
        expect(hasCapability(map, 'floorPreview.view')).toBe(false);
        expect(hasCapability(map, 'roles.manage')).toBe(false);
    });

    test('an all-true map grants every capability', () => {
        const map: CapabilityMap = Object.fromEntries(
            ALL_CAPABILITIES.map((key) => [key, true])
        ) as CapabilityMap;

        for (const key of ALL_CAPABILITIES) {
            expect(hasCapability(map, key)).toBe(true);
        }
    });

    test('an all-false map denies every capability', () => {
        const map: CapabilityMap = Object.fromEntries(
            ALL_CAPABILITIES.map((key) => [key, false])
        ) as CapabilityMap;

        for (const key of ALL_CAPABILITIES) {
            expect(hasCapability(map, key)).toBe(false);
        }
    });

    test('an empty map denies every capability', () => {
        for (const key of ALL_CAPABILITIES) {
            expect(hasCapability({}, key)).toBe(false);
        }
    });

    // Fail-closed pins: a missing map must never grant access.
    test('a null map denies every capability', () => {
        for (const key of ALL_CAPABILITIES) {
            expect(hasCapability(null, key)).toBe(false);
        }
    });

    test('an undefined map denies every capability', () => {
        for (const key of ALL_CAPABILITIES) {
            expect(hasCapability(undefined, key)).toBe(false);
        }
    });

    // Strict `=== true` pin: truthy-but-not-boolean values (legacy/hand-written
    // role docs) must NOT be treated as granted.
    test('a non-boolean truthy value does not grant (strict === true check)', () => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const map = {'dashboard.view': 1, 'roles.manage': 'true'} as unknown as CapabilityMap;

        expect(hasCapability(map, 'dashboard.view')).toBe(false);
        expect(hasCapability(map, 'roles.manage')).toBe(false);
    });
});

/** Minimal evaluation context; `PermissionGate` satisfies this shape structurally. */
function evaluationContext(overrides: Partial<PermissionEvaluationContext> = {}): PermissionEvaluationContext {
    return {
        isBypass: false,
        userRole: 'staff',
        can: () => false,
        hasCapability: () => false,
        ...overrides,
    };
}

// The SINGLE fail-closed evaluator shared by PermissionGuard, navGating and
// settingsGates. These rows pin the contract once, so a divergence between any
// of the three callers fails CI here rather than drifting silently.
describe('isRoleAllowed', () => {
    test('an absent allow-list admits every level', () => {
        expect(isRoleAllowed(undefined, evaluationContext())).toBe(true);
    });

    test('a bypass level always passes, even when unlisted', () => {
        expect(isRoleAllowed(['manager'], evaluationContext({isBypass: true, userRole: 'hostess'}))).toBe(true);
    });

    test('a listed level passes', () => {
        expect(isRoleAllowed(['manager'], evaluationContext({userRole: 'manager'}))).toBe(true);
    });

    test('an unlisted level fails closed', () => {
        expect(isRoleAllowed(['manager'], evaluationContext({userRole: 'staff'}))).toBe(false);
    });

    test('a null level fails closed even when the list is present', () => {
        expect(isRoleAllowed(['manager'], evaluationContext({userRole: null}))).toBe(false);
    });
});

describe('isPermissionExpressionSatisfied', () => {
    test('a CRUD entry defers to can(resource, action)', () => {
        const can = vi.fn().mockReturnValue(true);

        expect(
            isPermissionExpressionSatisfied(
                {resource: 'venues', action: PermissionAction.UPDATE},
                evaluationContext({can})
            )
        ).toBe(true);
        expect(can).toHaveBeenCalledWith('venues', PermissionAction.UPDATE);
    });

    test('a denied CRUD entry fails closed', () => {
        expect(
            isPermissionExpressionSatisfied(
                {resource: 'venues', action: PermissionAction.READ},
                evaluationContext({can: () => false})
            )
        ).toBe(false);
    });

    test('a capability entry requires the flag to be set', () => {
        expect(
            isPermissionExpressionSatisfied({capability: 'dashboard.view'}, evaluationContext())
        ).toBe(false);

        expect(
            isPermissionExpressionSatisfied(
                {capability: 'dashboard.view'},
                evaluationContext({hasCapability: (key) => key === 'dashboard.view'})
            )
        ).toBe(true);
    });

    test('a capability roles allow-list is ANDed on top of the flag', () => {
        const gate = evaluationContext({
            userRole: 'staff',
            hasCapability: (key) => key === 'roles.manage',
        });

        expect(isPermissionExpressionSatisfied({capability: 'roles.manage', roles: ['manager']}, gate)).toBe(false);
    });

    test('a bypass level passes an allow-listed capability it holds', () => {
        const gate = evaluationContext({
            isBypass: true,
            userRole: null,
            hasCapability: (key) => key === 'roles.manage',
        });

        expect(isPermissionExpressionSatisfied({capability: 'roles.manage', roles: ['manager']}, gate)).toBe(true);
    });

    test('a missing capability flag denies even when the level is allow-listed', () => {
        const gate = evaluationContext({userRole: 'manager'});

        expect(isPermissionExpressionSatisfied({capability: 'roles.manage', roles: ['manager']}, gate)).toBe(false);
    });
});

describe('deleting something together with what is in it', () => {
    const allowing = (...resources: CrudResourceKey[]) => (resource: CrudResourceKey, action: number) =>
        action === PermissionAction.DELETE && resources.includes(resource);

    test('an event needs the permission for its reservations, from either page', () => {
        expect(canDeleteEvent(allowing('events'))).toBe(false);
        expect(canDeleteEvent(allowing('reservations'))).toBe(false);
        expect(canDeleteEvent(allowing('events', 'reservations'))).toBe(true);
        expect(canDeleteEvent(allowing('events', 'schedule'))).toBe(true);
    });

    test('a venue needs the permission for everything in it', () => {
        const all: CrudResourceKey[] = ['venues', 'events', 'floors', 'tables', 'reservations'];

        expect(canDeleteVenue(allowing(...all))).toBe(true);
        all.forEach((missing) => expect(canDeleteVenue(allowing(...all.filter((resource) => resource !== missing)))).toBe(false));
    });
});

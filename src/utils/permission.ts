import type {CapabilityKey, CapabilityMap, CrudResourceKey, UserRole} from '@/types/firestore';

/**
 * Bitmask CRUD permission actions.
 *
 * Every CRUD resource (venues, floors, tables, events, reservations, schedule, staff)
 * stores a 4-bit mask on a role; each bit answers one question:
 * can the role READ / CREATE / UPDATE / DELETE that resource?
 *
 * - `ALL = 15` is the convenience mask for "every action".
 * - Values are derived, never stored as required inputs (the role form works
 *   with checkboxes; the numeric mask is an informational caption only).
 */
export const PermissionAction = {
    READ: 1,
    CREATE: 2,
    UPDATE: 4,
    DELETE: 8,
    ALL: 15,
} as const;

export type PermissionActionValue = (typeof PermissionAction)[keyof typeof PermissionAction];

/** The four individual CRUD bits, in ascending order. */
export const CRUD_ACTION_BITS: readonly PermissionActionValue[] = [
    PermissionAction.READ,
    PermissionAction.CREATE,
    PermissionAction.UPDATE,
    PermissionAction.DELETE,
];

/**
 * The single centralized bitmask check.
 *
 * `required` may be a single bit (READ/CREATE/UPDATE/DELETE) or the
 * convenience `ALL` mask (exact match on 15).
 */
export function hasPermission(userMask: number, required: PermissionActionValue): boolean {
    if (required === PermissionAction.ALL) {
        return userMask === PermissionAction.ALL;
    }

    return (userMask & required) === required;
}

type CanCheck = (resource: CrudResourceKey, action: PermissionActionValue) => boolean;

/** Deleting an event takes its reservations along, so it needs the permission for both. */
export function canDeleteEvent(can: CanCheck): boolean {
    return can('events', PermissionAction.DELETE)
        && (can('reservations', PermissionAction.DELETE) || can('schedule', PermissionAction.DELETE));
}

/** Deleting a venue takes its events, floors, tables and reservations along. */
export function canDeleteVenue(can: CanCheck): boolean {
    return can('venues', PermissionAction.DELETE) && can('floors', PermissionAction.DELETE)
        && can('tables', PermissionAction.DELETE) && canDeleteEvent(can);
}

/** Counts how many of the four CRUD bits are set in a mask (popcount over 0..15). */
export function actionCount(mask: number): number {
    let count = 0;

    for (const bit of CRUD_ACTION_BITS) {
        if ((mask & bit) === bit) {
            count += 1;
        }
    }

    return count;
}

/** Whether a mask grants at least one action. */
export function maskHasAny(mask: number): boolean {
    return mask !== 0;
}

/**
 * The single centralized capability check.
 *
 * Capabilities are plain boolean flags (dashboard.view, activityLogs.view,
 * floorPreview.view, analytics.view, roles.manage) — NOT bitmasks, so there is
 * no partial-grant notion: the key is either on or off.
 *
 * Fail-closed by design:
 * - a missing map (`undefined` / `null`) denies everything,
 * - a missing key denies,
 * - only an explicit `true` grants.
 *
 * The strict `=== true` comparison is deliberate: a legacy/hand-written role
 * document storing a truthy-but-not-boolean value (e.g. `"true"` or `1`)
 * must never be treated as granted.
 */
export function hasCapability(
    capabilities: CapabilityMap | undefined | null,
    key: CapabilityKey
): boolean {
    return capabilities?.[key] === true;
}

/**
 * One element of an OR-expression: either a CRUD bit or a capability flag.
 *
 * This is the shared vocabulary between `PermissionGuard`'s `any` prop and
 * `NavItemGate`'s `'any'` variant, so a route and its drawer entry can be
 * written from the SAME expression and cannot drift apart.
 *
 * `roles` mirrors `PermissionGuard`'s `roles` allow-list and is meaningful for
 * a capability only (the rules authorize a capability-backed write surface by
 * `users.role` ENUM, not by the flag alone).
 */
export type PermissionExpression =
    | {resource: CrudResourceKey; action: PermissionActionValue}
    | {capability: CapabilityKey; roles?: UserRole[]};

/**
 * The permission facts a shared gate evaluation needs.
 *
 * Declared structurally rather than imported, so this bottom-layer utility
 * never depends upward on `@/hooks/`: `usePermissionGate()`'s `PermissionGate`
 * satisfies the shape as-is, letting the route guard, the nav drawer and the
 * settings hub share ONE fail-closed evaluator without importing each other.
 */
export type PermissionEvaluationContext = {
    isBypass: boolean;
    userRole: UserRole | null;
    can: (resource: CrudResourceKey, action: PermissionActionValue) => boolean;
    hasCapability: (key: CapabilityKey) => boolean;
};

/**
 * Checks a capability entry's optional `roles` allow-list against the resolved
 * level.
 *
 * Bypass levels are organization administrators and always pass (the
 * allow-list never locks an admin out of its own surface); a missing/other
 * level denies (fail-closed). Shared by `PermissionGuard`, `navGating` and
 * `settingsGates` so the three can never drift apart.
 */
export function isRoleAllowed(
    roles: readonly UserRole[] | undefined,
    permissions: Pick<PermissionEvaluationContext, 'isBypass' | 'userRole'>
): boolean {
    return roles === undefined
        || permissions.isBypass
        || (permissions.userRole !== null && roles.includes(permissions.userRole));
}

/**
 * Evaluates one element of an OR-expression — `PermissionGuard`'s `any` prop,
 * `NavItemGate`'s and `SettingsGate`'s `'any'` variant.
 *
 * The single fail-closed evaluator shared by the route guard, the nav drawer
 * and the settings hub: a capability entry may carry a `roles` allow-list
 * ANDed on top of its flag; a CRUD entry ignores `roles` (the allow-list
 * exists for the surfaces the rules authorize by ENUM, which are
 * capability-backed).
 */
export function isPermissionExpressionSatisfied(
    entry: PermissionExpression,
    permissions: PermissionEvaluationContext
): boolean {
    if ('capability' in entry) {
        return permissions.hasCapability(entry.capability) && isRoleAllowed(entry.roles, permissions);
    }

    return permissions.can(entry.resource, entry.action);
}

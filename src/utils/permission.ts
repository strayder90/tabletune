/**
 * Bitmask CRUD permission actions.
 *
 * Every CRUD resource (venues, floors, tables, events, reservations, staff)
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

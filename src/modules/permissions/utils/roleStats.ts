import type {AppUser, CapabilityMap, CrudPermissionMap, Permission, Role} from '@/types/firestore';
import type {CrudRowDef, CapRowDef, GroupSelectionStats, RoleStats} from '@/modules/permissions/types';
import {CRUD_ACTION_BITS, actionCount} from '@/utils/permission';
import type {PermissionActionValue} from '@/utils/permission';

/**
 * Derives the group-header checkbox state (all / partial / counts) for one
 * permission group from the CURRENT form values. Pure — shared by
 * `PermissionGroupCard` so the count/indeterminate logic lives in one place.
 *
 * A group is "fully selected" when every VISIBLE CRUD bit is set on every CRUD
 * row and every capability row is enabled. `visibleActions` defaults to all
 * four CRUD bits, which makes `visibleMask === 15` and preserves the historic
 * all-bits behavior (`(mask & 15) === 15` is equivalent to `mask === 15`).
 */
export function deriveGroupSelectionStats(
    permissions: CrudPermissionMap,
    capabilities: CapabilityMap,
    crudRows: CrudRowDef[],
    capRows: CapRowDef[],
    visibleActions: readonly PermissionActionValue[] = CRUD_ACTION_BITS
): GroupSelectionStats {
    const visibleMask = visibleActions.reduce<number>((acc, bit) => acc | bit, 0);

    let selectedCount = 0;
    let totalCount = 0;
    let allChecked = true;

    for (const row of crudRows) {
        const mask = permissions[row.key] ?? 0;

        selectedCount += actionCount(mask & visibleMask);
        totalCount += visibleActions.length;

        if ((mask & visibleMask) !== visibleMask) {
            allChecked = false;
        }
    }

    for (const row of capRows) {
        const enabled = capabilities[row.key] === true;

        if (enabled) {
            selectedCount += 1;
        }

        totalCount += 1;

        if (!enabled) {
            allChecked = false;
        }
    }

    const hasRows = totalCount > 0;

    return {
        selectedCount,
        totalCount,
        allChecked: hasRows && allChecked,
        partial: selectedCount > 0 && selectedCount < totalCount,
    };
}

/**
 * Counts users assigned to a role.
 *
 * Every role is organization-owned and assigned through the additive
 * `AppUser.roleId` field. The legacy `AppUser.role` enum is the coarse
 * authorization pivot (venue_owner / manager / ...) and is never used as an
 * assignment signal for role documents.
 */
export function countRoleAssignments(users: AppUser[], role: Role): number {
    return users.filter((user) => user.roleId === role.id).length;
}

/**
 * Counts the actionable permissions of a role: enabled CRUD actions (popcount
 * of every resource mask) + enabled capability flags.
 */
export function countRoleActions(role: Role): number {
    let total = 0;

    // Legacy/custom role docs may lack the `permissions`/`capabilities` maps
    // (see `normalizeRoleDoc` in the roles service). Guard before iterating so
    // a missing field renders 0 actions instead of crashing RoleCard.
    for (const mask of Object.values(role.permissions ?? {})) {
        total += actionCount(mask ?? 0);
    }

    for (const enabled of Object.values(role.capabilities ?? {})) {
        if (enabled) {
            total += 1;
        }
    }

    return total;
}

/**
 * Derives the summary stats rendered by the stat cards.
 *
 * `defaultRoles` are the seeded per-organization defaults (Manager / Hostess /
 * Staff — marked via `Role.kind`); `customRoles` counts any role document
 * without a kind (0 in the fixed-three-role model — kept for defensive
 * reporting against legacy docs). Both are organization-owned.
 */
export function deriveRoleStats(roles: Role[], permissions: Permission[], users: AppUser[]): RoleStats {
    const usersPerRole: Record<string, number> = {};

    for (const role of roles) {
        usersPerRole[role.id] = countRoleAssignments(users, role);
    }

    return {
        totalRoles: roles.length,
        defaultRoles: roles.filter((role) => role.kind !== undefined).length,
        customRoles: roles.filter((role) => role.kind === undefined).length,
        totalPermissions: permissions.length,
        usersPerRole,
    };
}

/**
 * Case-insensitive role filter on name + description.
 */
export function filterRolesBySearch(roles: Role[], query: string): Role[] {
    const q = query.trim().toLowerCase();

    if (!q) {
        return roles;
    }

    return roles.filter((role) => (
        role.name.toLowerCase().includes(q) || role.description.toLowerCase().includes(q)
    ));
}

/**
 * Case-insensitive permission filter on name + description.
 *
 * Accepts any object exposing `name`/`description` so the read-only catalog
 * can filter its constants-driven display rows too.
 */
export function filterPermissionsBySearch<T extends Pick<Permission, 'name' | 'description'>>(
    permissions: T[],
    query: string
): T[] {
    const q = query.trim().toLowerCase();

    if (!q) {
        return permissions;
    }

    return permissions.filter((permission) => (
        permission.name.toLowerCase().includes(q) || permission.description.toLowerCase().includes(q)
    ));
}

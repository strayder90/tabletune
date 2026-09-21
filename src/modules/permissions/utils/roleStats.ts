import type {AppUser, Permission, Role} from '@/types/firestore';
import type {GroupSelectionStats, RoleStats} from '@/modules/permissions/types';

/**
 * Derives the master-checkbox state for a permission group from the currently
 * selected permission ids. Pure — shared by PermissionGroupCard so the
 * count/indeterminate logic lives in one place.
 */
export function deriveGroupSelectionStats(
    checkedIds: string[],
    permissions: Array<Pick<Permission, 'id' | 'name' | 'description'>>
): GroupSelectionStats {
    const selectedCount = permissions.filter((permission) => checkedIds.includes(permission.id)).length;
    const totalCount = permissions.length;
    const allChecked = totalCount > 0 && selectedCount === totalCount;
    const partial = selectedCount > 0 && selectedCount < totalCount;

    return {selectedCount, totalCount, allChecked, partial};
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
 * Derives the summary stats rendered by the stat cards.
 *
 * `defaultRoles` are the seeded per-organization defaults (Manager / Hostess /
 * Staff — marked via `Role.kind`); `customRoles` are roles created by the
 * organization. Both are organization-owned with the same capabilities; the
 * split is informational only.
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
 * can filter its constants-fallback shape too.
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

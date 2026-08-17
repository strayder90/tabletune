import type {AppUser, Permission, Role} from '@/types/firestore';
import type {RoleStats} from '@/modules/permissions/types';

/**
 * Counts users assigned to a role.
 *
 * System roles are assigned via the legacy `AppUser.role` field; custom roles
 * are assigned via the additive `AppUser.roleId` field.
 */
export function countRoleAssignments(users: AppUser[], role: Role): number {
    return users.filter((user) => (
        role.type === 'system' ? user.role === role.id : user.roleId === role.id
    )).length;
}

/**
 * Derives the summary stats rendered by the stat cards.
 */
export function deriveRoleStats(roles: Role[], permissions: Permission[], users: AppUser[]): RoleStats {
    const usersPerRole: Record<string, number> = {};

    for (const role of roles) {
        usersPerRole[role.id] = countRoleAssignments(users, role);
    }

    return {
        totalRoles: roles.length,
        systemRoles: roles.filter((role) => role.type === 'system').length,
        customRoles: roles.filter((role) => role.type === 'custom').length,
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

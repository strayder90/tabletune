import {STAFF_ROLE_LABELS} from '@modules/staff/types';
import type {CreateStaffInput, StaffMember, StaffRole} from '@modules/staff/types';
import {hasPermission, PermissionAction} from '@/utils/permission';
import type {PermissionGate} from '@/hooks/permissions.hooks';
import type {Role} from '@/types/firestore';

const VENUE_WRITE_ACTIONS = [PermissionAction.CREATE, PermissionAction.UPDATE, PermissionAction.DELETE];

type RoleOfMember = Pick<StaffMember, 'role' | 'customRole'>;

/** What role fields and filters hold: a `StaffRole`, or the id of a custom role. */
export function getRoleKey({role, customRole}: RoleOfMember): string {
    return customRole?.id ?? role;
}

export function getRoleName({role, customRole}: RoleOfMember): string {
    return customRole?.name ?? STAFF_ROLE_LABELS[role];
}

/** How a chosen role is stored. */
export function toRoleAssignment(key: string): Pick<CreateStaffInput, 'role' | 'roleId'> {
    return Object.hasOwn(STAFF_ROLE_LABELS, key) ? {role: key as StaffRole} : {role: 'staff', roleId: key};
}

/** Whether the signed-in person may give this role to somebody. Mirrors `mayAssignRole` in firestore.rules. */
export function mayAssignRole(
    {kind, permissions}: Pick<Role, 'kind' | 'permissions'>,
    {isBypass, userRole, can}: Pick<PermissionGate, 'isBypass' | 'userRole' | 'can'>
): boolean {
    if (isBypass) return true;

    if (kind === 'manager' && userRole !== 'manager') return false;

    return VENUE_WRITE_ACTIONS.every((action) => !hasPermission(permissions.venues ?? 0, action) || can('venues', action));
}

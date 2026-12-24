import type {PermissionGroupId, Role} from '@/types/firestore';
import {CAPABILITY_DEFS, CRUD_RESOURCE_DEFS, permissionGroupMeta} from '@/modules/permissions/constants/roleCatalog';
import {hasCapability, hasPermission, PermissionAction} from '@/utils/permission';

/** One thing a role can or cannot do, worded like the switch in the role form. */
export interface PermissionRow {
    id: string;
    groupId: PermissionGroupId;
    label: string;
    /** With its group, so a search for "tables" or "delete" finds it. */
    name: string;
    description: string;
    isAllowed: (role: Role) => boolean;
}

const ACTIONS = [
    {id: 'view', label: 'Can view', bit: PermissionAction.READ},
    {id: 'create', label: 'Can create', bit: PermissionAction.CREATE},
    {id: 'update', label: 'Can update', bit: PermissionAction.UPDATE},
    {id: 'delete', label: 'Can delete', bit: PermissionAction.DELETE},
];

export const PERMISSION_ROWS: readonly PermissionRow[] = [
    ...CRUD_RESOURCE_DEFS.flatMap(({key, groupId}) => ACTIONS
        // Only the owner can change a venue, so the role form offers no more than viewing it.
        .filter(({bit}) => key !== 'venues' || bit === PermissionAction.READ)
        .map(({id, label, bit}): PermissionRow => ({
            id: `${key}.${id}`,
            groupId,
            label,
            name: `${permissionGroupMeta[groupId].label} ${label}`,
            description: '',
            isAllowed: (role) => hasPermission(role.permissions?.[key] ?? 0, bit),
        }))),
    ...CAPABILITY_DEFS.map(({key, groupId, name, description}): PermissionRow => ({
        id: key,
        groupId,
        label: name,
        name: `${permissionGroupMeta[groupId].label} ${name}`,
        description,
        isAllowed: (role) => hasCapability(role.capabilities, key),
    })),
];

/** Whether some of the roles may do this and others may not. */
export function rolesDiffer({isAllowed}: PermissionRow, roles: Role[]): boolean {
    return new Set(roles.map(isAllowed)).size > 1;
}

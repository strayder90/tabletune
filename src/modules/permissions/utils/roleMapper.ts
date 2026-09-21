import type {Role, UpdateRoleInput} from '@/types/firestore';
import type {RoleFormValues} from '@/modules/permissions/forms/roleFormSchema';
import {PermissionAction, hasPermission} from '@/utils/permission';

/** Checkbox state derived from a 4-bit mask — the inverse of `checkedToMask`. */
export interface CrudCheckedState {
    read: boolean;
    create: boolean;
    update: boolean;
    delete: boolean;
}

/**
 * Maps a Firestore role to form values (edit prefill).
 */
export function roleToFormValues(role: Role): RoleFormValues {
    return {
        name: role.name,
        description: role.description,
        permissions: {...role.permissions},
        capabilities: {...role.capabilities},
    };
}

/**
 * Maps form values to an update payload.
 *
 * Every role is organization-owned, so names are always editable.
 */
export function formToRoleUpdate(
    values: RoleFormValues,
    userId: string | null | undefined
): UpdateRoleInput {
    return {
        name: values.name.trim(),
        description: values.description.trim(),
        permissions: {...values.permissions},
        capabilities: {...values.capabilities},
        updatedBy: userId ?? undefined,
    };
}

/** Derives the per-action checkbox state from a 4-bit mask. */
export function maskToChecked(mask: number): CrudCheckedState {
    return {
        read: hasPermission(mask, PermissionAction.READ),
        create: hasPermission(mask, PermissionAction.CREATE),
        update: hasPermission(mask, PermissionAction.UPDATE),
        delete: hasPermission(mask, PermissionAction.DELETE),
    };
}

/** Builds a 4-bit mask from per-action checkbox state. */
export function checkedToMask(state: CrudCheckedState): number {
    return (
        (state.read ? PermissionAction.READ : 0) |
        (state.create ? PermissionAction.CREATE : 0) |
        (state.update ? PermissionAction.UPDATE : 0) |
        (state.delete ? PermissionAction.DELETE : 0)
    );
}

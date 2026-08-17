import type {CreateRoleInput, Role, UpdateRoleInput} from '@/types/firestore';
import type {RoleFormValues} from '@/modules/permissions/forms/roleFormSchema';

/**
 * Maps a Firestore role to form values (edit prefill).
 */
export function roleToFormValues(role: Role): RoleFormValues {
    return {
        name: role.name,
        description: role.description,
        permissionIds: [...role.permissions],
    };
}

/**
 * Maps form values to a create payload for a custom role.
 */
export function formToRoleInput(values: RoleFormValues, organizationId: string, userId: string | null | undefined): CreateRoleInput {
    return {
        name: values.name.trim(),
        description: values.description.trim(),
        permissions: [...values.permissionIds],
        organizationId,
        createdBy: userId ?? undefined,
    };
}

/**
 * Maps form values to an update payload.
 *
 * System role names are locked — callers may opt out of persisting `name`.
 */
export function formToRoleUpdate(
    values: RoleFormValues,
    userId: string | null | undefined,
    options: {includeName?: boolean} = {}
): UpdateRoleInput {
    const data: UpdateRoleInput = {
        description: values.description.trim(),
        permissions: [...values.permissionIds],
        updatedBy: userId ?? undefined,
    };

    if (options.includeName !== false) {
        data.name = values.name.trim();
    }

    return data;
}

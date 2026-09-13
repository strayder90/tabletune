import {useCallback, useLayoutEffect} from 'react';
import {useForm} from 'react-hook-form';

import {zodResolver} from '@/utils/zodResolver';
import type {Permission, Role} from '@/types/firestore';
import {roleFormSchema, DEFAULT_ROLE_FORM_VALUES} from '@/modules/permissions/forms/roleFormSchema';
import type {RoleFormValues} from '@/modules/permissions/forms/roleFormSchema';
import {roleToFormValues} from '@/modules/permissions/utils/roleMapper';

type GroupablePermission = Pick<Permission, 'id' | 'name' | 'description'>;

interface UseRoleFormParams {
    open: boolean;
    role: Role | null;
}

/**
 * React Hook Form wiring for the role form dialog.
 *
 * Resets synchronously (useLayoutEffect) on open so the create-form never
 * flashes while an edit dialog opens, matching the project edit-dialog pattern.
 */
export function useRoleForm({open, role}: UseRoleFormParams) {
    const {
        register,
        handleSubmit,
        watch,
        setValue,
        reset,
        formState: {errors, isDirty},
    } = useForm<RoleFormValues>({
        resolver: zodResolver(roleFormSchema),
        defaultValues: DEFAULT_ROLE_FORM_VALUES,
    });

    useLayoutEffect(() => {
        if (open) {
            reset(role ? roleToFormValues(role) : DEFAULT_ROLE_FORM_VALUES);
        }
    }, [open, role, reset]);

    const permissionIds = watch('permissionIds');
    const name = watch('name');

    const isPermissionChecked = useCallback(
        (permissionId: string): boolean => permissionIds.includes(permissionId),
        [permissionIds]
    );

    const togglePermission = useCallback(
        (permissionId: string): void => {
            const next = isPermissionChecked(permissionId)
                ? permissionIds.filter((id) => id !== permissionId)
                : [...permissionIds, permissionId];

            setValue('permissionIds', next, {shouldDirty: true, shouldValidate: true});
        },
        [permissionIds, isPermissionChecked, setValue]
    );

    const isGroupChecked = useCallback(
        (permissions: GroupablePermission[]): boolean => (
            permissions.length > 0 && permissions.every((permission) => permissionIds.includes(permission.id))
        ),
        [permissionIds]
    );

    const isGroupPartial = useCallback(
        (permissions: GroupablePermission[]): boolean => {
            const selected = permissions.filter((permission) => permissionIds.includes(permission.id)).length;

            return selected > 0 && selected < permissions.length;
        },
        [permissionIds]
    );

    const toggleGroup = useCallback(
        (permissions: GroupablePermission[]): void => {
            const allSelected = isGroupChecked(permissions);
            const groupIds = permissions.map((permission) => permission.id);

            const next = allSelected
                ? permissionIds.filter((id) => !groupIds.includes(id))
                : Array.from(new Set([...permissionIds, ...groupIds]));

            setValue('permissionIds', next, {shouldDirty: true, shouldValidate: true});
        },
        [permissionIds, isGroupChecked, setValue]
    );

    const groupCounts = useCallback(
        (permissions: GroupablePermission[]): {selected: number; total: number} => ({
            selected: permissions.filter((permission) => permissionIds.includes(permission.id)).length,
            total: permissions.length,
        }),
        [permissionIds]
    );

    return {
        register,
        handleSubmit,
        formState: {errors, isDirty},
        name,
        permissionIds,
        totalSelected: permissionIds.length,
        isPermissionChecked,
        togglePermission,
        isGroupChecked,
        isGroupPartial,
        toggleGroup,
        groupCounts,
    };
}

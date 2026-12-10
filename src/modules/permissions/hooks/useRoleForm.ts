import {useCallback, useLayoutEffect} from 'react';
import {useForm} from 'react-hook-form';

import {zodResolver} from '@/utils/zodResolver';
import type {CapabilityKey, CrudResourceKey, Role} from '@/types/firestore';
import {roleFormSchema, DEFAULT_ROLE_FORM_VALUES} from '@/modules/permissions/forms/roleFormSchema';
import type {RoleFormValues} from '@/modules/permissions/forms/roleFormSchema';
import {roleToFormValues} from '@/modules/permissions/utils/roleMapper';
import {CRUD_ACTION_BITS, PermissionAction, actionCount, hasPermission} from '@/utils/permission';
import type {PermissionActionValue} from '@/utils/permission';
import type {CapRowDef, CrudRowDef} from '@/modules/permissions/types';

interface UseRoleFormParams {
    open: boolean;
    role: Role | null;
}

/**
 * React Hook Form wiring for the role edit dialog.
 *
 * Resets synchronously (useLayoutEffect) on open so the edit form never
 * flashes stale values between dialog opens, matching the project
 * edit-dialog pattern. Exposes mask-aware CRUD toggles (one bit per action +
 * an All toggle) and boolean capability toggles.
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

    const permissions = watch('permissions');
    const capabilities = watch('capabilities');
    const name = watch('name');

    const isCrudChecked = useCallback(
        (resource: CrudResourceKey, action: PermissionActionValue): boolean =>
            hasPermission(permissions[resource] ?? 0, action),
        [permissions]
    );

    const isCrudAll = useCallback(
        (resource: CrudResourceKey): boolean => (permissions[resource] ?? 0) === PermissionAction.ALL,
        [permissions]
    );

    const isCrudPartial = useCallback(
        (resource: CrudResourceKey): boolean => {
            const mask = permissions[resource] ?? 0;

            return mask > 0 && mask !== PermissionAction.ALL;
        },
        [permissions]
    );

    const toggleCrudAction = useCallback(
        (resource: CrudResourceKey, action: PermissionActionValue): void => {
            const current = permissions[resource] ?? 0;
            const next = hasPermission(current, action) ? current & ~action : current | action;

            setValue(`permissions.${resource}`, next, {shouldDirty: true, shouldValidate: true});
        },
        [permissions, setValue]
    );

    const toggleCrudAll = useCallback(
        (resource: CrudResourceKey): void => {
            const current = permissions[resource] ?? 0;
            const next = current === PermissionAction.ALL ? 0 : PermissionAction.ALL;

            setValue(`permissions.${resource}`, next, {shouldDirty: true, shouldValidate: true});
        },
        [permissions, setValue]
    );

    const isCapabilityChecked = useCallback(
        (capability: CapabilityKey): boolean => capabilities[capability] === true,
        [capabilities]
    );

    const toggleCapability = useCallback(
        (capability: CapabilityKey): void => {
            // Capability keys contain dots (e.g. `dashboard.view`), which React
            // Hook Form would read as nested paths — update the whole object
            // instead of a `capabilities.${key}` path.
            setValue(
                'capabilities',
                {...capabilities, [capability]: !(capabilities[capability] === true)},
                {shouldDirty: true, shouldValidate: true}
            );
        },
        [capabilities, setValue]
    );

    const isGroupChecked = useCallback(
        (
            crudRows: CrudRowDef[],
            capRows: CapRowDef[],
            visibleActions: readonly PermissionActionValue[] = CRUD_ACTION_BITS
        ): boolean => {
            const visibleMask = visibleActions.reduce<number>((acc, bit) => acc | bit, 0);
            const allCrud = crudRows.every((row) => ((permissions[row.key] ?? 0) & visibleMask) === visibleMask);
            const allCaps = capRows.every((row) => capabilities[row.key] === true);

            return (crudRows.length + capRows.length) > 0 && allCrud && allCaps;
        },
        [permissions, capabilities]
    );

    const isGroupPartial = useCallback(
        (
            crudRows: CrudRowDef[],
            capRows: CapRowDef[],
            visibleActions: readonly PermissionActionValue[] = CRUD_ACTION_BITS
        ): boolean => {
            const visibleMask = visibleActions.reduce<number>((acc, bit) => acc | bit, 0);
            let selected = 0;
            let total = 0;

            for (const row of crudRows) {
                selected += actionCount((permissions[row.key] ?? 0) & visibleMask);
                total += visibleActions.length;
            }

            for (const row of capRows) {
                if (capabilities[row.key] === true) {
                    selected += 1;
                }

                total += 1;
            }

            return selected > 0 && selected < total;
        },
        [permissions, capabilities]
    );

    const toggleGroup = useCallback(
        (
            crudRows: CrudRowDef[],
            capRows: CapRowDef[],
            visibleActions: readonly PermissionActionValue[] = CRUD_ACTION_BITS
        ): void => {
            const visibleMask = visibleActions.reduce<number>((acc, bit) => acc | bit, 0);
            // Restricted groups preserve hidden CRUD bits: only visible bits are
            // added/cleared (bitwise OR/AND-NOT). When visibleMask is 15 (default),
            // this is identical to the historic ALL/0 behavior.
            const nextAll = !isGroupChecked(crudRows, capRows, visibleActions);

            for (const row of crudRows) {
                const current = permissions[row.key] ?? 0;
                const next = nextAll ? (current | visibleMask) : (current & ~visibleMask);

                setValue(`permissions.${row.key}`, next, {
                    shouldDirty: true,
                    shouldValidate: true,
                });
            }

            setValue(
                'capabilities',
                {
                    ...capabilities,
                    ...Object.fromEntries(capRows.map((row) => [row.key, nextAll])),
                },
                {shouldDirty: true, shouldValidate: true}
            );
        },
        [isGroupChecked, permissions, capabilities, setValue]
    );

    const groupCounts = useCallback(
        (
            crudRows: CrudRowDef[],
            capRows: CapRowDef[],
            visibleActions: readonly PermissionActionValue[] = CRUD_ACTION_BITS
        ): {selected: number; total: number} => {
            const visibleMask = visibleActions.reduce<number>((acc, bit) => acc | bit, 0);
            let selected = 0;
            let total = 0;

            for (const row of crudRows) {
                selected += actionCount((permissions[row.key] ?? 0) & visibleMask);
                total += visibleActions.length;
            }

            for (const row of capRows) {
                if (capabilities[row.key] === true) {
                    selected += 1;
                }

                total += 1;
            }

            return {selected, total};
        },
        [permissions, capabilities]
    );

    /**
     * Counts all stored CRUD bits (including hidden venue write bits) plus enabled
     * capabilities, independent of the per-group visible-action filtering.
     */
    const totalSelected = useCallback(
        (): number => {
            let total = 0;

            for (const mask of Object.values(permissions)) {
                total += actionCount(mask ?? 0);
            }

            for (const enabled of Object.values(capabilities)) {
                if (enabled === true) {
                    total += 1;
                }
            }

            return total;
        },
        [permissions, capabilities]
    );

    return {
        register,
        handleSubmit,
        formState: {errors, isDirty},
        name,
        permissions,
        capabilities,
        isCrudChecked,
        isCrudAll,
        isCrudPartial,
        toggleCrudAction,
        toggleCrudAll,
        isCapabilityChecked,
        toggleCapability,
        isGroupChecked,
        isGroupPartial,
        toggleGroup,
        groupCounts,
        totalSelected,
    };
}

import {useCallback, useState} from 'react';

import {useAppSelector} from '@redux/hooks';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {useUpdateRole} from '@/hooks/roles.hooks';
import {getErrorMessage} from '@/modules/app/utils/errorMessages';
import type {Role} from '@/types/firestore';
import type {RoleFormValues} from '@/modules/permissions/forms/roleFormSchema';
import {formToRoleUpdate} from '@/modules/permissions/utils/roleMapper';
import type {PermissionsCrudReturn} from '@/modules/permissions/types';

/**
 * Dialog state + update-mutation orchestrator for the Roles & Permissions
 * page.
 *
 * The roles model is FIXED at exactly three per-organization defaults
 * (Manager / Hostess / Staff) with permission-edit only — there is no create /
 * delete / duplicate flow, so this hook only wires the edit dialog.
 * Edit-target stays alive during the dialog exit animation (prevents a blank
 * form flash) and is cleared once the success handler fires.
 */
export function usePermissionsCrud(
    roles: Role[] | undefined
): PermissionsCrudReturn {
    const user = useAppSelector(selectUser);
    const updateMutation = useUpdateRole();

    // ── Dialog state ──
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [editTarget, setEditTarget] = useState<Role | null>(null);

    // ── Error state ──
    const [formError, setFormError] = useState<string | null>(null);

    const openEditForm = useCallback((role: Role) => {
        setFormError(null);
        setEditTarget(role);
        setIsFormOpen(true);
    }, []);

    const closeForm = useCallback(() => {
        setIsFormOpen(false);
        // Keep editTarget during exit animation — prevents form flash.
        setFormError(null);
    }, []);

    // ── Submit handler ──

    const handleSubmit = useCallback(
        (values: RoleFormValues, onSuccess?: () => void) => {
            setFormError(null);

            if (!editTarget) {
                setFormError('No role selected.');

                return;
            }

            // Case-insensitive duplicate name check against the visible roles,
            // excluding the role being edited.
            const duplicate = (roles ?? []).some(
                (role) => (
                    role.id !== editTarget.id &&
                    role.name.toLowerCase() === values.name.trim().toLowerCase()
                )
            );

            if (duplicate) {
                setFormError('A role with this name already exists.');

                return;
            }

            const data = formToRoleUpdate(values, user?.uid);

            updateMutation.mutate(
                {roleId: editTarget.id, data},
                {
                    onSuccess: () => {
                        setIsFormOpen(false);
                        // Keep editTarget during the exit animation.
                        onSuccess?.();
                    },
                    onError: (error) => {
                        setFormError(getErrorMessage(error));
                    },
                }
            );
        },
        [roles, editTarget, user?.uid, updateMutation]
    );

    return {
        isFormOpen,
        editTarget,
        formError,
        isSubmitting: updateMutation.isPending,
        openEditForm,
        closeForm,
        handleSubmit,
    };
}

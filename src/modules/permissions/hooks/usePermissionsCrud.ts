import {useCallback, useState} from 'react';

import {useAppSelector} from '@redux/hooks';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {useCreateRole, useDeleteRole, useUpdateRole} from '@/hooks/roles.hooks';
import type {Role} from '@/types/firestore';
import type {RoleFormValues} from '@/modules/permissions/forms/roleFormSchema';
import {formToRoleFields, formToRoleUpdate} from '@/modules/permissions/utils/roleMapper';
import type {PermissionsCrudReturn} from '@/modules/permissions/types';
import {toShownError} from '@utils/errors/appError';
import type {ShownError} from '@utils/errors/types';

/**
 * Dialog state and mutations of the Roles & Permissions page. An open form
 * without an edit target creates a custom role.
 *
 * Edit-target stays alive during the dialog exit animation, which prevents a
 * blank form flash.
 */
export function usePermissionsCrud(
    roles: Role[] | undefined,
    orgId: string | null
): PermissionsCrudReturn {
    const user = useAppSelector(selectUser);
    const createMutation = useCreateRole();
    const updateMutation = useUpdateRole();
    const deleteMutation = useDeleteRole();

    // ── Dialog state ──
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [editTarget, setEditTarget] = useState<Role | null>(null);

    // ── Error state ──
    const [formError, setFormError] = useState<ShownError | null>(null);

    const openForm = useCallback((role: Role | null) => {
        setFormError(null);
        setEditTarget(role);
        setIsFormOpen(true);
    }, []);
    const openCreateForm = useCallback(() => openForm(null), [openForm]);

    const closeForm = useCallback(() => {
        setIsFormOpen(false);
        // Keep editTarget during exit animation — prevents form flash.
        setFormError(null);
    }, []);

    // ── Submit handler ──

    const handleSubmit = useCallback(
        (values: RoleFormValues, onSuccess?: () => void) => {
            setFormError(null);

            if (!isFormOpen || !orgId) {
                setFormError('No role selected.');

                return;
            }

            // Case-insensitive duplicate name check against the visible roles,
            // excluding the role being edited.
            const duplicate = (roles ?? []).some(
                (role) => (
                    role.id !== editTarget?.id &&
                    role.name.toLowerCase() === values.name.trim().toLowerCase()
                )
            );

            if (duplicate) {
                setFormError('A role with this name already exists.');

                return;
            }

            const callbacks = {
                onSuccess: () => {
                    setIsFormOpen(false);
                    // Keep editTarget during the exit animation.
                    onSuccess?.();
                },
                onError: (error: Error) => setFormError(toShownError(error, editTarget ? 'save-role' : 'create-role')),
            };

            if (editTarget) {
                updateMutation.mutate({roleId: editTarget.id, data: formToRoleUpdate(values, user?.uid)}, callbacks);
            } else {
                createMutation.mutate({...formToRoleFields(values), organizationId: orgId, createdBy: user?.uid ?? null}, callbacks);
            }
        },
        [roles, orgId, isFormOpen, editTarget, user?.uid, createMutation, updateMutation]
    );

    const handleDelete = useCallback(
        (onSuccess: () => void) => {
            if (!editTarget || !orgId) return;

            setFormError(null);
            deleteMutation.mutate({roleId: editTarget.id, orgId}, {
                onSuccess,
                onError: (error) => setFormError(toShownError(error, 'delete-role')),
            });
        },
        [editTarget, orgId, deleteMutation]
    );

    return {
        isFormOpen,
        editTarget,
        formError,
        isSubmitting: createMutation.isPending || updateMutation.isPending,
        isDeleting: deleteMutation.isPending,
        openCreateForm,
        openEditForm: openForm,
        closeForm,
        handleSubmit,
        handleDelete,
    };
}

import {useCallback, useMemo, useState} from 'react';

import {useAppSelector} from '@redux/hooks';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {useCreateRole, useUpdateRole, useDeleteRole} from '@/hooks/roles.hooks';
import {getErrorMessage} from '@/modules/app/utils/errorMessages';
import type {AppUser, Role} from '@/types/firestore';
import type {RoleFormValues} from '@/modules/permissions/forms/roleFormSchema';
import {formToRoleInput, formToRoleUpdate} from '@/modules/permissions/utils/roleMapper';
import {countRoleAssignments} from '@/modules/permissions/utils/roleStats';
import type {DeleteRoleMode, PermissionsCrudReturn} from '@/modules/permissions/types';

/**
 * Role assignment predicate — users are assigned to an organization-owned role
 * through the additive `AppUser.roleId` field. There are no global system
 * roles anymore, so the legacy `AppUser.role` enum is no longer an assignment
 * signal for role documents (it remains the coarse rules pivot for
 * authorization, e.g. venue_owner / manager org access).
 */
function isRoleAssignedToUser(user: AppUser, role: Role): boolean {
    return user.roleId === role.id;
}

/**
 * Dialog state + mutation orchestrator for the Roles & Permissions page.
 *
 * Edit-target stays alive during the dialog exit animation (prevents the
 * create-form flash) and is cleared on create + successful mutation.
 * URL-driven navigation (PermissionsPage) nulls it only via openCreateForm /
 * openEditForm — success handlers fire the caller's onSuccess and leave the
 * edit target in place so the exit animation renders the last-used mode.
 */
export function usePermissionsCrud(
    orgId: string | undefined | null,
    roles: Role[] | undefined,
    users: AppUser[] | undefined,
    usersLoading: boolean,
    usersError: boolean
): PermissionsCrudReturn {
    const user = useAppSelector(selectUser);
    const createMutation = useCreateRole();
    const updateMutation = useUpdateRole();
    const deleteMutation = useDeleteRole();

    // ── Dialog state ──
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [editTarget, setEditTarget] = useState<Role | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<Role | null>(null);

    // ── Error state ──
    const [formError, setFormError] = useState<string | null>(null);
    const [mutationError, setMutationError] = useState<string | null>(null);

    const openCreateForm = useCallback(() => {
        setFormError(null);
        setEditTarget(null);
        setIsFormOpen(true);
    }, []);

    const openEditForm = useCallback((role: Role) => {
        setFormError(null);
        setEditTarget(role);
        setIsFormOpen(true);
    }, []);

    const closeForm = useCallback(() => {
        setIsFormOpen(false);
        // Keep editTarget during exit animation — prevents create-form flash.
        setFormError(null);
    }, []);

    // ── Delete blocking modes ──
    //
    // The users query gates delete confirmation: while it is pending or failed
    // we CANNOT prove a role is unassigned, so delete is blocked (TOCTOU guard —
    // never compute `confirm` from possibly-stale/empty users data).

    const deleteMode = useMemo<DeleteRoleMode | null>(() => {
        if (!deleteTarget) {
            return null;
        }

        if (usersLoading) {
            return 'checking';
        }

        if (usersError) {
            return 'unavailable';
        }

        const selfAssigned = (users ?? []).some(
            (appUser) => appUser.id === user?.uid && isRoleAssignedToUser(appUser, deleteTarget)
        );

        if (selfAssigned) {
            return 'self';
        }

        if (countRoleAssignments(users ?? [], deleteTarget) > 0) {
            return 'assigned';
        }

        return 'confirm';
    }, [deleteTarget, users, user?.uid, usersLoading, usersError]);

    const assignedDeleteCount = useMemo(
        () => (deleteTarget ? countRoleAssignments(users ?? [], deleteTarget) : 0),
        [deleteTarget, users]
    );

    // ── Submit handler ──

    const handleSubmit = useCallback(
        (values: RoleFormValues, onSuccess?: () => void) => {
            setFormError(null);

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

            if (editTarget) {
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

                return;
            }

            if (!orgId) {
                return;
            }

            const input = formToRoleInput(values, orgId, user?.uid);

            createMutation.mutate(input, {
                onSuccess: () => {
                    setIsFormOpen(false);
                    onSuccess?.();
                },
                onError: (error) => {
                    setFormError(getErrorMessage(error));
                },
            });
        },
        [roles, editTarget, orgId, user?.uid, updateMutation, createMutation]
    );

    // ── Delete handlers ──

    const openDeleteDialog = useCallback((role: Role) => {
        setDeleteTarget(role);
    }, []);

    const closeDeleteDialog = useCallback(() => {
        setDeleteTarget(null);
    }, []);

    const handleDeleteConfirm = useCallback((onSuccess?: () => void) => {
        if (!deleteTarget) {
            return;
        }

        // Re-verify the assignment state at confirm time — the mode may have
        // changed since the dialog opened (users data arrived or refreshed).
        // When it is no longer `confirm`, abort; the dialog already surfaces
        // the blocking state (checking / unavailable / assigned / self).
        if (deleteMode !== 'confirm') {
            return;
        }

        deleteMutation.mutate(deleteTarget.id, {
            onSuccess: () => {
                setDeleteTarget(null);
                onSuccess?.();
            },
            onError: (error) => {
                setMutationError(getErrorMessage(error));
            },
        });
    }, [deleteTarget, deleteMode, deleteMutation]);

    const clearMutationError = useCallback(() => {
        setMutationError(null);
    }, []);

    return {
        isFormOpen,
        editTarget,
        formError,
        isSubmitting: createMutation.isPending || updateMutation.isPending,
        openCreateForm,
        openEditForm,
        closeForm,
        handleSubmit,
        deleteTarget,
        deleteMode,
        assignedDeleteCount,
        openDeleteDialog,
        closeDeleteDialog,
        handleDeleteConfirm,
        isDeleting: deleteMutation.isPending,
        mutationError,
        clearMutationError,
    };
}

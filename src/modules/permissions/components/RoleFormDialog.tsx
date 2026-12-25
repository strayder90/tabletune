import React from 'react';
import {Chip, Stack, Typography} from '@mui/material';
import AdminPanelSettingsOutlined from '@mui/icons-material/AdminPanelSettingsOutlined';
import BadgeOutlined from '@mui/icons-material/BadgeOutlined';
import NotesOutlined from '@mui/icons-material/NotesOutlined';
import {alpha} from '@mui/material/styles';

import ConfirmDeleteDialog from '@modules/app/components/ConfirmDeleteDialog';
import EntityFormActions from '@modules/app/components/EntityFormActions';
import FormDialog from '@modules/app/components/FormDialog';
import FormField from '@modules/app/components/FormField';
import GradientAvatar from '@modules/app/components/GradientAvatar';
import {
    CAPABILITY_DEFS,
    CRUD_RESOURCE_DEFS,
    PERMISSION_GROUPS,
    roleInUseMessage,
} from '@/modules/permissions/constants/roleCatalog';
import {useRoleForm} from '@/modules/permissions/hooks/useRoleForm';
import type {RoleFormDialogProps} from '@/modules/permissions/types';
import PermissionGroupCard from '@/modules/permissions/components/PermissionGroupCard';
import {usePermissionGate} from '@/hooks/permissions.hooks';
import {useConfirmation} from '@/hooks/useConfirmation';
import {CRUD_ACTION_BITS, PermissionAction} from '@/utils/permission';
import type {PermissionActionValue} from '@/utils/permission';

const VENUE_WRITE_ACTIONS: readonly PermissionActionValue[] = [PermissionAction.CREATE, PermissionAction.UPDATE, PermissionAction.DELETE];
const NO_LOCKED_ACTIONS: readonly PermissionActionValue[] = [];

/**
 * Extracts the field-level message for the permissions group (the mask-level
 * zod refinement lands on `errors.permissions`, which TypeScript cannot prove
 * for record fields).
 */
function getPermissionError(errors: Record<string, unknown> | undefined): string | undefined {
    const error = errors?.permissions;

    if (!error || typeof error !== 'object') {
        return undefined;
    }

    return 'message' in error ? String((error as {message?: string}).message) : undefined;
}

/**
 * Adds a custom role, which starts without any permission, or edits a role.
 * Permissions are edited per group via `PermissionGroupCard` (CRUD checkboxes +
 * All toggles + capability flags).
 */
function RoleFormDialog({
    open,
    role,
    assignedCount = 0,
    isSubmitting,
    isDeleting = false,
    submitError,
    onClose,
    onSubmit,
    onDelete,
}: RoleFormDialogProps): React.JSX.Element {
    const isEditMode = Boolean(role);
    const deletion = useConfirmation(open);
    const isInUse = assignedCount > 0;
    const {can} = usePermissionGate();
    // Nobody can hand out a venue permission they don't have themselves; firestore.rules enforces the same.
    const lockedVenueActions = VENUE_WRITE_ACTIONS.filter((action) => !can('venues', action));

    const {
        register,
        handleSubmit,
        formState,
        permissions,
        capabilities,
        toggleCrudAction,
        toggleCrudAll,
        toggleCapability,
        toggleGroup,
        groupCounts,
        totalSelected,
    } = useRoleForm({
        open,
        role,
    });

    const permissionError = getPermissionError(formState.errors as Record<string, unknown>);

    // Render only groups that contain rows (all shipped groups do, but the
    // guard keeps the grouping logic robust against catalog changes).
    const groupRows = PERMISSION_GROUPS.map((group) => ({
        group,
        crudRows: CRUD_RESOURCE_DEFS
            .filter((def) => def.groupId === group.id)
            .map(({key, name, description}) => ({key, name, description})),
        capRows: CAPABILITY_DEFS
            // Managing roles takes the Manager role itself (firestore.rules), so elsewhere this would do nothing.
            .filter((def) => def.groupId === group.id && (role?.kind || def.key !== 'roles.manage'))
            .map(({key, name, description}) => ({key, name, description})),
        lockedActions: group.id === 'venue' ? lockedVenueActions : NO_LOCKED_ACTIONS,
    })).filter(({crudRows, capRows}) => crudRows.length > 0 || capRows.length > 0);

    const selectedCount = totalSelected();

    const handleClose = () => {
        if (!isSubmitting) onClose();
    };

    return (
        <>
            <FormDialog
                open={open}
                title={isEditMode ? 'Edit Role' : 'Add Role'}
                description={(
                    <>
                        <Typography variant='body2' sx={{color: 'text.secondary'}}>
                            {isEditMode ? 'Update the role details and permissions.' : 'Name the role and choose what it can do.'}
                        </Typography>
                        <Chip
                            size='small'
                            label={`${selectedCount} actions`}
                            data-testid='permissions-counter'
                            aria-live='polite'
                            aria-label={`${selectedCount} actions selected`}
                            sx={{
                                alignSelf: 'flex-start',
                                height: 22,
                                fontWeight: 600,
                                fontSize: '0.75rem',
                                bgcolor: ({palette}) => alpha(palette.primary.main, 0.12),
                                color: 'primary.main',
                                '& .MuiChip-label': {px: 1},
                            }}
                        />
                </>
            )}
            avatar={<GradientAvatar><AdminPanelSettingsOutlined /></GradientAvatar>}
            busy={isSubmitting || isDeleting}
            closeDisabled={isSubmitting}
            error={submitError ?? permissionError ?? (deletion.isOpen && isInUse ? roleInUseMessage(assignedCount) : undefined)}
            onClose={handleClose}
            onSubmit={handleSubmit(onSubmit)}
            actions={(
                <EntityFormActions
                    editing={isEditMode}
                    submitting={isSubmitting}
                    deleting={isDeleting}
                    saveDisabled={isSubmitting || isDeleting || !formState.isDirty}
                    onClose={handleClose}
                    onDelete={onDelete && deletion.ask}
                />
            )}
        >
            <FormField
                label='Role Name'
                Icon={BadgeOutlined}
                {...register('name')}
                required
                placeholder='Enter role name'
                error={Boolean(formState.errors.name)}
                helperText={formState.errors.name?.message}
                disabled={isSubmitting}
                autoFocus
            />

            <FormField
                label='Description'
                Icon={NotesOutlined}
                {...register('description')}
                disabled={isSubmitting}
                multiline
                minRows={2}
                placeholder='Describe this role...'
                error={Boolean(formState.errors.description)}
                helperText={formState.errors.description?.message}
            />

            <Stack data-testid='permission-groups' role='region' aria-label='Permission groups' spacing={1.5}>
                {groupRows.map(({group, crudRows, capRows, lockedActions}) => {
                    // Auto-expand in edit mode when the group has any selection
                    const {selected} = groupCounts(crudRows, capRows);
                    const changeableActions = CRUD_ACTION_BITS.filter((action) => !lockedActions.includes(action));

                    return (
                        <PermissionGroupCard
                            key={group.id}
                            groupId={group.id}
                            crudRows={crudRows}
                            capRows={capRows}
                            permissions={permissions}
                            capabilities={capabilities}
                            isSubmitting={isSubmitting}
                            defaultOpen={isEditMode && selected > 0}
                            lockedActions={lockedActions}
                            lockedHint='Only the venue owner can allow the locked actions.'
                            onToggleCrudAction={toggleCrudAction}
                            onToggleCrudAll={toggleCrudAll}
                            onToggleCapability={toggleCapability}
                            onToggleGroup={() => toggleGroup(crudRows, capRows, changeableActions)}
                        />
                    );
                })}
            </Stack>
        </FormDialog>
        <ConfirmDeleteDialog
            open={deletion.isOpen && !isInUse}
            title='Delete Role?'
            deleting={isDeleting}
            onClose={deletion.close}
            onConfirm={() => {
                onDelete?.();
                deletion.close();
            }}
        >
            Are you sure you want to delete the role {role?.name}?
        </ConfirmDeleteDialog>
        </>
    );
}

export default RoleFormDialog;

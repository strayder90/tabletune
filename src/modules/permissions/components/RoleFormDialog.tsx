import React from 'react';
import {
    Box,
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Grid,
    IconButton,
    LinearProgress,
    Stack,
    TextField,
    Typography,
} from '@mui/material';
import {Close as CloseIcon} from '@mui/icons-material';

import {dialogSlotProps} from '@constants';
import {DEFAULT_PERMISSIONS_CATALOG, PERMISSION_GROUPS} from '@/modules/permissions/constants/roleCatalog';
import {useRoleForm} from '@/modules/permissions/hooks/useRoleForm';
import type {RoleFormDialogProps} from '@/modules/permissions/types';
import PermissionGroupCard from '@/modules/permissions/components/PermissionGroupCard';
import type {Permission, PermissionDefinition} from '@/types/firestore';

/**
 * Extracts the field-level message for an array field (zod `min(1)` lands on
 * `errors.permissionIds.message`, which TypeScript cannot prove for arrays).
 */
function getPermissionError(errors: Record<string, unknown> | undefined): string | undefined {
    const error = errors?.permissionIds;

    if (!error || typeof error !== 'object') {
        return undefined;
    }

    return 'message' in error ? String((error as {message?: string}).message) : undefined;
}

/**
 * Create / edit dialog for roles.
 *
 * - Create mode: full name/description editing, custom role only.
 * - Edit mode (custom): name editable + Delete action.
 * - Edit mode (system): name locked + Reset to Default action.
 * Permissions are picked per group via `PermissionGroupCard`.
 */
function RoleFormDialog({
    open,
    role,
    permissions,
    isSubmitting,
    isDeleting = false,
    submitError,
    onClose,
    onSubmit,
    onReset,
    onDelete,
}: RoleFormDialogProps): React.JSX.Element {
    const isEditMode = Boolean(role);
    const isSystem = role?.type === 'system';
    const canReset = isEditMode && Boolean(onReset);
    const canDelete = Boolean(isEditMode && role?.type === 'custom' && onDelete);

    const {register, handleSubmit, formState, permissionIds, togglePermission, toggleGroup} = useRoleForm({
        open,
        role,
    });

    // Fall back to the shipped catalog when Firestore permissions have not
    // seeded yet (fresh environment / seed failure) — mirrors
    // `PermissionCatalogTab`, so the form is never a dead-end with zero groups.
    const permissionSource: (Permission | PermissionDefinition)[] =
        permissions.length > 0 ? permissions : DEFAULT_PERMISSIONS_CATALOG;

    const permissionError = getPermissionError(formState.errors as Record<string, unknown>);

    return (
        <Dialog
            open={open}
            onClose={onClose}
            maxWidth='sm'
            fullWidth
            data-testid='role-form-dialog'
            slotProps={dialogSlotProps}
            sx={{'& .MuiPaper-root': {borderRadius: '20px'}}}
        >
            {(isSubmitting || isDeleting) && (
                <LinearProgress sx={{position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10}} />
            )}

            <DialogTitle sx={{px: {xs: 2, sm: 3}, pt: {xs: 2, sm: 2.5}, pb: 1.5}}>
                <Box sx={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
                    <Box>
                        <Typography
                            variant='h5'
                            sx={{fontWeight: 700, fontSize: '1.25rem', letterSpacing: '-0.02em'}}
                        >
                            {isEditMode ? 'Edit Role' : 'Create Custom Role'}
                        </Typography>
                        <Typography variant='body2' sx={{mt: '5px', color: 'text.disabled'}}>
                            {isEditMode
                                ? `Update permissions for ${role?.name}.`
                                : 'Define a new role with a custom set of permissions.'}
                        </Typography>
                    </Box>
                    <IconButton onClick={onClose} size='small' sx={{color: 'text.disabled'}} aria-label='Close dialog'>
                        <CloseIcon />
                    </IconButton>
                </Box>
            </DialogTitle>

            <form onSubmit={handleSubmit(onSubmit)} noValidate>
                <DialogContent
                    sx={{
                        px: {xs: 2, sm: 3},
                        pt: 1,
                        pb: 1,
                        maxHeight: {xs: 'calc(100dvh - 200px)', md: '65vh'},
                        overflowY: 'auto',
                    }}
                >
                    {submitError && (
                        <Typography variant='body2' color='error' sx={{mb: 1.5, fontWeight: 600}}>
                            {submitError}
                        </Typography>
                    )}

                    <Stack spacing={1.5}>
                        {/* Name */}
                        <TextField
                            label='Role Name'
                            {...register('name')}
                            fullWidth
                            required
                            size='small'
                            error={!!formState.errors.name}
                            helperText={formState.errors.name?.message}
                            disabled={isSubmitting || (isEditMode && isSystem)}
                            autoFocus
                        />

                        {/* Description */}
                        <TextField
                            label='Description'
                            {...register('description')}
                            fullWidth
                            disabled={isSubmitting}
                            multiline
                            rows={1}
                            size='small'
                            error={!!formState.errors.description}
                            helperText={formState.errors.description?.message}
                        />

                        {/* Permissions */}
                        <Box>
                            <Typography variant='subtitle2' sx={{fontWeight: 600, color: 'text.primary', mb: 0.5}}>
                                Permissions{' '}
                                <Typography component='span' variant='caption' color='text.disabled'>
                                    ({permissionIds.length} selected)
                                </Typography>
                            </Typography>
                            {permissionError && (
                                <Typography variant='body2' color='error' sx={{mb: 0.5, fontWeight: 600}}>
                                    {permissionError}
                                </Typography>
                            )}
                            <Grid container spacing={1} columns={{xs: 1, sm: 2}}>
                                {PERMISSION_GROUPS.map((group) => {
                                    const groupPermissions = permissionSource.filter((p) => p.groupId === group.id);

                                    if (groupPermissions.length === 0) {
                                        return null;
                                    }

                                    return (
                                        <Grid key={group.id} size={{xs: 12, sm: 6}}>
                                            <PermissionGroupCard
                                                label={group.label}
                                                permissions={groupPermissions}
                                                checkedIds={permissionIds}
                                                isSubmitting={isSubmitting}
                                                onTogglePermission={togglePermission}
                                                onToggleGroup={() => toggleGroup(groupPermissions)}
                                            />
                                        </Grid>
                                    );
                                })}
                            </Grid>
                        </Box>
                    </Stack>
                </DialogContent>

                <DialogActions
                    sx={{
                        justifyContent: 'space-between',
                        px: {xs: 2, sm: 3},
                        pb: {xs: 1.5, sm: 2},
                        pt: 1,
                        borderTop: '1px solid',
                        borderColor: 'rgba(255, 255, 255, 0.22)',
                    }}
                >
                    <Box sx={{display: 'flex', gap: 1, minWidth: 0}}>
                        {canDelete && (
                            <Button
                                onClick={onDelete}
                                variant='outlined'
                                color='error'
                                disabled={isSubmitting}
                                size='small'
                            >
                                Delete
                            </Button>
                        )}
                        {canReset && (
                            <Button
                                onClick={onReset}
                                variant='outlined'
                                color='warning'
                                disabled={isSubmitting}
                                size='small'
                                sx={{minWidth: 0}}
                            >
                                Reset to Default
                            </Button>
                        )}
                    </Box>
                    <Box sx={{display: 'flex', gap: 1, flexShrink: 0}}>
                        <Button onClick={onClose} variant='outlined' disabled={isSubmitting} size='small'>
                            Cancel
                        </Button>
                        <Button
                            type='submit'
                            variant='contained'
                            disabled={isSubmitting || (isEditMode ? !formState.isDirty : false)}
                            size='small'
                        >
                            {isSubmitting
                                ? isEditMode
                                    ? 'Saving...'
                                    : 'Creating...'
                                : isEditMode
                                    ? 'Save Changes'
                                    : 'Create Role'}
                        </Button>
                    </Box>
                </DialogActions>
            </form>
        </Dialog>
    );
}

export default RoleFormDialog;

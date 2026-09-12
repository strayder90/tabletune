import React from 'react';
import {
    Box,
    Button,
    Chip,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Divider,
    IconButton,
    LinearProgress,
    Stack,
    TextField,
    Typography,
} from '@mui/material';
import {Close as CloseIcon, GroupsRounded} from '@mui/icons-material';
import {alpha, useTheme} from '@mui/material/styles';

import {dialogSlotProps} from '@constants';
import {DEFAULT_PERMISSIONS_CATALOG, PERMISSION_GROUPS} from '@/modules/permissions/constants/roleCatalog';
import {useRoleForm} from '@/modules/permissions/hooks/useRoleForm';
import type {RoleFormDialogProps} from '@/modules/permissions/types';
import PermissionGroupCard from '@/modules/permissions/components/PermissionGroupCard';
import {dialogFieldSx} from '@/modules/permissions/styles/PermissionsPage.styles';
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
    const theme = useTheme();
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
            maxWidth='xs'
            fullWidth
            data-testid='role-form-dialog'
            slotProps={dialogSlotProps}
            sx={{
                '& .MuiPaper-root': {
                    borderRadius: '20px',
                    m: {xs: 2, sm: undefined},
                    width: {xs: 'calc(100% - 32px)', sm: undefined},
                    maxHeight: {xs: 'calc(80%)', sm: undefined},
                },
            }}
        >
            {(isSubmitting || isDeleting) && (
                <LinearProgress sx={{position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10}} />
            )}

            <DialogTitle sx={{px: {xs: 2, sm: 3}, pt: {xs: 1.5, sm: 2.5}, pb: {xs: 1, sm: 1.5}}}>
                <Box sx={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1.5}}>
                    <Box sx={{display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0}}>
                        <Box
                            data-testid='role-dialog-icon'
                            sx={{
                                width: 48,
                                height: 48,
                                borderRadius: '50%',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                bgcolor: alpha(theme.palette.primary.main, 0.16),
                                flexShrink: 0,
                            }}
                        >
                            <GroupsRounded sx={{color: 'primary.main', fontSize: 24}} />
                        </Box>
                        <Box sx={{minWidth: 0}}>
                            <Box sx={{display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap'}}>
                                <Typography
                                    variant='h5'
                                    sx={{fontWeight: 700, fontSize: {xs: '1.125rem', sm: '1.25rem'}, letterSpacing: '-0.02em'}}
                                >
                                    {isEditMode ? 'Edit Role' : 'Create Custom Role'}
                                </Typography>
                                <Chip
                                    size='small'
                                    label={`${permissionIds.length} selected`}
                                    data-testid='permissions-counter'
                                    aria-live='polite'
                                    aria-label={`${permissionIds.length} permissions selected`}
                                    sx={{
                                        height: 22,
                                        fontWeight: 600,
                                        fontSize: '0.75rem',
                                        bgcolor: alpha(theme.palette.primary.main, 0.12),
                                        color: 'primary.main',
                                        '& .MuiChip-label': {px: 1},
                                    }}
                                />
                            </Box>
                            <Typography variant='body2' sx={{mt: '2px', color: 'text.disabled'}}>
                                {isEditMode
                                    ? 'Update the role details and permissions.'
                                    : 'Define a new role with a custom set of permissions.'}
                            </Typography>
                        </Box>
                    </Box>
                    <IconButton
                        onClick={onClose}
                        size='small'
                        sx={{
                            color: 'text.disabled',
                            '&:hover': {color: 'text.primary'},
                            transition: 'color 0.2s ease',
                        }}
                        aria-label='Close dialog'
                    >
                        <CloseIcon />
                    </IconButton>
                </Box>
            </DialogTitle>

            <Box
                component='form'
                onSubmit={handleSubmit(onSubmit)}
                noValidate
                sx={{
                    display: 'flex',
                    flexDirection: 'column',
                    flex: '1 1 auto',
                    minHeight: 0,
                }}
            >
                <DialogContent
                    sx={{
                        px: {xs: 2, sm: 3},
                        pt: 1,
                        pb: {xs: 2, sm: 1},
                        flex: 1,
                        minHeight: 0,
                        display: 'flex',
                        flexDirection: 'column',
                        overflowY: 'visible',
                    }}
                >
                    {submitError && (
                        <Typography variant='body2' color='error' sx={{mb: 1.5, fontWeight: 600}}>
                            {submitError}
                        </Typography>
                    )}

                    <Stack spacing={2} sx={{flexShrink: 0}}>
                        {/* Name */}
                        <TextField
                            label='Role Name'
                            {...register('name')}
                            fullWidth
                            required
                            size='small'
                            sx={dialogFieldSx}
                            placeholder='Enter role name'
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
                            minRows={3}
                            size='small'
                            sx={dialogFieldSx}
                            placeholder='Describe this role...'
                            error={!!formState.errors.description}
                            helperText={formState.errors.description?.message}
                        />
                    </Stack>

                    <Divider sx={{borderColor: 'divider', my: 0.5}} />

                    {/* Permissions error */}
                    {permissionError && (
                        <Typography variant='body2' color='error' sx={{mb: 0.5, fontWeight: 600, flexShrink: 0}}>
                            {permissionError}
                        </Typography>
                    )}

                    {/* Scroll container — the ONLY scroll area inside the dialog */}
                    <Box
                        data-testid='permissions-scroll'
                        role='region'
                        aria-label='Permission groups'
                        sx={(scrollTheme) => ({
                            flex: 1,
                            minHeight: 0,
                            overflowY: 'auto',
                            overflowX: 'hidden',
                            '&::-webkit-scrollbar': {width: 6, height: 6},
                            '&::-webkit-scrollbar-track': {backgroundColor: 'transparent'},
                            '&::-webkit-scrollbar-thumb': {
                                backgroundColor: scrollTheme.palette.borderLight,
                                borderRadius: 3,
                                '&:hover': {backgroundColor: scrollTheme.palette.borderPrimary},
                            },
                            scrollbarWidth: 'thin',
                            scrollbarColor: `${scrollTheme.palette.borderLight} transparent`,
                        })}
                    >
                        <Stack spacing={1.5}>
                            {PERMISSION_GROUPS.map((group) => {
                                const groupPermissions = permissionSource.filter((p) => p.groupId === group.id);

                                if (groupPermissions.length === 0) {
                                    return null;
                                }

                                // Auto-expand in edit mode when the group has any selected permission
                                const hasSelections = Boolean(
                                    role?.permissions?.some((id) => groupPermissions.some((p) => p.id === id))
                                );

                                return (
                                    <PermissionGroupCard
                                        key={group.id}
                                        groupId={group.id}
                                        label={group.label}
                                        permissions={groupPermissions}
                                        checkedIds={permissionIds}
                                        isSubmitting={isSubmitting}
                                        defaultOpen={isEditMode && hasSelections}
                                        onTogglePermission={togglePermission}
                                        onToggleGroup={() => toggleGroup(groupPermissions)}
                                    />
                                );
                            })}
                        </Stack>
                    </Box>
                </DialogContent>

                <DialogActions
                    sx={{
                        px: 3,
                        pb: 2,
                        pt: 1.5,
                        borderTop: '1px solid',
                        borderColor: 'rgba(255, 255, 255, 0.22)',
                    }}
                >
                        <Button
                            onClick={onClose}
                            variant='outlined'
                            disabled={isSubmitting}
                            size='small'
                            fullWidth
                        >
                            Cancel
                        </Button>
                        {canDelete && (
                            <Button
                                onClick={onDelete}
                                variant='outlined'
                                color='error'
                                disabled={isSubmitting}
                                size='small'
                                fullWidth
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
                                fullWidth
                            >
                                Reset
                            </Button>
                        )}
                        <Button
                            type='submit'
                            variant='contained'
                            disabled={isSubmitting || (isEditMode ? !formState.isDirty : false)}
                            size='small'
                            fullWidth
                        >
                            {isSubmitting
                                ? isEditMode
                                    ? 'Saving...'
                                    : 'Creating...'
                                : isEditMode
                                    ? 'Save'
                                    : 'Create'}
                        </Button>
                </DialogActions>
            </Box>
        </Dialog>
    );
}

export default RoleFormDialog;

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
    TextField, type Theme,
    Typography,
} from '@mui/material';
import {Close as CloseIcon} from '@mui/icons-material';
import {alpha, useTheme} from '@mui/material/styles';

import {dialogPaperSx, dialogSlotProps} from '@constants';
import {
    CAPABILITY_DEFS,
    CRUD_RESOURCE_DEFS,
    PERMISSION_GROUPS,
} from '@/modules/permissions/constants/roleCatalog';
import {useRoleForm} from '@/modules/permissions/hooks/useRoleForm';
import type {RoleFormDialogProps} from '@/modules/permissions/types';
import PermissionGroupCard from '@/modules/permissions/components/PermissionGroupCard';
import {CRUD_ACTION_BITS, PermissionAction} from '@/utils/permission';
import type {PermissionActionValue} from '@/utils/permission';

const VENUE_VISIBLE_ACTIONS: readonly PermissionActionValue[] = [PermissionAction.READ];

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
 * Edit dialog for the three fixed organization-owned roles.
 *
 * Edit-only by design: the org-role model is exactly Manager / Hostess /
 * Staff with permission-edit — no create, delete, duplicate or reset
 * affordances. Permissions are edited per group via `PermissionGroupCard`
 * (CRUD checkboxes + All toggles + capability flags).
 */
function RoleFormDialog({
    open,
    role,
    isSubmitting,
    submitError,
    onClose,
    onSubmit,
}: RoleFormDialogProps): React.JSX.Element {
    const theme = useTheme();
    const isEditMode = Boolean(role);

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
            .filter((def) => def.groupId === group.id)
            .map(({key, name, description}) => ({key, name, description})),
        visibleActions: group.id === 'venue' ? VENUE_VISIBLE_ACTIONS : CRUD_ACTION_BITS,
    })).filter(({crudRows, capRows}) => crudRows.length > 0 || capRows.length > 0);

    const selectedCount = isEditMode ? totalSelected() : 0;

    return (
        <Dialog
            open={open}
            onClose={onClose}
            maxWidth='sm'
            fullWidth
            data-testid='role-form-dialog'
            slotProps={{
                ...dialogSlotProps,
                paper: {
                    sx: (theme: Theme) => ({
                        ...dialogPaperSx(theme),
                        borderRadius: 2,
                        bgcolor: 'background.paper',
                        maxHeight: {xs: '82dvh', sm: '82dvh'},
                        m: {xs: 1, sm: 2},
                    }),
                },
            }}
        >
            {isSubmitting && (
                <LinearProgress sx={{position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10}} />
            )}

            <DialogTitle sx={{px: 3, pt: 2.5}}>
                <Box sx={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1.5}}>
                    <Box sx={{display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0}}>
                        <Box sx={{minWidth: 0}}>
                            <Box sx={{display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap'}}>
                                <Typography
                                    variant='h5'
                                    sx={{fontWeight: 700, fontSize: {xs: '1.125rem', sm: '1.25rem'}, letterSpacing: '-0.02em'}}
                                >
                                    Edit Role
                                </Typography>
                                <Chip
                                    size='small'
                                    label={`${selectedCount} actions`}
                                    data-testid='permissions-counter'
                                    aria-live='polite'
                                    aria-label={`${selectedCount} actions selected`}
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
                            <Typography variant='body2' sx={{mt: '5px', color: 'text.disabled'}}>
                                Update the role details and permissions.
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
                            placeholder='Enter role name'
                            error={!!formState.errors.name}
                            helperText={formState.errors.name?.message}
                            disabled={isSubmitting}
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
                            placeholder='Describe this role...'
                            error={!!formState.errors.description}
                            helperText={formState.errors.description?.message}
                        />
                    </Stack>

                    <Divider sx={{borderColor: 'divider', my: 1}} />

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
                            {groupRows.map(({group, crudRows, capRows, visibleActions}) => {
                                // Auto-expand in edit mode when the group has any selection
                                const {selected} = groupCounts(crudRows, capRows, visibleActions);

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
                                        visibleActions={visibleActions}
                                        onToggleCrudAction={toggleCrudAction}
                                        onToggleCrudAll={toggleCrudAll}
                                        onToggleCapability={toggleCapability}
                                        onToggleGroup={() => toggleGroup(crudRows, capRows, visibleActions)}
                                    />
                                );
                            })}
                        </Stack>
                    </Box>
                </DialogContent>

                <DialogActions
                    sx={{
                        justifyContent: {xs: 'stretch', sm: 'flex-end'},
                        flexShrink: 0,
                        px: {xs: 2, sm: 3},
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
                        <Button
                            type='submit'
                            variant='contained'
                            disabled={isSubmitting || !formState.isDirty}
                            size='small'
                            fullWidth
                        >
                            {isSubmitting ? 'Saving...' : 'Save'}
                        </Button>
                </DialogActions>
            </Box>
        </Dialog>
    );
}

export default RoleFormDialog;

import React from 'react';
import {
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle, Divider,
    IconButton,
    LinearProgress,
    Typography,
} from '@mui/material';
import {Close as CloseIcon} from '@mui/icons-material';

import {dialogSlotProps} from '@constants';
import type {DeleteRoleDialogProps} from '@/modules/permissions/types';

/**
 * Delete-role confirmation dialog with three blocking modes:
 *
 * - `confirm` — role unassigned, delete allowed.
 * - `assigned` — role still assigned to users; delete blocked with a hint.
 * - `self` — the current user holds this role; delete blocked with a hint.
 * - `checking` — assigned-users query still pending; delete blocked.
 * - `unavailable` — assigned-users query failed; delete blocked.
 */
function DeleteRoleDialog({
    open,
    roleName,
    mode,
    assignedCount,
    isSubmitting,
    onClose,
    onConfirm,
}: DeleteRoleDialogProps): React.JSX.Element {
    const canConfirm = mode === 'confirm';

    const description =
        mode === 'checking'
            ? 'Confirming assigned users…'
            : mode === 'unavailable'
                ? "Couldn't verify assigned users. Please try again later."
                : mode === 'assigned'
                    ? `"${roleName}" is assigned to ${assignedCount} ${
                          assignedCount === 1 ? 'user' : 'users'
                      }. Reassign or remove those users before deleting this role.`
                    : mode === 'self'
                        ? 'You are currently assigned to this role. Switch to another role before deleting it.'
                        : `Are you sure you want to delete "${roleName}" role?`;

    return (
        <Dialog open={open} onClose={onClose} maxWidth='xs' fullWidth data-testid='delete-role-dialog' slotProps={dialogSlotProps}>
            {isSubmitting && (
                <LinearProgress sx={{position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10}} />
            )}
            <DialogTitle
                sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 1.5,
                    fontWeight: 700,
                }}
            >
                Delete Role?
                <IconButton onClick={onClose} size='small' disabled={isSubmitting} sx={{color: 'text.disabled'}}>
                    <CloseIcon />
                </IconButton>
            </DialogTitle>
            <Divider />
            <DialogContent>
                <Typography variant='body2' sx={{color: 'text.disabled'}}>
                    {description}
                </Typography>
            </DialogContent>
            <DialogActions sx={{px: 3, pb: 2}}>
                <Button onClick={onClose} variant='outlined' disabled={isSubmitting} size='small'>
                    Cancel
                </Button>
                <Button
                    onClick={onConfirm}
                    variant='outlined'
                    color='error'
                    disabled={!canConfirm || isSubmitting}
                    size='small'
                >
                    {isSubmitting ? 'Deleting...' : 'Delete'}
                </Button>
            </DialogActions>
        </Dialog>
    );
}

export default DeleteRoleDialog;

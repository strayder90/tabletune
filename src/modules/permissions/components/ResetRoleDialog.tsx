import React from 'react';
import {
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    IconButton,
    LinearProgress,
    Typography,
} from '@mui/material';
import {Close as CloseIcon, RestartAlt} from '@mui/icons-material';

import {dialogSlotProps} from '@constants';
import type {ResetRoleDialogProps} from '@/modules/permissions/types';

/**
 * Confirmation dialog for resetting a system role back to its catalog
 * defaults. Custom roles never show this dialog.
 */
function ResetRoleDialog({
    open,
    roleName,
    isSubmitting,
    onClose,
    onConfirm,
}: ResetRoleDialogProps): React.JSX.Element {
    return (
        <Dialog open={open} onClose={onClose} maxWidth='xs' fullWidth data-testid='reset-role-dialog' slotProps={dialogSlotProps}>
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
                <RestartAlt color='warning' sx={{fontSize: 24}} />
                Reset Role
                <IconButton onClick={onClose} size='small' disabled={isSubmitting} sx={{color: 'text.disabled'}}>
                    <CloseIcon />
                </IconButton>
            </DialogTitle>
            <DialogContent>
                <Typography variant='body2' sx={{color: 'text.disabled'}}>
                    Reset &quot;{roleName}&quot; back to its default permissions? Any custom permission changes will be
                    lost.
                </Typography>
            </DialogContent>
            <DialogActions sx={{px: 3, pb: 2}}>
                <Button onClick={onClose} variant='outlined' disabled={isSubmitting} size='small'>
                    Cancel
                </Button>
                <Button
                    onClick={onConfirm}
                    variant='outlined'
                    color='warning'
                    disabled={isSubmitting}
                    size='small'
                >
                    {isSubmitting ? 'Resetting...' : 'Reset'}
                </Button>
            </DialogActions>
        </Dialog>
    );
}

export default ResetRoleDialog;

import React from 'react';
import {
    Button,
    DialogActions,
    DialogContent,
    Divider,
    Typography,
} from '@mui/material';

import AppBanner from '@modules/app/components/AppBanner';
import ConfirmDialogShell from '@modules/app/components/ConfirmDialogShell';
import type {DeleteEventDialogProps} from '@modules/events/types';

function DeleteEventDialog({
    open,
    eventName,
    isSubmitting,
    submitError,
    onClose,
    onConfirm,
}: DeleteEventDialogProps): React.JSX.Element {
    function handleClose(): void {
        if (!isSubmitting) {
            onClose();
        }
    }

    return (
        <ConfirmDialogShell
            open={open}
            title='Delete Event?'
            submitting={isSubmitting}
            onClose={onClose}
            rounded={false}
        >
            <Divider />
            <DialogContent>
                <Typography variant='body2' sx={{color: 'text.disabled'}}>
                    Are you sure you want to delete event <strong>{eventName}</strong>?
                </Typography>
                {submitError ? <AppBanner severity='error'>{submitError}</AppBanner> : null}
            </DialogContent>
            <DialogActions sx={{px: 3, pb: 2}}>
                <Button onClick={handleClose} variant='outlined' size='small' disabled={isSubmitting}>
                    Cancel
                </Button>
                <Button
                    onClick={onConfirm}
                    variant='outlined'
                    color='error'
                    size='small'
                    disabled={isSubmitting}
                >
                    {isSubmitting ? 'Deleting...' : 'Delete'}
                </Button>
            </DialogActions>
        </ConfirmDialogShell>
    );
}

export default DeleteEventDialog;

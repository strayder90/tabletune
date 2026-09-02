import React from 'react';
import {
    Alert,
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    LinearProgress,
    Typography,
} from '@mui/material';

import {dialogSlotProps} from '@constants';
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
        <Dialog
            open={open}
            onClose={handleClose}
            maxWidth='xs'
            fullWidth
            slotProps={dialogSlotProps}
            sx={{'& .MuiPaper-root': {borderRadius: '16px'}}}
        >
            {isSubmitting && (
                <LinearProgress sx={{position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10}} />
            )}
            <DialogTitle>Delete Event?</DialogTitle>
            <DialogContent>
                <Typography variant='body2' sx={{color: 'text.secondary'}}>
                    Are you sure you want to delete <strong>{eventName}</strong>? This action
                    cannot be undone.
                </Typography>
                {submitError ? <Alert severity='error'>{submitError}</Alert> : null}
            </DialogContent>
            <DialogActions sx={{px: 3, pb: 2}}>
                <Button onClick={handleClose} variant='outlined' size='small' disabled={isSubmitting}>
                    Cancel
                </Button>
                <Button
                    onClick={onConfirm}
                    variant='contained'
                    color='error'
                    size='small'
                    disabled={isSubmitting}
                >
                    {isSubmitting ? 'Deleting...' : 'Delete'}
                </Button>
            </DialogActions>
        </Dialog>
    );
}

export default DeleteEventDialog;

import React from 'react';
import {
    Alert,
    Box,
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
        >
            {isSubmitting && (
                <LinearProgress sx={{position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10}} />
            )}
            <DialogTitle>
                <Box sx={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
                    Delete Event?
                    <IconButton onClick={handleClose} size='small' disabled={isSubmitting} sx={{color: 'text.disabled'}}>
                        <CloseIcon />
                    </IconButton>
                </Box>
            </DialogTitle>
            <Divider />
            <DialogContent>
                <Typography variant='body2' sx={{color: 'text.disabled'}}>
                    Are you sure you want to delete event <strong>{eventName}</strong>?
                </Typography>
                {submitError ? <Alert severity='error'>{submitError}</Alert> : null}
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
        </Dialog>
    );
}

export default DeleteEventDialog;

import React from 'react';
import {
    Alert,
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Stack,
    Typography,
} from '@mui/material';

import type {DeleteFloorMapDialogProps} from '@modules/floors/types';

function DeleteFloorMapDialog({
    open,
    floorMap,
    isSubmitting,
    submitError,
    onClose,
    onConfirm,
}: DeleteFloorMapDialogProps): React.JSX.Element {
    function handleClose(): void {
        if (!isSubmitting) {
            onClose();
        }
    }

    function handleConfirm(): void {
        if (floorMap) {
            onConfirm(floorMap.id);
        }
    }

    return (
        <Dialog open={open} onClose={handleClose} maxWidth='xs' fullWidth>
            <DialogTitle>Delete Floor Map?</DialogTitle>
            <DialogContent>
                <Stack spacing={2} sx={{mt: 1}}>
                    <Typography variant='body2' sx={{color: 'text.disabled'}}>
                        Are you sure you want to delete{' '}
                        <strong>{floorMap?.name || 'this floor map'}</strong>? This action cannot be undone.
                    </Typography>

                    {/* Mutation error */}
                    {submitError ? (
                        <Alert severity='error'>{submitError}</Alert>
                    ) : null}
                </Stack>
            </DialogContent>
            <DialogActions sx={{px: 3, pb: 2}}>
                <Button onClick={handleClose} variant='outlined' size='small' disabled={isSubmitting}>
                    Cancel
                </Button>
                <Button
                    onClick={handleConfirm}
                    variant='contained'
                    size='small'
                    color='error'
                    disabled={isSubmitting}
                >
                    {isSubmitting ? 'Deleting...' : 'Delete'}
                </Button>
            </DialogActions>
        </Dialog>
    );
}

export default DeleteFloorMapDialog;

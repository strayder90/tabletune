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

import type {DeleteFloorMapDialogProps} from '@modules/venueSettings/types';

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

    const isActive = floorMap?.activeMap ?? false;

    return (
        <Dialog open={open} onClose={handleClose} maxWidth='xs' fullWidth>
            <DialogTitle>Delete Floor Map?</DialogTitle>
            <DialogContent>
                <Stack spacing={2} sx={{mt: 1}}>
                    {isActive ? (
                        <>
                            <Alert severity='warning'>
                                This floor map is currently active.
                            </Alert>
                            <Typography variant='body2' sx={{color: 'text.secondary'}}>
                                You must set a different floor map as active before deleting this one.
                            </Typography>
                        </>
                    ) : (
                        <>
                            <Typography variant='body2' sx={{color: 'text.secondary'}}>
                                Are you sure you want to delete{' '}
                                <strong>{floorMap?.name || 'this floor map'}</strong>? This action cannot be undone.
                            </Typography>
                        </>
                    )}

                    {/* Mutation error */}
                    {submitError ? (
                        <Alert severity='error'>{submitError}</Alert>
                    ) : null}
                </Stack>
            </DialogContent>
            <DialogActions>
                <Button onClick={handleClose} variant='outlined' disabled={isSubmitting}>
                    {isActive ? 'Close' : 'Cancel'}
                </Button>
                {!isActive && (
                    <Button
                        onClick={handleConfirm}
                        variant='contained'
                        color='error'
                        disabled={isSubmitting}
                    >
                        {isSubmitting ? 'Deleting...' : 'Delete'}
                    </Button>
                )}
            </DialogActions>
        </Dialog>
    );
}

export default DeleteFloorMapDialog;

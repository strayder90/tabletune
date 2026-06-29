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
            sx={{'& .MuiPaper-root': {borderRadius: '16px'}}}
        >
            <DialogTitle>Delete Event?</DialogTitle>
            <DialogContent>
                <Stack spacing={2} sx={{mt: 1}}>
                    <Typography variant='body2' sx={{color: 'text.secondary'}}>
                        Are you sure you want to delete <strong>{eventName}</strong>? This action
                        cannot be undone.
                    </Typography>
                    {submitError ? <Alert severity='error'>{submitError}</Alert> : null}
                </Stack>
            </DialogContent>
            <DialogActions>
                <Button onClick={handleClose} variant='outlined' disabled={isSubmitting}>
                    Cancel
                </Button>
                <Button
                    onClick={onConfirm}
                    variant='contained'
                    color='error'
                    disabled={isSubmitting}
                >
                    {isSubmitting ? 'Deleting...' : 'Delete'}
                </Button>
            </DialogActions>
        </Dialog>
    );
}

export default DeleteEventDialog;

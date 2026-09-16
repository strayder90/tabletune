import {
    Box,
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle, Divider,
    IconButton,
    LinearProgress,
    Stack,
    Typography,
} from '@mui/material';
import {Close as CloseIcon} from '@mui/icons-material';

import {dialogSlotProps} from '@constants';
import type {ConfirmActivateDialogProps} from '@modules/events/types';

function ConfirmActivateDialog({
    open,
    activeEventName,
    newEventName,
    isSubmitting,
    onClose,
    onConfirm,
}: ConfirmActivateDialogProps): React.JSX.Element {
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
            <DialogTitle>
                <Box sx={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
                    Activate Event?
                    <IconButton onClick={handleClose} size='small' disabled={isSubmitting} sx={{color: 'text.disabled'}}>
                        <CloseIcon />
                    </IconButton>
                </Box>
            </DialogTitle>
            <Divider />
            <DialogContent>
                <Stack spacing={2} sx={{mt: 1}}>
                    <Typography variant='body2' sx={{color: 'text.disabled'}}>
                        The <strong>{activeEventName}</strong> event is already activated.{' '}
                        Do you want to proceed and activate the <strong>{newEventName}</strong>?
                    </Typography>
                </Stack>
            </DialogContent>
            <DialogActions sx={{px: 3, pb: 2}}>
                <Button onClick={handleClose} variant='outlined' size='small' disabled={isSubmitting}>
                    No
                </Button>
                <Button
                    onClick={onConfirm}
                    variant='contained'
                    disabled={isSubmitting}
                    size='small'
                    sx={{
                        background: 'linear-gradient(135deg, #5B8CFF 0%, #7C5CFC 100%)',
                        '&:hover': {
                            background: 'linear-gradient(135deg, #4A7AE8 0%, #6B4BEB 100%)',
                        },
                    }}
                >
                    {isSubmitting ? 'Activating...' : 'Yes, Activate'}
                </Button>
            </DialogActions>
        </Dialog>
    );
}

export default ConfirmActivateDialog;

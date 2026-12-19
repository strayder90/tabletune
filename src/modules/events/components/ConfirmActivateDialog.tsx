import {
    Button,
    DialogActions,
    DialogContent,
    Divider,
    Stack,
    Typography,
} from '@mui/material';

import ConfirmDialogShell from '@modules/app/components/ConfirmDialogShell';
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
        <ConfirmDialogShell
            open={open}
            title='Activate Event?'
            submitting={isSubmitting}
            onClose={onClose}
            rounded={true}
        >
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
        </ConfirmDialogShell>
    );
}

export default ConfirmActivateDialog;

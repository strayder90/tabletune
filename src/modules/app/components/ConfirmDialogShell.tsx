import type {ReactNode} from 'react';
import {Box, Dialog, DialogTitle, IconButton, LinearProgress} from '@mui/material';
import Close from '@mui/icons-material/Close';

import {dialogSlotProps} from '@constants';

interface ConfirmDialogShellProps {
    open: boolean;
    title: string;
    submitting: boolean;
    onClose: () => void;
    children: ReactNode;
    rounded?: boolean;
}

function ConfirmDialogShell({open, title, submitting, onClose, children, rounded = false}: ConfirmDialogShellProps) {
    const handleClose = () => {
        if (!submitting) onClose();
    };

    return (
        <Dialog
            open={open}
            onClose={handleClose}
            maxWidth='xs'
            fullWidth
            slotProps={dialogSlotProps}
            sx={rounded ? {'& .MuiPaper-root': {borderRadius: '16px'}} : undefined}
        >
            {submitting && <LinearProgress sx={{position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10}} />}
            <DialogTitle>
                <Box sx={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
                    {title}
                    <IconButton onClick={handleClose} size='small' disabled={submitting} aria-label='Close dialog' sx={{color: 'text.disabled'}}>
                        <Close />
                    </IconButton>
                </Box>
            </DialogTitle>
            {children}
        </Dialog>
    );
}

export default ConfirmDialogShell;

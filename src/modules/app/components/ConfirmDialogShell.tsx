import type {ReactNode} from 'react';
import {Box, Dialog, DialogTitle, IconButton, LinearProgress} from '@mui/material';
import Close from '@mui/icons-material/Close';

import {dialogSlotProps} from '@constants';

interface ConfirmDialogShellProps {
    open: boolean;
    title: string;
    titleIcon?: ReactNode;
    submitting: boolean;
    onClose: () => void;
    children: ReactNode;
    rounded?: boolean;
}

function ConfirmDialogShell({open, title, titleIcon, submitting, onClose, children, rounded = false}: ConfirmDialogShellProps) {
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
            sx={{
                '& .MuiDialog-paper': {
                    ...(rounded && {borderRadius: '16px'}),
                    ...(titleIcon && {
                        m: 2, width: 'calc(100% - 32px)', maxWidth: 520,
                        backgroundColor: 'background.default', backgroundImage: 'none', border: 1, borderColor: 'divider',
                    }),
                },
            }}
        >
            {submitting && <LinearProgress sx={{position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10}} />}
            <DialogTitle sx={titleIcon ? {mx: 3, px: 0, py: 1.5, mb: 2.5, borderBottom: 1, borderColor: 'divider'} : undefined}>
                <Box sx={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
                    {titleIcon ? (
                        <Box sx={{display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0, overflowWrap: 'anywhere', lineHeight: 1.3}}>
                            {titleIcon}{title}
                        </Box>
                    ) : title}
                    <IconButton onClick={handleClose} size='small' disabled={submitting} aria-label='Close dialog'
                        sx={{color: 'text.disabled', ...(titleIcon && {width: 44, height: 44, mr: -1.5})}}>
                        <Close />
                    </IconButton>
                </Box>
            </DialogTitle>
            {children}
        </Dialog>
    );
}

export default ConfirmDialogShell;

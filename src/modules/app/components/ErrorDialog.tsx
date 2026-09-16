import React from 'react';
import {
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    IconButton,
    Typography,
} from '@mui/material';
import {Close as CloseIcon, ReportProblemOutlined} from '@mui/icons-material';

import {dialogSlotProps} from '@constants';
import type {ErrorDialogProps} from '@modules/app/types';

function ErrorDialog({
    open,
    title = 'Error',
    message,
    onCancel,
    onBackToPage,
}: ErrorDialogProps): React.JSX.Element {
    return (
        <Dialog open={open} onClose={onCancel} maxWidth='xs' fullWidth slotProps={dialogSlotProps}>
            <DialogTitle
                sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 1.5,
                    fontWeight: 700,
                }}
            >
                <ReportProblemOutlined color='error' sx={{fontSize: 28}} />
                {title}
                <IconButton onClick={onCancel} size='small' sx={{color: 'text.disabled'}}>
                    <CloseIcon />
                </IconButton>
            </DialogTitle>
            <DialogContent>
                <Typography variant='body2' color='text.secondary'>
                    {message}
                </Typography>
            </DialogContent>
            <DialogActions sx={{px: 3, pb: 2}}>
                <Button onClick={onCancel} variant='outlined' size='small'>
                    Cancel
                </Button>
                <Button onClick={onBackToPage} variant='contained' size='small' color='error'>
                    Back to page
                </Button>
            </DialogActions>
        </Dialog>
    );
}

export default ErrorDialog;

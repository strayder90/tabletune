import React from 'react';
import {
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Divider,
    IconButton,
    Typography,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import ReportProblemOutlined from '@mui/icons-material/ReportProblemOutlined';

import {dialogSlotProps} from '@constants';
import type {ErrorDialogProps} from '@modules/app/types';

function ErrorDialog({
    open,
    title = 'Error',
    message,
    actionLabel = 'Back to page',
    onCancel,
    onBackToPage,
}: ErrorDialogProps): React.JSX.Element {
    return (
        <Dialog open={open} onClose={onCancel} maxWidth='xs' fullWidth slotProps={dialogSlotProps}>
            <DialogTitle
                sx={{
                    display: 'grid',
                    gridTemplateColumns: '1fr auto 1fr',
                    alignItems: 'center',
                    gap: 1.5,
                    fontWeight: 700,
                }}
            >
                <ReportProblemOutlined color='error' sx={{fontSize: 28, justifySelf: 'start'}} />
                {title}
                {onCancel && (
                    <IconButton
                        onClick={onCancel}
                        size='small'
                        sx={{justifySelf: 'end', color: 'text.disabled'}}
                    >
                        <CloseIcon />
                    </IconButton>
                )}
            </DialogTitle>
            <Divider />
            <DialogContent>
                <Typography variant='body2' sx={{color: 'text.disabled'}}>
                    {message}
                </Typography>
            </DialogContent>
            <DialogActions sx={{px: 3, pb: 2}}>
                {onCancel && (
                    <Button onClick={onCancel} variant='outlined' size='small'>
                        Cancel
                    </Button>
                )}
                <Button onClick={onBackToPage} variant='outlined' size='small' color='error'>
                    {actionLabel}
                </Button>
            </DialogActions>
        </Dialog>
    );
}

export default ErrorDialog;

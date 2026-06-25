import React from 'react';
import {
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Typography,
} from '@mui/material';
import {ReportProblemOutlined} from '@mui/icons-material';

export interface ErrorDialogProps {
    open: boolean;
    title?: string;
    message: string;
    onCancel: () => void;
    onBackToPage: () => void;
}

function ErrorDialog({
    open,
    title = 'Error',
    message,
    onCancel,
    onBackToPage,
}: ErrorDialogProps): React.JSX.Element {
    return (
        <Dialog open={open} onClose={onCancel} maxWidth='xs' fullWidth>
            <DialogTitle
                sx={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1.5,
                    fontWeight: 700,
                }}
            >
                <ReportProblemOutlined color='error' sx={{fontSize: 28}} />
                {title}
            </DialogTitle>
            <DialogContent>
                <Typography variant='body2' color='text.secondary'>
                    {message}
                </Typography>
            </DialogContent>
            <DialogActions sx={{px: 3, pb: 2}}>
                <Button onClick={onCancel} variant='outlined'>
                    Cancel
                </Button>
                <Button onClick={onBackToPage} variant='contained' color='error'>
                    Back to page
                </Button>
            </DialogActions>
        </Dialog>
    );
}

export default ErrorDialog;

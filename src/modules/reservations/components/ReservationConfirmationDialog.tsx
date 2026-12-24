import type {ReactNode} from 'react';
import {Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Divider, IconButton, LinearProgress, Typography} from '@mui/material';
import {CheckCircleOutlined, Close} from '@mui/icons-material';

import AppBanner from '@modules/app/components/AppBanner';
import {dialogSlotProps} from '@constants';

interface ReservationConfirmationDialogProps {
    open: boolean;
    title: string;
    children: ReactNode;
    action: string;
    pendingAction: string;
    pending: boolean;
    error?: string;
    onCancel: () => void;
    onConfirm: () => void;
}

function ReservationConfirmationDialog({open, title, children, action, pendingAction, pending, error, onCancel, onConfirm}: ReservationConfirmationDialogProps) {
    return (
        <Dialog open={open} onClose={pending ? undefined : onCancel} maxWidth='xs' fullWidth slotProps={dialogSlotProps}
            sx={{'& .MuiPaper-root': {borderRadius: '16px'}}}>
            {pending && <LinearProgress sx={{position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10}} />}
            <DialogTitle>
                <Box sx={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
                    <Typography variant='subtitle1' sx={{fontWeight: 600}}>{title}</Typography>
                    <IconButton aria-label='Close' onClick={onCancel} disabled={pending} size='small' sx={{color: 'text.disabled'}}><Close /></IconButton>
                </Box>
            </DialogTitle>
            <Divider />
            <DialogContent>
                {error && <AppBanner severity='error' sx={{mb: 1}}>{error}</AppBanner>}
                {children}
            </DialogContent>
            <DialogActions sx={{px: 3, pb: 2}}>
                <Button onClick={onCancel} variant='outlined' size='small' disabled={pending} sx={{textTransform: 'none'}}>Cancel</Button>
                <Button onClick={onConfirm} variant='outlined' size='small' color='success' disabled={pending}
                    startIcon={<CheckCircleOutlined />} sx={{textTransform: 'none'}}>{pending ? pendingAction : action}</Button>
            </DialogActions>
        </Dialog>
    );
}

export default ReservationConfirmationDialog;

import type {ReactNode} from 'react';
import {Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Divider, IconButton, LinearProgress, Typography} from '@mui/material';
import CheckCircleOutlined from '@mui/icons-material/CheckCircleOutlined';
import Close from '@mui/icons-material/Close';

import {dialogSlotProps} from '@constants';
import {formButtonSx} from '@utils/mui/formButtonSx';
import type {ShownError} from '@utils/errors/types';
import ErrorBanner from '@modules/app/components/ErrorBanner';

interface ReservationConfirmationDialogProps {
    open: boolean;
    title: string;
    children: ReactNode;
    action: string;
    pendingAction: string;
    pending: boolean;
    error?: ShownError | null;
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
                    <IconButton aria-label='Close' onClick={onCancel} disabled={pending} sx={{color: 'text.secondary', width: 44, height: 44, mr: -1}}><Close /></IconButton>
                </Box>
            </DialogTitle>
            <Divider />
            <DialogContent>
                {error && <Box sx={{mb: 1}}><ErrorBanner error={error} /></Box>}
                {children}
            </DialogContent>
            <DialogActions sx={{px: 3, pb: 2}}>
                <Button onClick={onCancel} variant='outlined' size='small' disabled={pending} sx={{...formButtonSx, px: 2}}>Cancel</Button>
                <Button onClick={onConfirm} variant='outlined' size='small' color='success' disabled={pending}
                    startIcon={<CheckCircleOutlined />} sx={{...formButtonSx, px: 2}}>{pending ? pendingAction : action}</Button>
            </DialogActions>
        </Dialog>
    );
}

export default ReservationConfirmationDialog;

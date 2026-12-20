import {Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Divider, IconButton, LinearProgress, Typography} from '@mui/material';
import {CheckCircleOutlined, Close as CloseIcon} from '@mui/icons-material';

import {dialogSlotProps} from '@constants';

interface AssignTableConfirmationProps {
    table: {id: string; label: string} | null;
    guestName: string;
    pending: boolean;
    onCancel: () => void;
    onConfirm: () => void;
}

function AssignTableConfirmation({table, guestName, pending, onCancel, onConfirm}: AssignTableConfirmationProps) {
    return (
        <Dialog open={Boolean(table)} onClose={pending ? undefined : onCancel} maxWidth='xs' fullWidth
            slotProps={dialogSlotProps} sx={{'& .MuiPaper-root': {borderRadius: '16px'}}}>
            {pending && <LinearProgress sx={{position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10}} />}
            <DialogTitle>
                <Box sx={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
                    <Typography variant='subtitle1' sx={{fontWeight: 600}}>Assign Table</Typography>
                    <IconButton aria-label='Close' onClick={onCancel} disabled={pending} size='small' sx={{color: 'text.disabled'}}><CloseIcon /></IconButton>
                </Box>
            </DialogTitle>
            <Divider />
            <DialogContent>
                <Typography variant='body2' sx={{color: 'text.secondary', mb: 1}}>
                    Assign <strong>{guestName}</strong> to table <strong>{table?.label}</strong>?
                </Typography>
                <Typography variant='caption' sx={{color: 'text.disabled'}}>
                    This will mark the reservation as confirmed and assign the table.
                </Typography>
            </DialogContent>
            <DialogActions sx={{px: 3, pb: 2}}>
                <Button onClick={onCancel} variant='outlined' size='small' disabled={pending} sx={{textTransform: 'none'}}>Cancel</Button>
                <Button onClick={onConfirm} variant='outlined' size='small' color='success' disabled={pending}
                    startIcon={<CheckCircleOutlined />} sx={{textTransform: 'none'}}>
                    {pending ? 'Assigning...' : 'Assign'}
                </Button>
            </DialogActions>
        </Dialog>
    );
}

export default AssignTableConfirmation;

import type {ReactNode} from 'react';
import {Button, DialogActions, DialogContent, Divider, Typography} from '@mui/material';

import ConfirmDialogShell from '@modules/app/components/ConfirmDialogShell';

interface ConfirmDeleteDialogProps {
    open: boolean;
    title: string;
    deleting: boolean;
    onClose: () => void;
    onConfirm: () => void;
    /** The question, naming what will be deleted. */
    children: ReactNode;
}

function ConfirmDeleteDialog({open, title, deleting, onClose, onConfirm, children}: ConfirmDeleteDialogProps) {
    return (
        <ConfirmDialogShell open={open} title={title} submitting={deleting} onClose={onClose}>
            <Divider />
            <DialogContent>
                <Typography variant='body2' sx={{color: 'text.disabled'}}>{children}</Typography>
            </DialogContent>
            <DialogActions sx={{px: 3, pb: 2}}>
                <Button onClick={onClose} variant='outlined' size='small' disabled={deleting}>Cancel</Button>
                <Button onClick={onConfirm} variant='outlined' color='error' size='small' disabled={deleting}>
                    {deleting ? 'Deleting...' : 'Delete'}
                </Button>
            </DialogActions>
        </ConfirmDialogShell>
    );
}

export default ConfirmDeleteDialog;

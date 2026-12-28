import type {ReactNode} from 'react';
import {Button, DialogActions, DialogContent, Divider, Typography} from '@mui/material';

import AppBanner from '@modules/app/components/AppBanner';
import ConfirmDialogShell from '@modules/app/components/ConfirmDialogShell';

export interface ConfirmDialogProps {
    open: boolean;
    title: string;
    confirmLabel: string;
    cancelLabel?: string;
    busy?: boolean;
    confirmDisabled?: boolean;
    error?: string | null;
    onClose: () => void;
    onConfirm: () => void;
    /** The question. */
    children: ReactNode;
}

/** Question with a red confirm button, for steps that lose data. */
function ConfirmDialog({
    open, title, confirmLabel, cancelLabel = 'Cancel', busy = false, confirmDisabled = false, error, onClose, onConfirm, children,
}: ConfirmDialogProps) {
    return (
        <ConfirmDialogShell open={open} title={title} submitting={busy} onClose={onClose}>
            <Divider />
            <DialogContent>
                <Typography variant='body2' sx={{color: 'text.disabled'}}>{children}</Typography>
                {error && <AppBanner severity='error' sx={{mt: 1.5}}>{error}</AppBanner>}
            </DialogContent>
            <DialogActions sx={{px: 3, pb: 2}}>
                <Button onClick={onClose} variant='outlined' size='small' disabled={busy}>{cancelLabel}</Button>
                <Button onClick={onConfirm} variant='outlined' color='error' size='small' disabled={busy || confirmDisabled}>{confirmLabel}</Button>
            </DialogActions>
        </ConfirmDialogShell>
    );
}

export default ConfirmDialog;

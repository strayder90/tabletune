import type {ReactNode} from 'react';
import {Box, Button, DialogActions, DialogContent, Divider, Typography} from '@mui/material';

import ConfirmDialogShell from '@modules/app/components/ConfirmDialogShell';
import ErrorBanner from '@modules/app/components/ErrorBanner';
import type {ShownError} from '@utils/errors/types';

export interface ConfirmDialogProps {
    open: boolean;
    title: string;
    confirmLabel: string;
    cancelLabel?: string;
    busy?: boolean;
    confirmDisabled?: boolean;
    error?: ShownError | null;
    onClose: () => void;
    onConfirm: () => void;
    /** The question. */
    children: ReactNode;
}

/** Question with a red confirm button, for steps that lose data. */
function ConfirmDialog({
    open, title, confirmLabel, cancelLabel = 'Cancel', busy = false, confirmDisabled = false, error, onClose, onConfirm, children,
}: ConfirmDialogProps) {
    // After Cancel the window is there for a moment longer, and a quick tap must not confirm after all.
    const handleConfirm = () => {
        if (open) onConfirm();
    };

    return (
        <ConfirmDialogShell open={open} title={title} submitting={busy} onClose={onClose}>
            <Divider />
            <DialogContent>
                <Typography variant='body2' sx={{color: 'text.secondary'}}>{children}</Typography>
                {error && <Box sx={{mt: 1.5}}><ErrorBanner error={error} /></Box>}
            </DialogContent>
            <DialogActions sx={{px: 3, pb: 2}}>
                <Button onClick={onClose} variant='outlined' size='small' disabled={busy}>{cancelLabel}</Button>
                <Button onClick={handleConfirm} variant='outlined' color='error' size='small' disabled={busy || confirmDisabled}>{confirmLabel}</Button>
            </DialogActions>
        </ConfirmDialogShell>
    );
}

export default ConfirmDialog;

import type {ReactNode, SubmitEvent} from 'react';
import {Button, DialogActions, DialogContent, Stack} from '@mui/material';

import ConfirmDialogShell from '@modules/app/components/ConfirmDialogShell';
import ErrorBanner from '@modules/app/components/ErrorBanner';
import {formButtonSx} from '@utils/mui/formButtonSx';

interface ActionDialogProps {
    open: boolean;
    title: string;
    confirmLabel: string;
    busy: boolean;
    error: string | null;
    onClose: () => void;
    onConfirm: (event: SubmitEvent<HTMLFormElement>) => void;
    children: ReactNode;
}

/** Small window with a few fields or an explanation, and one main button. */
function ActionDialog({open, title, confirmLabel, busy, error, onClose, onConfirm, children}: ActionDialogProps) {
    return (
        <ConfirmDialogShell open={open} rounded title={title} submitting={busy} onClose={onClose}>
            <form
                noValidate
                onSubmit={(event) => {
                    event.preventDefault();

                    if (!busy) onConfirm(event);
                }}
            >
                <DialogContent sx={{pt: 0.5}}>
                    <Stack spacing={2}>
                        {error && <ErrorBanner message={error} />}
                        {children}
                    </Stack>
                </DialogContent>
                <DialogActions sx={{px: 3, pb: 2.5, gap: 1}}>
                    <Button variant='outlined' disabled={busy} onClick={onClose} sx={{...formButtonSx, px: 2, color: 'text.primary', borderColor: 'borderLight'}}>
                        Cancel
                    </Button>
                    <Button type='submit' variant='contained' disabled={busy} sx={{...formButtonSx, px: 2}}>{confirmLabel}</Button>
                </DialogActions>
            </form>
        </ConfirmDialogShell>
    );
}

export default ActionDialog;

import type {ReactNode, SubmitEvent} from 'react';
import {Button, DialogActions, DialogContent, Stack} from '@mui/material';

import ConfirmDialogShell from '@modules/app/components/ConfirmDialogShell';
import ErrorBanner from '@modules/app/components/ErrorBanner';
import {isUnsafeToRepeat} from '@utils/errors/appError';
import type {ShownError} from '@utils/errors/types';
import {formButtonSx} from '@utils/mui/formButtonSx';

interface ActionDialogProps {
    open: boolean;
    title: string;
    titleIcon?: ReactNode;
    confirmIcon?: ReactNode;
    confirmVariant?: 'contained' | 'outlined';
    confirmColor?: 'primary' | 'error';
    confirmDisabled?: boolean;
    confirmLabel: string;
    busy: boolean;
    error: ShownError | null;
    onClose: () => void;
    onConfirm: (event: SubmitEvent<HTMLFormElement>) => void;
    children: ReactNode;
}

/** Small window with a few fields or an explanation, and one main button. */
function ActionDialog({
    open, title, titleIcon, confirmLabel, confirmIcon, confirmVariant = 'contained', confirmColor = 'primary', confirmDisabled: isNotReady = false,
    busy, error, onClose, onConfirm, children,
}: ActionDialogProps) {
    const confirmDisabled = isNotReady || isUnsafeToRepeat(error);

    return (
        <ConfirmDialogShell open={open} rounded title={title} titleIcon={titleIcon} submitting={busy} onClose={onClose}>
            <form
                noValidate
                onSubmit={(event) => {
                    event.preventDefault();

                    // After Cancel the window is there for a moment longer.
                    if (open && !busy && !confirmDisabled) onConfirm(event);
                }}
            >
                <DialogContent sx={{pt: 0.5}}>
                    <Stack spacing={2}>
                        {error && <ErrorBanner error={error} />}
                        {children}
                    </Stack>
                </DialogContent>
                <DialogActions sx={{px: 3, pb: 2.5, gap: 1, ...(confirmIcon && {
                    pt: 2, flexWrap: 'wrap', '& .MuiButton-root': {m: 0, px: {xs: 1.5, sm: 3}}, gap: {xs: 1, sm: 2},
                })}}>
                    <Button variant='outlined' disabled={busy} onClick={onClose} sx={{...formButtonSx, px: 2, color: 'text.primary', borderColor: 'borderLight'}}>
                        Cancel
                    </Button>
                    <Button type='submit' variant={confirmVariant} color={confirmColor} disabled={busy || confirmDisabled} endIcon={confirmIcon}
                        sx={{...formButtonSx, px: 2}}>
                        {confirmLabel}
                    </Button>
                </DialogActions>
            </form>
        </ConfirmDialogShell>
    );
}

export default ActionDialog;

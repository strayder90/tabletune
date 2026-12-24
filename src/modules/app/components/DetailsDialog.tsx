import type {ReactNode} from 'react';
import {DialogActions, DialogContent, Stack} from '@mui/material';

import AppDialog from '@modules/app/components/AppDialog';
import DialogHeader from '@modules/app/components/DialogHeader';
import {thinScrollbar} from '@utils/mui/thinScrollbar';

interface DetailsDialogProps {
    open: boolean;
    title: string;
    /** Line under the title. */
    detail?: ReactNode;
    avatar?: ReactNode;
    closeLabel?: string;
    /** Shows a progress bar and keeps the dialog open until the work is done. */
    busy?: boolean;
    onClose: () => void;
    /** Buttons of the footer; it stays in view while the details scroll. */
    actions: ReactNode;
    /** Usually `DetailSection`s. */
    children: ReactNode;
}

/** Read-only dialog with a header, a scrolling column of panels and a fixed button row. */
function DetailsDialog({open, title, detail, avatar, closeLabel = 'Close details', busy = false, onClose, actions, children}: DetailsDialogProps) {
    const handleClose = () => {
        if (!busy) onClose();
    };

    return (
        <AppDialog open={open} onClose={handleClose} maxWidth={444} busy={busy}>
            <DialogHeader title={title} detail={detail} avatar={avatar} closeLabel={closeLabel} closeDisabled={busy} onClose={handleClose} />
            <DialogContent dividers sx={{px: 1.5, py: 1.25, borderColor: 'borderPrimary', ...thinScrollbar}}>
                <Stack spacing={1}>{children}</Stack>
            </DialogContent>
            <DialogActions disableSpacing sx={{px: 1.5, py: 1.25, gap: 1}}>{actions}</DialogActions>
        </AppDialog>
    );
}

export default DetailsDialog;

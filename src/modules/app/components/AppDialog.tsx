import type {ReactNode} from 'react';
import {Dialog, LinearProgress} from '@mui/material';

import {dialogSlotProps} from '@constants';
import {MOBILE_NAV_HEIGHT} from '@utils/layout/constants';

interface AppDialogProps {
    open: boolean;
    onClose: () => void;
    /** Paper width in px from `sm` up; phones always use the full width. */
    maxWidth: number;
    /** Shows a progress bar along the top edge. */
    busy?: boolean;
    children: ReactNode;
}

/** Frame shared by the app's form and details dialogs. */
function AppDialog({open, onClose, maxWidth, busy = false, children}: AppDialogProps) {
    return (
        <Dialog
            open={open}
            onClose={onClose}
            fullWidth
            slotProps={dialogSlotProps}
            sx={({palette}) => ({
                '& .MuiDialog-paper': {
                    // The dialog is centred, so it stays clear of the bottom bar by giving up the same space on both ends.
                    maxHeight: {xs: `calc(100dvh - ${2 * (MOBILE_NAV_HEIGHT + 8)}px)`, sm: 'calc(100% - 64px)'},
                    m: {xs: 1, sm: 2},
                    width: {xs: 'calc(100% - 16px)', sm: 'calc(100% - 64px)'},
                    maxWidth: {xs: 'calc(100% - 16px)', sm: maxWidth},
                    borderRadius: '20px',
                    border: `1px solid ${palette.borderPrimary}`,
                    background: `linear-gradient(160deg, ${palette.backgroundSurfaceLight}, ${palette.backgroundSurface} 45%)`,
                },
            })}
        >
            {busy && <LinearProgress sx={{position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10}} />}
            {children}
        </Dialog>
    );
}

export default AppDialog;

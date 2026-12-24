import type {Theme} from '@mui/material/styles';

import {MOBILE_NAV_HEIGHT} from '@utils/layout/constants';

/** `sx` for the staff dialogs. `maxWidth` is the paper width from `sm` up. */
export const staffDialogSx = (maxWidth: number) => ({palette}: Theme) => ({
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
});

import type {DialogProps} from '@mui/material';
import type {Theme} from '@mui/material/styles';

/**
 * Base paper sx shared by every app Dialog (glassmorphism surface over
 * theme.palette.background.paper). Theme-dependent, so merged callers pass
 * the theme through. Single source for both the shared const and the
 * per-site merge in ReservationDetailModal.
 */
export function dialogPaperSx(theme: Theme) {
    return {
        borderRadius: 3,
        overflow: 'hidden',
        background: `
            linear-gradient(
                180deg,
                rgba(255,255,255,0.025) 0%,
                rgba(255,255,255,0) 100%
            ),
            ${theme.palette.background.paper}
        `,
        border: `1px solid ${theme.palette.glassBorder}`,
    };
}

/**
 * App-wide Dialog slotProps — dimmed blurred backdrop + glass paper.
 * Apply with `slotProps={dialogSlotProps}` on every <Dialog />.
 */
export const dialogSlotProps: DialogProps['slotProps'] = {
    backdrop: {
        sx: {
            backgroundColor: 'rgba(5, 8, 15, 0.72)',
            backdropFilter: 'blur(8px)',
        },
    },
    paper: {
        sx: dialogPaperSx,
    },
};

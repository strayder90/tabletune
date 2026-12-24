import {alpha} from '@mui/material/styles';
import type {Theme} from '@mui/material/styles';

import {formButtonSx} from '@utils/mui/formButtonSx';

/** Quiet button beside the coloured actions. */
export const detailCloseButtonSx = {...formButtonSx, borderColor: 'borderLight'} as const;

/** The step staff take most often, so it carries a light fill. */
export const detailCheckInButtonSx = {
    ...formButtonSx,
    bgcolor: ({palette}: Theme) => alpha(palette.success.main, 0.12),
} as const;

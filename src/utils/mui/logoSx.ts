import type {Theme} from '@mui/material/styles';

/** The logo is a white picture, which nobody sees on the light theme. There it turns black. */
export const logoSx = ({palette}: Theme) => palette.mode === 'light' ? {filter: 'invert(1)'} : {};

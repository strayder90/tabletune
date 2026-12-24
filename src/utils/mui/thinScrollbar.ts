import type {Theme} from '@mui/material/styles';

/** Slim dark scrollbar for scrolling areas, instead of the browser's bright default. */
export const thinScrollbar = {
    scrollbarWidth: 'thin',
    scrollbarColor: ({palette}: Theme) => `${palette.borderLight} transparent`,
} as const;

/** Paper of a dropdown list: long lists scroll inside instead of covering the screen. */
export const scrollableMenuPaper = {borderRadius: '12px', maxHeight: 320, ...thinScrollbar} as const;

import {alpha, lighten} from '@mui/material/styles';
import type {Theme} from '@mui/material/styles';

function panelBetween(palette: Theme['palette'], from: string, to: string) {
    return {
        position: 'relative',
        overflow: 'hidden',
        borderRadius: '22px',
        border: '1.5px solid transparent',
        background: [
            `radial-gradient(circle at 0% 0%, ${alpha(from, 0.16)}, transparent 38%) padding-box`,
            `radial-gradient(circle at 100% 100%, ${alpha(to, 0.14)}, transparent 45%) padding-box`,
            `linear-gradient(${palette.backgroundApp}, ${palette.backgroundApp}) padding-box`,
            `linear-gradient(125deg, ${from} 0%, ${alpha(from, 0.3)} 30%, ${alpha(to, 0.35)} 70%, ${alpha(to, 0.85)} 100%) border-box`,
            `linear-gradient(${palette.backgroundApp}, ${palette.backgroundApp}) border-box`,
        ].join(', '),
    };
}

/** Dark panel with a border that runs from blue to purple. */
export const gradientPanelSx = ({palette}: Theme) => panelBetween(palette, palette.primary.main, palette.secondary.main);

/** The same panel in red, for what cannot be undone. */
export const dangerPanelSx = ({palette}: Theme) => panelBetween(palette, palette.error.main, palette.error.main);

/** Soft arc in the top right corner of a panel. */
export const panelArcSx = {
    '&::before': {
        content: '""', position: 'absolute', top: {xs: -250, sm: -230}, right: {xs: -230, sm: -170}, width: 340, height: 340, borderRadius: '50%', pointerEvents: 'none',
        background: ({palette}: Theme) => `linear-gradient(200deg, ${alpha(palette.secondary.main, 0.3)} 30%, ${alpha(palette.primary.main, 0.05)} 85%)`,
    },
} as const;

function iconTile(color: string) {
    return {display: 'grid', placeItems: 'center', flexShrink: 0, color, bgcolor: alpha(color, 0.12), border: `1px solid ${alpha(color, 0.22)}`};
}

/** Rounded tile behind an icon. */
export const panelIconTileSx = ({palette}: Theme) => iconTile(palette.primary.main);

export const dangerIconTileSx = ({palette}: Theme) => iconTile(palette.error.main);

/** A thin line on both sides of the text, where there is room for them. */
export const panelSideLinesSx = {
    '&::before, &::after': {
        content: '""', flex: 1, height: '1px', display: {xs: 'none', sm: 'block'},
        bgcolor: ({palette}: Theme) => alpha(palette.primary.main, 0.25),
    },
} as const;

const tintedText = ({palette}: Theme) => lighten(palette.primary.light, 0.4);

/** Blue-tinted secondary text. */
export const tintedTextSx = {color: tintedText} as const;

/** Tints the labels, input borders, input buttons and help texts of a form inside a panel, and brightens select arrows. Errors keep their own colour.
 * The arrow of a select points right, and down while its list is open. */
export const panelFormSx = {
    '& .MuiFormLabel-root': {color: tintedText},
    '& .MuiOutlinedInput-notchedOutline': {borderColor: ({palette}: Theme) => alpha(palette.primary.main, 0.3)},
    '& .MuiInputAdornment-root .MuiIconButton-root:not(.Mui-disabled)': {color: tintedText},
    '& .MuiSelect-icon, & .MuiAutocomplete-popupIndicator': {color: 'text.primary', transform: 'rotate(-90deg)', transition: 'transform 0.2s'},
    '& .MuiSelect-iconOpen, & .MuiAutocomplete-popupIndicatorOpen': {transform: 'none'},
    '& .MuiFormHelperText-root': {mx: 0},
    '& .MuiFormHelperText-root:not(.Mui-error)': {color: tintedText},
} as const;

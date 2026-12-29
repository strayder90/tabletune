import {alpha, keyframes} from '@mui/material/styles';
import type {SxProps, Theme} from '@mui/material/styles';

const RADIUS = '22px';
const trace = keyframes({to: {offsetDistance: '100%'}});

/** The rows of a card, from its name to its button, line up with those of the cards beside it. */
export const planCardSx = (accent: string, {selected, recommended}: {selected: boolean; recommended: boolean}): SxProps<Theme> => ({
    position: 'relative',
    display: 'grid',
    gridTemplateRows: {xs: 'auto auto auto auto 1fr auto', md: 'subgrid'},
    gridRow: {md: 'span 6'},
    rowGap: 0,
    p: 'clamp(20px, 2vw, 28px)',
    borderRadius: RADIUS,
    border: `1px solid ${alpha(accent, 0.45)}`,
    bgcolor: ({palette}) => palette.mode === 'light' ? palette.background.paper : palette.background.default,
    // The recommended plan has the light that runs around it instead.
    boxShadow: recommended ? 'none' : `inset 3px 0 ${accent}`,
    outline: '2px solid',
    outlineColor: selected ? accent : 'transparent',
});

/** A light that runs around the border. Left out for those who asked their device for less movement. */
export const orbitSx = (accent: string): SxProps<Theme> => ({
    display: 'none',
    '@media (prefers-reduced-motion: no-preference)': {
        display: 'block',
        position: 'absolute',
        inset: '-1px',
        p: '2px',
        borderRadius: 'inherit',
        overflow: 'hidden',
        pointerEvents: 'none',
        // Only the border itself is left of the light.
        mask: 'linear-gradient(white 0 0) content-box, linear-gradient(white 0 0)',
        maskComposite: 'exclude',
        '&::before': {
            content: '""',
            position: 'absolute',
            width: 480,
            aspectRatio: '1',
            background: `radial-gradient(closest-side, white 12%, ${accent} 52%, transparent)`,
            offsetPath: `inset(0 round ${RADIUS})`,
            offsetRotate: '0deg',
            animation: `${trace} 8s linear infinite`,
        },
    },
});

export const recommendedBadgeSx: SxProps<Theme> = {
    position: 'absolute', top: 0, left: '50%', transform: 'translate(-50%, -50%)',
    display: 'flex', alignItems: 'center', gap: 0.5, px: 1.5, py: 0.375, borderRadius: '50px',
    bgcolor: 'secondary.dark', color: 'common.white', fontSize: '0.8rem', fontWeight: 650, whiteSpace: 'nowrap',
};

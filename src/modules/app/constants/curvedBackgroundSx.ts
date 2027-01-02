import {alpha, darken, type Theme} from '@mui/material/styles';

/** The surface behind `CurvedBackdrop`. It isolates the curves, so they stay below the content and above this color. */
export function curvedBackgroundSx({palette}: Theme) {
    // Only the dark base may be darkened: on the light one, dark text would stand on grey.
    const shade = (amount: number) => palette.mode === 'dark' ? darken(palette.background.default, amount) : palette.background.default;

    return {
        position: 'relative' as const,
        isolation: 'isolate' as const,
        background: `radial-gradient(ellipse at 68% 115%, ${alpha(palette.primary.main, 0.13)}, transparent 58%),
            linear-gradient(135deg, ${shade(0.7)}, ${shade(0.42)})`,
    };
}

import {alpha} from '@mui/material/styles';
import type {Theme} from '@mui/material';

import type {AccentToken} from '@modules/settings/types';

/**
 * Accent token → theme palette color.
 *
 * The map lives here (never inline in components) so every card resolves the
 * same way and no component hardcodes a hex literal. `cyan` resolves through
 * `info.main`, `pink` through the hostess role token.
 */
export function resolveAccent(token: AccentToken, theme: Theme): string {
    const accentColors: Record<AccentToken, string> = {
        blue: theme.palette.accentBlue,
        purple: theme.palette.accentPurple,
        green: theme.palette.accentGreen,
        orange: theme.palette.accentOrange,
        pink: theme.palette.roleHostess,
        cyan: theme.palette.info.main,
        gold: theme.palette.goldAccent,
    };

    return accentColors[token];
}

/** Shared card surface — every settings card (navigable, coming-soon, wide, security). */
export const settingsCardSx = {
    bgcolor: 'background.paper',
    borderRadius: 2.5,
    border: '1px solid',
    borderColor: 'borderPrimary',
    height: '100%',
    transition: 'border-color 0.2s, box-shadow 0.2s',
};

/** Hover affordance — applied ONLY to the navigable variant (never to coming-soon). */
export function settingsCardHoverSx(theme: Theme) {
    return {
        '&:hover': {
            borderColor: 'primary.main',
            boxShadow: `0 4px 20px ${alpha(theme.palette.primary.main, 0.15)}`,
        },
    };
}

/**
 * "Coming soon" chip — shared by SettingsCard (below the meta row) and
 * SecurityCard (in the actions stack). Callers add layout offsets (mt,
 * alignSelf) where their placement needs them.
 */
export const comingSoonChipSx = {
    height: 22,
    borderRadius: 1,
    fontSize: '0.65rem',
    fontWeight: 600,
    color: 'textMuted',
    backgroundColor: (theme: Theme) => alpha(theme.palette.textMuted, 0.12),
};

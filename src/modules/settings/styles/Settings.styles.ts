import {alpha} from '@mui/material/styles';
import type {SxProps, Theme} from '@mui/material';

import type {AccentToken} from '@modules/settings/types';
import {formButtonSx} from '@utils/mui/formButtonSx';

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

/** Plain card surface, used by `SecurityCard`. */
export const settingsCardSx = {
    bgcolor: 'background.paper',
    borderRadius: 2.5,
    border: '1px solid',
    borderColor: 'borderPrimary',
    height: '100%',
    transition: 'border-color 0.2s, box-shadow 0.2s',
};

/**
 * "Coming soon" chip — shared by SettingsCard (top right corner) and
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

// ── Shared settings form geometry ──
// These mirror the compact rhythm of the add-event dialog without importing
// from the events module. The shared settings exports above stay untouched.

/** Divided action bar below the result alerts: one inline row from `xs`, right-aligned from `sm`. */
export const settingsActionBarSx = {
    display: 'flex',
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: {xs: 'stretch', sm: 'center'},
    gap: 1,
    borderTop: '1px solid',
    borderColor: 'divider',
    mt: 1.5,
    pt: 1.5,
} as const;

/** Settings actions share the row on mobile and keep natural widths from `sm`. A long label takes the room it needs instead of wrapping. */
export const settingsActionButtonSx = {
    ...formButtonSx,
    px: {xs: 1, sm: 2},
    minWidth: 'max-content',
    whiteSpace: 'nowrap',
    flex: {xs: 1, sm: '0 0 auto'},
};

/** Top divider between adjacent read-only rows — no trailing divider on the last row. */
export function settingsDividedRowSx(divided: boolean): SxProps<Theme> {
    return divided ? {borderTop: '1px solid', borderColor: 'divider', pt: 1.5} : {};
}

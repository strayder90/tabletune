import {alpha} from '@mui/material/styles';
import type {SxProps, Theme} from '@mui/material';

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
 * Inner padding of a section card's content — shared by `SettingsSectionCard`
 * and the Profile form card so every settings section breathes identically.
 * (`&:last-child` overrides MUI's asymmetric bottom padding.)
 */
export const settingsSectionContentSx = {
    p: {xs: 2, md: 3},
    '&:last-child': {pb: {xs: 2, md: 3}},
};

/**
 * Shared form-field styling for every settings surface.
 *
 * Mirrors the project's `StyledTextField` pattern (dark input surface + the
 * autofill fix that keeps the dark theme from flashing white) and the 44px
 * mobile tap target / 40px desktop height of the list search fields, so a
 * settings input is indistinguishable from the rest of the app.
 */
export function settingsFieldSx(theme: Theme) {
    return {
        '& .MuiOutlinedInput-root': {
            borderRadius: 1.5,
            backgroundColor: theme.palette.backgroundInput,
            minHeight: {xs: 44, md: 40},
            '& fieldset': {borderColor: theme.palette.borderPrimary},
            '&:hover fieldset': {borderColor: theme.palette.borderLight},
            '&.Mui-focused fieldset': {borderColor: theme.palette.borderFocus},
        },
        '& .MuiInputBase-input': {
            color: theme.palette.text.primary,
            caretColor: theme.palette.text.primary,
        },
        '& .MuiInputLabel-root': {
            color: theme.palette.text.secondary,
            '&.Mui-focused': {
                color: theme.palette.text.primary,
            },
        },
        '& input:-webkit-autofill': {
            WebkitBoxShadow: `0 0 0 100px ${theme.palette.backgroundInput} inset`,
            WebkitTextFillColor: theme.palette.text.primary,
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

// ── Shared settings form geometry ──
// These mirror the compact rhythm of the add-event dialog without importing
// from the events module. The shared settings exports above stay untouched.

/** Divided action bar below the result alerts: one inline row from `xs`, right-aligned from `sm`. */
export const settingsActionBarSx: SxProps<Theme> = {
    display: 'flex',
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: {xs: 'stretch', sm: 'center'},
    gap: 1,
    borderTop: '1px solid',
    borderColor: 'divider',
    mt: 1.5,
    pt: 1.5,
};

/** Settings actions share the row on mobile (equal flex) and keep natural widths from `sm`. */
export const settingsActionButtonSx: SxProps<Theme> = {
    minHeight: 44,
    flex: {xs: 1, sm: '0 0 auto'},
};

/** Top divider between adjacent read-only rows — no trailing divider on the last row. */
export function settingsDividedRowSx(divided: boolean): SxProps<Theme> {
    return divided ? {borderTop: '1px solid', borderColor: 'divider', pt: 1.5} : {};
}

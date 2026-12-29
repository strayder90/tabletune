import {createTheme} from '@mui/material/styles';
import type {PaletteColor, PaletteColorOptions} from '@mui/material/styles';

// ---------------------------------------------------------------------------
// Module augmentation – extend MUI Palette with custom dashboard tokens
// ---------------------------------------------------------------------------
interface CustomPaletteTokens {
    backgroundSurface: string;
    backgroundSurfaceLight: string;
    backgroundApp: string;
    backgroundInput: string;
    borderPrimary: string;
    borderLight: string;
    borderFocus: string;
    textMuted: string;
    glassBackground: string;
    glassBorder: string;
    gradientPrimary: string;
    gradientGold: string;
    gradientDark: string;
    primaryHover: string;
    statusActive: string;
    statusPending: string;
    statusDisabled: string;
    goldAccent: string;
    roleVenueOwner: string;
    roleManager: string;
    roleHostess: string;
    roleStaff: string;
    accentBlue: string;
    accentOrange: string;
    accentGreen: string;
    accentPurple: string;
    floorMapDefaultBg: string;
}

declare module '@mui/material/styles' {
    interface Palette extends CustomPaletteTokens {
        beige: PaletteColor;
        beigeDark: PaletteColor;
    }

    interface PaletteOptions extends Partial<CustomPaletteTokens> {
        beige?: PaletteColorOptions;
        beigeDark?: PaletteColorOptions;
    }
}

// ---------------------------------------------------------------------------
// Theme palette values (mirrors the removed dashboardPalette shape)
// ---------------------------------------------------------------------------
export const themePalette = {
    backgroundApp: '#12161F',
    backgroundSurface: '#1B1F2A',
    backgroundSurfaceLight: '#252B38',
    backgroundInput: '#202736',
    borderPrimary: '#313949',
    borderLight: '#475569',
    borderFocus: '#5B8CFF',
    primary: '#5B8CFF',
    primaryHover: '#4A7AE8',
    beige: '#F0BB78',
    beigeDark: '#D89B50',
    success: '#22C55E',
    warning: '#F59E0B',
    error: '#EF4444',
    info: '#38BDF8',
    textPrimary: '#F9F9F9',
    textSecondary: '#CBD5E1',
    textMuted: '#94A3B8',
    glassBackground: 'rgba(255, 255, 255, 0.05)',
    glassBorder: 'rgba(255, 255, 255, 0.08)',
    gradientPrimary: 'linear-gradient(135deg, #5B8CFF 0%, #8B5CF6 100%)',
    gradientGold: 'linear-gradient(135deg, #F0BB78 0%, #D89B50 100%)',
    gradientDark: 'linear-gradient(180deg, #151A25 0%, #0B0F19 100%)',
} as const;

export type ThemePalette = typeof themePalette;

// ---------------------------------------------------------------------------
// MUI theme – maps every token into the augmented Palette
// ---------------------------------------------------------------------------
export const theme = createTheme({
    palette: {
        mode: 'dark',
        common: {
            black: '#000000',
            white: '#FFFFFF',
        },
        primary: {
            main: '#5B8CFF',
            light: '#7DA3FF',
            dark: '#4A7AE8',
            contrastText: '#F9F9F9',
        },
        secondary: {
            main: '#8B5CF6',
            light: '#A78BFA',
            dark: '#7C3AED',
            contrastText: '#F9F9F9',
        },
        success: {
            main: '#22C55E',
            light: '#4ADE80',
            dark: '#16A34A',
            contrastText: '#F9F9F9',
        },
        warning: {
            main: '#F59E0B',
            light: '#FBBF24',
            dark: '#D97706',
            contrastText: '#F9F9F9',
        },
        error: {
            main: '#EF4444',
            light: '#F87171',
            dark: '#DC2626',
            contrastText: '#F9F9F9',
        },
        info: {
            main: '#38BDF8',
            light: '#7DD3FC',
            dark: '#0284C7',
            contrastText: '#F9F9F9',
        },
        background: {
            default: '#12161F',
            paper: '#1B1F2A',
        },
        text: {
            primary: '#F9F9F9',
            secondary: '#CBD5E1',
            disabled: '#94A3B8',
        },
        divider: '#313949',
        backgroundSurface: '#1B1F2A',
        backgroundSurfaceLight: '#252B38',
        backgroundApp: '#12161F',
        backgroundInput: '#202736',
        borderPrimary: '#313949',
        borderLight: '#475569',
        borderFocus: '#5B8CFF',
        beige: {
            main: '#F0BB78',
            light: '#F5D4A3',
            dark: '#D89B50',
            contrastText: '#12161F',
        },
        beigeDark: {
            main: '#D89B50',
            light: '#E8B86A',
            dark: '#B88340',
            contrastText: '#12161F',
        },
        textMuted: '#94A3B8',
        glassBackground: 'rgba(255, 255, 255, 0.05)',
        glassBorder: 'rgba(255, 255, 255, 0.08)',
        gradientPrimary: 'linear-gradient(135deg, #5B8CFF 0%, #8B5CF6 100%)',
        gradientGold: 'linear-gradient(135deg, #F0BB78 0%, #D89B50 100%)',
        gradientDark: 'linear-gradient(180deg, #151A25 0%, #0B0F19 100%)',
        primaryHover: '#4A7AE8',
        statusActive: '#4CAF50',
        statusPending: '#FFA726',
        statusDisabled: '#9E9E9E',
        goldAccent: '#FFB300',
        roleVenueOwner: '#7C5CFC',
        roleManager: '#5B8CFF',
        roleHostess: '#FF6B9D',
        roleStaff: '#4CAF50',
        accentBlue: '#3B82F6',
        accentOrange: '#F59E0B',
        accentGreen: '#22C55E',
        accentPurple: '#8B5CF6',
        floorMapDefaultBg: '#333333',
    },
    typography: {
        fontFamily: '"Inter", "Roboto", "Helvetica", "Arial", sans-serif',
    },
    shape: {
        borderRadius: 8,
    },
});

export const lightTheme = createTheme({
    palette: {
        mode: 'light',
        primary: {main: '#5B8CFF', light: '#355ACA', dark: '#264ABD', contrastText: '#FFFFFF'},
        secondary: {main: '#8B5CF6', light: '#7042CF', dark: '#6133BD', contrastText: '#FFFFFF'},
        success: {main: '#137345', contrastText: '#FFFFFF'},
        warning: {main: '#945300', contrastText: '#FFFFFF'},
        error: {main: '#BE2940', contrastText: '#FFFFFF'},
        info: {main: '#1466AC', contrastText: '#FFFFFF'},
        background: {default: '#F5F7FC', paper: '#FFFFFF'},
        text: {primary: '#182230', secondary: '#475569', disabled: '#69778B'},
        divider: '#DAE1EF',
        backgroundApp: '#F5F7FC',
        backgroundSurface: '#FFFFFF',
        backgroundSurfaceLight: '#F1F5FF',
        backgroundInput: '#FFFFFF',
        borderPrimary: '#DAE1EF',
        borderLight: '#BAC7DC',
        borderFocus: '#365FD9',
        beige: {main: '#895312', light: '#995C12', dark: '#754207', contrastText: '#FFFFFF'},
        beigeDark: {main: '#74420A', light: '#895312', dark: '#573008', contrastText: '#FFFFFF'},
        textMuted: '#58677D',
        glassBackground: 'rgba(58, 95, 173, 0.06)',
        glassBorder: 'rgba(49, 77, 139, 0.16)',
        // Deeper versions of the brand colors keep white button labels legible.
        gradientPrimary: 'linear-gradient(135deg, #345DDB 0%, #6940CD 100%)',
        gradientGold: theme.palette.gradientGold,
        gradientDark: 'linear-gradient(180deg, #FFFFFF 0%, #F5F7FC 100%)',
        primaryHover: '#264ABD',
        statusActive: '#137345',
        statusPending: '#945300',
        statusDisabled: '#5F6B7E',
        goldAccent: '#895312',
        roleVenueOwner: '#6534C7',
        roleManager: '#3055C4',
        roleHostess: '#B12964',
        roleStaff: '#137345',
        accentBlue: '#3055C4',
        accentOrange: '#945300',
        accentGreen: '#137345',
        accentPurple: '#6534C7',
        floorMapDefaultBg: theme.palette.floorMapDefaultBg,
    },
    typography: {fontFamily: theme.typography.fontFamily},
    shape: theme.shape,
    components: {
        MuiButton: {styleOverrides: {root: {
            '&.MuiButton-colorPrimary:not(.Mui-disabled)': {color: '#264ABD'},
            '&.MuiButton-colorSecondary:not(.Mui-disabled)': {color: '#6133BD'},
            '&.MuiButton-contained.MuiButton-colorPrimary:not(.Mui-disabled)': {backgroundColor: '#345DDB', color: '#FFFFFF'},
            '&.MuiButton-contained.MuiButton-colorSecondary:not(.Mui-disabled)': {backgroundColor: '#6940CD', color: '#FFFFFF'},
        }}},
        MuiLink: {styleOverrides: {root: {color: '#264ABD'}}},
    },
});

import {createTheme} from '@mui/material/styles';
import type {PaletteColor, PaletteColorOptions} from '@mui/material/styles';

// ---------------------------------------------------------------------------
// Module augmentation – extend MUI Palette with custom dashboard tokens
// ---------------------------------------------------------------------------
declare module '@mui/material/styles' {
    interface Palette {
        backgroundSurface: string;
        backgroundSurfaceLight: string;
        backgroundApp: string;
        backgroundInput: string;
        borderPrimary: string;
        borderLight: string;
        borderFocus: string;
        beige: PaletteColor;
        beigeDark: PaletteColor;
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
    interface PaletteOptions {
        backgroundSurface?: string;
        backgroundSurfaceLight?: string;
        backgroundApp?: string;
        backgroundInput?: string;
        borderPrimary?: string;
        borderLight?: string;
        borderFocus?: string;
        beige?: PaletteColorOptions;
        beigeDark?: PaletteColorOptions;
        textMuted?: string;
        glassBackground?: string;
        glassBorder?: string;
        gradientPrimary?: string;
        gradientGold?: string;
        gradientDark?: string;
        primaryHover?: string;
        statusActive?: string;
        statusPending?: string;
        statusDisabled?: string;
        goldAccent?: string;
        roleVenueOwner?: string;
        roleManager?: string;
        roleHostess?: string;
        roleStaff?: string;
        accentBlue?: string;
        accentOrange?: string;
        accentGreen?: string;
        accentPurple?: string;
        floorMapDefaultBg?: string;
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

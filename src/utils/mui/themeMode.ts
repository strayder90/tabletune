import {createContext} from 'react';
import type {PaletteMode} from '@mui/material';

export const ThemeModeContext = createContext<() => void>(() => undefined);
const KEY = 'tabletune.theme';

export function readThemeMode(): PaletteMode {
    try {
        return localStorage.getItem(KEY) === 'light' ? 'light' : 'dark';
    } catch {
        return 'dark';
    }
}

export function saveThemeMode(mode: PaletteMode) {
    try {
        localStorage.setItem(KEY, mode);
    } catch {
        // Keep the in-memory preference when storage is blocked.
    }
}

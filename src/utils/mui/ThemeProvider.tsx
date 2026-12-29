import React from 'react';
import {ThemeProvider as MuiThemeProvider, CssBaseline} from '@mui/material';

import {theme, lightTheme} from '@utils/mui/theme';
import type {ThemeProviderProps} from '@utils/mui/types';

import {ThemeModeContext, readThemeMode, saveThemeMode} from './themeMode';

function ThemeProvider({children}: ThemeProviderProps): React.JSX.Element {
    const [mode, setMode] = React.useState(readThemeMode);

    function toggleMode() {
        const next = mode === 'dark' ? 'light' : 'dark';
        setMode(next);
        saveThemeMode(next);
    }

    return (
        <ThemeModeContext.Provider value={toggleMode}>
            <MuiThemeProvider theme={mode === 'light' ? lightTheme : theme}>
                <CssBaseline />
                {children}
            </MuiThemeProvider>
        </ThemeModeContext.Provider>
    );
}

ThemeProvider.displayName = 'ThemeProvider';

export {ThemeProvider};

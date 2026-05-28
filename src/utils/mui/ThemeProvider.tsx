import React from 'react';
import type {ReactNode} from 'react';
import {ThemeProvider as MuiThemeProvider, CssBaseline} from '@mui/material';

import {theme} from '@utils/mui/theme';

interface ThemeProviderProps {
    children: ReactNode;
}

function ThemeProvider({children}: ThemeProviderProps): React.JSX.Element {
    return (
        <MuiThemeProvider theme={theme}>
            <CssBaseline />
            {children}
        </MuiThemeProvider>
    );
}

ThemeProvider.displayName = 'ThemeProvider';

export {ThemeProvider};

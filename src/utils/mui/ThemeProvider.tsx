import React from 'react';
import {ThemeProvider as MuiThemeProvider, CssBaseline} from '@mui/material';

import {theme} from '@utils/mui/theme';
import type {ThemeProviderProps} from '@utils/mui/types';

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

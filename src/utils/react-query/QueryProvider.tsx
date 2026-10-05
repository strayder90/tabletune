import React from 'react';
import {useMediaQuery} from '@mui/material';
import {QueryClientProvider} from '@tanstack/react-query';
import {ReactQueryDevtools} from '@tanstack/react-query-devtools';

import {queryClient} from './queryClient';
import type {QueryProviderProps} from './types';

/**
 * Wraps the application with TanStack Query's QueryClientProvider.
 * Mounts ReactQueryDevtools in development mode on non-mobile viewports only.
 *
 * Place this inside <Provider store={store}> (needs Redux auth)
 * but outside <BrowserRouter> (no router dependency).
 */
export function QueryProvider({children}: QueryProviderProps): React.ReactElement {
    // QueryProvider mounts above ThemeProvider in the provider hierarchy, so
    // theme.breakpoints are unavailable — a raw string query against the sm
    // breakpoint (600px) keeps mobile viewports free of the devtools icon.
    const isDesktop = useMediaQuery('(min-width:600px)');

    return (
        <QueryClientProvider client={queryClient}>
            {children}
            {import.meta.env.DEV && isDesktop && <ReactQueryDevtools initialIsOpen={false} buttonPosition='bottom-left'/>}
        </QueryClientProvider>
    );
}

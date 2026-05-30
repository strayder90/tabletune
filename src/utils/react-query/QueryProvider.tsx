import React from 'react';
import {QueryClientProvider} from '@tanstack/react-query';
// import {ReactQueryDevtools} from '@tanstack/react-query-devtools';

import {queryClient} from './queryClient';
import type {QueryProviderProps} from './types';

/**
 * Wraps the application with TanStack Query's QueryClientProvider.
 * Mounts ReactQueryDevtools in development mode.
 *
 * Place this inside <Provider store={store}> (needs Redux auth)
 * but outside <BrowserRouter> (no router dependency).
 */
export function QueryProvider({children}: QueryProviderProps): React.ReactElement {
    return (
        <QueryClientProvider client={queryClient}>
            {children}
            {/*{<ReactQueryDevtools initialIsOpen={false} buttonPosition="bottom-left"/>} Add this if you want to see tanstack debugger*/}
        </QueryClientProvider>
    );
}

import React, {type ReactNode} from 'react';
import {QueryClientProvider} from '@tanstack/react-query';
import {ReactQueryDevtools} from '@tanstack/react-query-devtools';

import {queryClient} from './queryClient';

interface QueryProviderProps {
    readonly children: ReactNode;
}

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
            <ReactQueryDevtools initialIsOpen={false} buttonPosition='bottom-left'/>
        </QueryClientProvider>
    );
}

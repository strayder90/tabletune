import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {createElement} from 'react';
import type {ReactNode} from 'react';

export function createTestQueryClient(): QueryClient {
    return new QueryClient({
        defaultOptions: {
            queries: {retry: false, gcTime: Infinity},
        },
    });
}

export function createWrapper() {
    const queryClient = createTestQueryClient();

    return function Wrapper({children}: {children: ReactNode}): React.JSX.Element {
        return createElement(QueryClientProvider, {client: queryClient}, children);
    };
}

export function createTestContext() {
    const queryClient = createTestQueryClient();

    const Wrapper = function Wrapper({children}: {children: ReactNode}): React.JSX.Element {
        return createElement(QueryClientProvider, {client: queryClient}, children);
    };

    return {queryClient, Wrapper};
}
